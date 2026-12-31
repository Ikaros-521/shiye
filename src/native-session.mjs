import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {homedir} from 'node:os'
import {join,isAbsolute} from 'node:path'
import {codexHome,registerCodex} from './codex-index.mjs'
import {createZCodeSession} from './zcode-index.mjs'
import {createWorkBuddySession} from './workbuddy-index.mjs'
import {notice} from './ui/i18n.mjs'

export function projectPath(path){
 if(typeof path==='string'&&isAbsolute(path)&&!/[\x00-\x1f\x7f]/.test(path)){
  try{
   const resolved=fs.realpathSync.native(path)
   if(fs.statSync(resolved).isDirectory()&&!/[\x00-\x1f\x7f]/.test(resolved))return resolved
  }catch{}
 }
 throw notice('session.projectInvalid')
}

// Claude Code keys its projects by the sanitized absolute working directory.
function projectKey(cwd){
 const key=cwd.replace(/[^a-zA-Z0-9]/g,'-')
 if(key.length<=200)return key
 let hash=0
 for(let i=0;i<cwd.length;i++)hash=(Math.imul(hash,31)+cwd.charCodeAt(i))|0
 return key.slice(0,200)+'-'+Math.abs(hash).toString(36)
}
function* claudeRecords({id,cwd,notes,title,now}){
 let parentUuid=null
 for(const {role,text,at} of notes){
  const uuid=randomUUID()
  const message=role==='user'?{role,content:text}:{
   role,type:'message',id:'msg_'+uuid.replaceAll('-',''),model:'unknown',
   content:[{type:'text',text}],stop_reason:'end_turn',stop_sequence:null,
   usage:{input_tokens:0,output_tokens:0}
  }
  yield {type:role,uuid,parentUuid,isSidechain:false,userType:'external',cwd,sessionId:id,
   timestamp:iso(at,now),message}
  parentUuid=uuid
 }
 yield {type:'custom-title',sessionId:id,customTitle:title}
}
const iso=(at,fallback)=>Number.isFinite(at)&&at>0&&at<=8640000000000000?new Date(at).toISOString():fallback
function* codexRecords({id,cwd,notes,now}){
 yield {timestamp:now,type:'session_meta',payload:{id,timestamp:now,cwd,originator:'shiye',cli_version:'0.0.0',source:'cli',model_provider:'openai'}}
 // Codex resumes from response items, and renders the turn history from events.
 for(const {role,text,at} of notes){
  const timestamp=iso(at,now),user=role==='user'
  yield {timestamp,type:'response_item',payload:{type:'message',role,content:[{type:user?'input_text':'output_text',text}]}}
  yield {timestamp,type:'event_msg',payload:user?
   {type:'user_message',message:text,images:[],local_images:[],text_elements:[]}:
   {type:'agent_message',message:text}}
 }
}

export function createSession(target,folder,thread){
 if(!['codex','claude-code','zcode','workbuddy'].includes(target))throw notice('session.chooseTarget')
 const cwd=projectPath(folder)
 if(cwd!==folder)throw notice('session.projectChanged')
 const {notes,title}=thread
 if(!notes.every(m=>['user','assistant'].includes(m.role)&&typeof m.text==='string'&&m.text.trim())||
    !notes.some(m=>m.role==='user'))throw notice('session.noUserMessage')
 // ZCode and WorkBuddy keep sessions in their own stores instead of files the user resumes by command.
 if(target==='zcode')return createZCodeSession(cwd,{title,notes})
 if(target==='workbuddy')return createWorkBuddySession(cwd,{title,notes})
 const now=new Date().toISOString(),id=randomUUID()
 const codex=target==='codex'
 const dir=codex?join(codexHome,'sessions',...now.slice(0,10).split('-')):
  join(process.env.CLAUDE_CONFIG_DIR||join(homedir(),'.claude'),'projects',projectKey(cwd))
 const file=join(dir,codex?'rollout-'+now.slice(0,19).replaceAll(':','-')+'-'+id+'.jsonl':id+'.jsonl')
 const records=(codex?codexRecords:claudeRecords)({id,cwd,title,notes,now})
 // Publish only a complete file, without replacing any existing session.
 const temp=file+'.tmp'
 let owned=false
 try{
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const fd=fs.openSync(temp,'wx',0o600)
  owned=true
  try{
   for(const record of records)fs.writeFileSync(fd,JSON.stringify(record)+'\n')
   fs.fsyncSync(fd)
  }finally{fs.closeSync(fd)}
  fs.linkSync(temp,file)
 }catch{throw notice('session.saveFailed')}
 finally{if(owned)try{fs.unlinkSync(temp)}catch{}}
 let warning
 if(codex){
  try{
   if(!registerCodex({id,file,cwd,title,notes,now}))warning=notice('session.noIndex').message
  }catch{
   fs.unlinkSync(file)
   throw notice('session.indexFailed')
  }
 }
 return {id,file,cwd,warning,command:(codex?'codex resume ':'claude --resume ')+id}
}
