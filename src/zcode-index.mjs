import {DatabaseSync} from 'node:sqlite'
import {existsSync} from 'node:fs'
import {homedir} from 'node:os'
import {basename,join,sep} from 'node:path'
import {randomUUID} from 'node:crypto'
import {canonical,fold} from './codex-index.mjs'
import {notice,Notice} from './ui/i18n.mjs'

// ZCode keeps every task twice: the desktop index lists it and the CLI store holds the transcript.
export const zcodeHome=process.env.SHIYE_ZCODE||join(homedir(),'.zcode')
const [cliFile,indexFile]=['cli/db/db.sqlite','v2/tasks-index.sqlite'].map(p=>join(zcodeHome,p))
export const zcodeKey=id=>'zcode:'+id
const has=(db,tables)=>tables.every(t=>db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t))
const valid=n=>Number.isFinite(n)&&n>0&&n<=8640000000000000

// Reminders and tool traffic are synthetic or hidden; only prompts and replies carry the conversation.
const visible=`json_extract(m.data,'$.role') IN ('user','assistant') AND json_extract(p.data,'$.type')='text'
 AND coalesce(json_extract(m.data,'$.synthetic'),0)=0 AND coalesce(json_extract(p.data,'$.synthetic'),0)=0
 AND coalesce(json_extract(m.data,'$.semantics.uiVisibility'),'visible')='visible'
 AND coalesce(json_extract(m.data,'$.semantics.kind'),'') IN ('','user_prompt','assistant_response')`
// Desktop project ids differ from the CLI's generated session project ids.
function projectLookup(){
 const fallback=s=>({root:s.owner||s.directory})
 if(!existsSync(indexFile))return fallback
 let index
 try{
  index=new DatabaseSync(indexFile,{readOnly:true})
  if(!has(index,['projects','project_roots']))return fallback
  const roots=index.prepare(`SELECT p.name,r.root_path FROM projects p JOIN project_roots r USING(project_id)
   WHERE p.host_id='local' AND p.deleted=0 ORDER BY r.is_primary DESC,p.position`).all()
   .map(r=>({name:r.name,root:canonical(r.root_path)})).filter(r=>r.root)
   .map(r=>({...r,key:fold(r.root)})).sort((a,b)=>b.key.length-a.key.length)
  const tasks=new Map()
  if(has(index,['tasks'])){
   for(const row of index.prepare(`SELECT t.task_id,p.name,r.root_path FROM tasks t JOIN projects p USING(project_id)
    JOIN project_roots r USING(project_id) WHERE p.deleted=0 AND p.host_id='local' AND r.is_primary=1`).iterate())
    tasks.set(row.task_id,{root:row.root_path,name:row.name})
  }
  return s=>{
   const cwd=fold(canonical(s.owner||s.directory))
   return tasks.get(s.id)||roots.find(r=>cwd===r.key||cwd.startsWith(r.key+sep))||{}
  }
 }catch{
  // CLI transcripts remain readable while the optional desktop index is unavailable.
  return fallback
 }finally{index?.close()}
}

export function loadZCode(){
 if(!existsSync(cliFile))return null
 const db=new DatabaseSync(cliFile,{readOnly:true})
 if(!has(db,['session','message','part'])){db.close();throw notice('zcode.indexWarning')}
 db.exec('PRAGMA busy_timeout=5000')
 // Subagent transcripts belong to their parent task; forks are tasks of their own.
 const project=projectLookup()
 const owner=db.prepare("PRAGMA table_info(session)").all().some(c=>c.name==='owner_project_path')?'owner_project_path':'NULL'
 const sessions=db.prepare(`SELECT id,title,directory,${owner} AS owner,time_created AS created,time_updated AS updated FROM session WHERE time_deleted IS NULL AND coalesce(task_type,'')<>'subagent_child' ORDER BY time_created`).all()
 const parts=db.prepare(`SELECT m.id,json_extract(m.data,'$.role') AS role,m.time_created AS at,
  coalesce(json_extract(m.data,'$.modelId'),json_extract(m.data,'$.model.modelID')) AS model,json_extract(p.data,'$.text') AS text
  FROM message m JOIN part p ON p.message_id=m.id WHERE m.session_id=? AND ${visible} ORDER BY m.time_created,m.sequence,p.sequence`)
 return {
  sessions,project,
  read(id){
   const messages=[]
   // One message may span several text parts; the archive keeps one entry per message.
   for(const row of parts.all(id)){
    const last=messages.at(-1)
    if(last?.id===row.id)last.content+='\n\n'+(row.text||'')
    else messages.push({id:row.id,role:row.role,content:row.text||'',createdAt:row.at,model:row.model||undefined})
   }
   return {messages}
  },
  close(){db.close()}
 }
}

// The row ZCode writes when a folder is opened as a project: a local project on top of the list, named after the folder.
function addProject(db,cwd,now){
 const id=randomUUID(),base=basename(cwd)||cwd,taken=db.prepare('SELECT 1 FROM projects WHERE host_id=? AND name=? AND deleted=0')
 let name=base
 for(let i=2;taken.get('local',name);i++)name=base+' ('+i+')'
 db.prepare(`INSERT INTO projects(project_id,host_id,name,name_overridden,position,pinned,pinned_at,created_at,updated_at)
  VALUES(?,'local',?,0,(SELECT coalesce(min(position),1)-1 FROM projects WHERE host_id='local'),0,NULL,?,?)`).run(id,name,now,now)
 db.prepare('INSERT INTO project_roots(project_id,root_path,position,is_primary) VALUES(?,?,0,1)').run(id,cwd)
 return id
}

// Creates a task the way ZCode's own restore tool does: an index row, a session row and text parts.
// Rows are only ever added, so nothing of the existing history can be replaced.
export function createZCodeSession(cwd,{title,notes}){
 if(!existsSync(cliFile)||!existsSync(indexFile))throw notice('session.toolMissing',{name:'ZCode'})
 const cli=new DatabaseSync(cliFile),index=new DatabaseSync(indexFile)
 try{
  for(const db of [cli,index]){
   db.exec('PRAGMA busy_timeout=10000')
   if(!has(db,db===cli?['session','message','part']:['tasks','projects','project_roots']))throw notice('zcode.indexWarning')
  }
  const now=Date.now(),id='sess_'+randomUUID(),trace=randomUUID(),mode='default'
  const version=cli.prepare("SELECT version FROM session WHERE parent_id IS NULL ORDER BY time_created DESC LIMIT 1").get()?.version||'0.0.0'
  // ZCode lists a task under its folder only through a project whose root is that folder, and opening a
  // folder there registers one. A folder without a project gets one the same way, inside this transaction.
  const project=index.prepare(`SELECT p.project_id FROM projects p JOIN project_roots r USING(project_id)
   WHERE p.host_id='local' AND p.deleted=0 AND r.root_path=? ORDER BY r.is_primary DESC,p.position,p.project_id LIMIT 1`).get(cwd)?.project_id??addProject(index,cwd,now)
  const fallback=notes.find(m=>valid(m.at))?.at||now
  const records=[]
  let last=0,parent=null
  for(const m of notes){
   const at=Math.max(valid(m.at)?Math.floor(m.at):fallback,last+1),messageId='msg_'+randomUUID()
   last=at
   const base={role:m.role,time:{created:at,...(m.role==='assistant'?{completed:at}:{})},agent:'zcode-agent',content:m.text}
   records.push({id:messageId,at,data:m.role==='assistant'?
    {...base,modelId:'unknown',providerId:'glm',mode,path:{cwd,root:cwd},cost:0,tokens:{input:0,output:0,reasoning:0,cache:{read:0,write:0}},finish:'stop',...(parent?{parentID:parent}:{})}:
    {...base,modelSelection:{providerId:'glm',modelId:'unknown'},model:{}}})
   if(m.role==='user')parent=messageId
  }
  // The app-server keys a project by its folder path: lower-cased, other characters become one dash, 80 at most.
  const projectId='proj_'+(cwd.toLowerCase().replace(/[^a-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')||'session').slice(0,80)
  let indexed=false
  index.exec('BEGIN IMMEDIATE')
  cli.exec('BEGIN IMMEDIATE')
  try{
   index.prepare(`INSERT INTO tasks(workspace_key,workspace_path,task_id,title,provider,mode,created_at,updated_at,meta_json,searchable_text,host_id,root_path,project_id,cli_title,cli_title_source,cli_created_at,cli_updated_at,cli_deleted)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(cwd,cwd,id,title,'glm',mode,now,now,
    JSON.stringify({taskId:id,traceId:trace,title,workspacePath:cwd,createdAt:now,updatedAt:now,mode,provider:'glm'}),
    notes.map(m=>m.text).join('\n'),'local',cwd,project,title,'first_input',now,now,0)
   cli.prepare(`INSERT INTO session(id,project_id,slug,directory,path,title,version,time_created,time_updated,task_type,title_source,trace_id,owner_project_path)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,projectId,id,cwd,cwd,title,version,now,now,'interactive','first_input',trace,cwd)
   const message=cli.prepare('INSERT INTO message(id,session_id,time_created,time_updated,data,sequence) VALUES(?,?,?,?,?,?)')
   const part=cli.prepare('INSERT INTO part(id,message_id,session_id,time_created,time_updated,data,sequence) VALUES(?,?,?,?,?,?,?)')
   for(const [i,{id:mid,at,data}] of records.entries()){
    message.run(mid,id,at,at,JSON.stringify(data),i)
    part.run('part_'+randomUUID(),mid,id,at,at,JSON.stringify({type:'text',text:data.content,time:{start:at,end:at}}),0)
   }
   index.exec('COMMIT')
   indexed=true
   cli.exec('COMMIT')
  }catch(e){
   try{cli.exec('ROLLBACK')}catch{}
   if(!indexed)try{index.exec('ROLLBACK')}catch{}
   throw e
  }
  return {id,file:cliFile,cwd,stamp:now}
 }catch(e){if(e instanceof Notice)throw e;throw notice('session.saveFailed')}
 finally{cli.close();index.close()}
}
