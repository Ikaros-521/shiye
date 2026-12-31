import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {randomBytes,randomUUID} from 'node:crypto'
import {notice,Notice} from './ui/i18n.mjs'

// WorkBuddy lists sessions in a SQLite index; the transcripts stay in projects/<workspace>/<id>.jsonl.
export const workbuddyHome=process.env.SHIYE_WORKBUDDY||join(homedir(),'.workbuddy')
const projects=join(workbuddyHome,'projects'),indexFile=join(workbuddyHome,'workbuddy.db')
// A workspace folder is named after its path: lower-case drive letter, separators become single dashes.
export const projectKey=cwd=>cwd.replace(/^[A-Za-z](?=:)/,d=>d.toLowerCase()).replace(/[/\\:]/g,'-').replace(/^-+|-+$/g,'').replace(/-+/g,'-')
const valid=n=>Number.isFinite(n)&&n>0&&n<=8640000000000000

export function loadWorkBuddy(){
 if(!fs.existsSync(projects))return null
 // Only transcripts directly inside a workspace folder; subagent and tool-result files belong to their parent.
 const files=new Map()
 for(const dir of fs.readdirSync(projects,{withFileTypes:true})){
  if(!dir.isDirectory())continue
  for(const f of fs.readdirSync(join(projects,dir.name),{withFileTypes:true}))
   if(f.isFile()&&f.name.endsWith('.jsonl'))files.set(f.name.slice(0,-6),join(projects,dir.name,f.name))
 }
 let db
 const rows=new Map()
 if(fs.existsSync(indexFile)){
  db=new DatabaseSync(indexFile,{readOnly:true})
  if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='sessions'").get()){
   db.exec('PRAGMA busy_timeout=5000')
   const columns=new Set(db.prepare('PRAGMA table_info(sessions)').all().map(c=>c.name))
   const fields=['cwd','is_playground'].filter(k=>columns.has(k)).map(k=>','+k).join('')
   for(const r of db.prepare(`SELECT id,title,custom_title,updated_at,model,deleted_at,is_background_automation${fields} FROM sessions`).iterate())rows.set(r.id,r)
  }else{db.close();db=undefined}
 }
 return {files,rows,close(){db?.close()}}
}

// Time-ordered ids and the record shapes of WorkBuddy's own CLI, so its `--resume` reads the copy back.
function uuid(ms){
 const bytes=randomBytes(16)
 bytes.writeUIntBE(ms,0,6)
 bytes[6]=(bytes[6]&15)|112
 bytes[8]=(bytes[8]&63)|128
 return bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')
}

// Adds one transcript, one ACP binding and one index row. Nothing existing is replaced.
export function createWorkBuddySession(cwd,{title,notes}){
 if(!fs.existsSync(projects)||!fs.existsSync(indexFile))throw notice('session.toolMissing',{name:'WorkBuddy'})
 const db=new DatabaseSync(indexFile)
 let file
 try{
  db.exec('PRAGMA busy_timeout=10000')
  // The index identifies the signed-in account this way; without it WorkBuddy has not been used here.
  const interactive=db.prepare('SELECT user_id,model FROM sessions WHERE deleted_at IS NULL AND coalesce(is_background_automation,0)=0 ORDER BY updated_at DESC LIMIT 1').get()
  const latest=interactive??db.prepare('SELECT user_id,model FROM sessions WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 1').get()
  if(!latest?.user_id)throw notice('session.toolMissing',{name:'WorkBuddy'})
  const id=randomUUID(),dir=join(projects,projectKey(cwd)),now=Date.now()
  file=join(dir,id+'.jsonl')
  const trace=randomBytes(16).toString('hex'),request=randomBytes(16).toString('hex'),model=latest.model||''
  const meta={traceparent:`00-${trace}-${randomBytes(8).toString('hex')}-01`,baggage:`buddyId=,buddyName=,workbuddy.prompt_request_id=${trace},workbuddy.client_send_time=${now},codebuddy.session_id=${id},workbuddy.client_platform=pc,codebuddy.conversation_request_id=${request},x-agent-intent=craft`}
  const fallback=notes.find(m=>valid(m.at))?.at||now
  const records=[]
  let previous=null,last=0
  for(const m of notes){
   const at=Math.max(valid(m.at)?Math.floor(m.at):fallback,last+1),messageId=uuid(at)
   last=at
   // Every record but the first points at its predecessor, as WorkBuddy's own transcripts do.
   const common={id:messageId,...(previous?{parentId:previous}:{}),timestamp:at,type:'message',sessionId:id,cwd,_meta:meta}
   previous=messageId
   if(m.role==='user'){
    records.push({...common,role:'user',content:[{type:'input_text',text:'<user_query>'+m.text+'</user_query>'}],
     providerData:{startsNewUserRequest:true,agent:'cli',conversationRequestId:request},__codebuddyLocal:{sensitiveUserInputReviewed:true}})
   }else records.push({...common,role:'assistant',status:'completed',content:[{providerData:{annotations:[]},type:'output_text',text:m.text}],
    providerData:{conversationRequestId:request,messageId:messageId.replaceAll('-',''),stepSeq:1,model,requestModelId:model,requestModelName:model,traceId:trace,agent:'cli','codebuddy.ai/toolMode':'cli'}})
  }
  // Publish only complete files, without replacing any existing session.
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const temp=file+'.tmp'
  let owned=false
  try{
   const fd=fs.openSync(temp,'wx',0o600)
   owned=true
   try{
    for(const record of records)fs.writeFileSync(fd,JSON.stringify(record)+'\n')
    fs.fsyncSync(fd)
   }finally{fs.closeSync(fd)}
   fs.linkSync(temp,file)
   fs.writeFileSync(join(dir,id+'.acp-session.json'),JSON.stringify({acpSessionId:id}),{flag:'wx',mode:0o600})
  }finally{if(owned)try{fs.unlinkSync(temp)}catch{}}
  db.exec('BEGIN IMMEDIATE')
  try{
   db.prepare(`INSERT INTO sessions(id,cwd,user_id,title,status,created_at,updated_at,last_activity_at,is_playground,model,source_mode,mode,transport)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,process.platform==='win32'?cwd.replace(/\\/g,'/'):cwd,latest.user_id,title,'completed',now,Math.max(now,last),Math.max(now,last),0,model||null,'craft','craft','local')
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return {id,file,cwd}
 }catch(e){
  // Leave no transcript behind that the index does not list.
  if(file)for(const f of [file,file.replace(/\.jsonl$/,'.acp-session.json')])try{fs.unlinkSync(f)}catch{}
  if(e instanceof Notice)throw e
  throw notice('session.saveFailed')
 }finally{db.close()}
}
