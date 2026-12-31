import fs from 'node:fs'
import {homedir} from 'node:os'
import {join,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'

export const brain=join(process.env.SHIYE_ANTIGRAVITY||join(homedir(),'.gemini','antigravity'),'brain')

export function transcript(data,sessionId){
 const messages=[]
 let model,root,title,archiveId,externalId=sessionId,updatedAt=0
 for(const line of data.toString('utf8').replace(/^\uFEFF/,'').split(/\r?\n/)){
  if(!line.trim())continue
  const step=JSON.parse(line)
  if(!['USER_INPUT','PLANNER_RESPONSE'].includes(step.type)||typeof step.content!=='string')continue
  if(step.status&&step.status!=='DONE')continue
  const user=step.type==='USER_INPUT'
  let content=step.content
  if(user){
   const request=content.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/)
   const metadata=content.match(/<ADDITIONAL_METADATA>([\s\S]*?)<\/ADDITIONAL_METADATA>/)?.[1]||''
   const folder=metadata.match(/(?:Workspace (?:Root|Path)|Current Working Directory):\s*([^\r\n]+)/i)?.[1]?.trim()
   if(folder&&isAbsolute(folder))root??=folder
   content=request?.[1]??content.split('<ADDITIONAL_METADATA>')[0]
  }else if(step.model)model=step.model
  if(!content.trim())continue
  if(!messages.length){
   if(!sessionId&&typeof step.conversation_id==='string')externalId=step.conversation_id
   if(!sessionId&&typeof step.shiye_id==='string'&&/^[0-9a-f]{32}$/.test(step.shiye_id))archiveId=step.shiye_id
   title=step.title
  }
  const createdAt=Date.parse(step.created_at)||0
  updatedAt=Math.max(updatedAt,createdAt)
  messages.push({role:user?'user':'assistant',content,createdAt})
 }
 if(!messages.some(m=>m.role==='user'))return
 externalId||=createHash('sha256').update(JSON.stringify(messages[0])).digest('hex')
 return {externalId,archiveId,title,model,updatedAt,messages,root}
}

// Keep the portable log and the readable context together, outside the app's live store.
export function exportTranscripts(rows,folder,markdown){
 const path=fs.mkdtempSync(join(folder,'Antigravity-'))
 let n=0
 for(const row of rows){
  const dir=join(path,row.id)
  fs.mkdirSync(dir)
  const lines=JSON.parse(row.notes).map((m,i)=>({
   conversation_id:row.id,...(i===0?{title:row.title,...(row.source==='antigravity'?{shiye_id:row.id}:{})}:{}),step_index:i,status:'DONE',
   source:m.role==='user'?'USER_EXPLICIT':'MODEL',
   type:m.role==='user'?'USER_INPUT':'PLANNER_RESPONSE',
   created_at:new Date(m.at||row.stamp).toISOString(),
   content:m.role==='user'?'<USER_REQUEST>\n'+m.text+'\n</USER_REQUEST>':m.text
  }))
  fs.writeFileSync(join(dir,'transcript.jsonl'),lines.map(x=>JSON.stringify(x)).join('\n')+'\n')
  fs.writeFileSync(join(dir,'context.md'),markdown(row))
  n++
 }
 return {n,path}
}
