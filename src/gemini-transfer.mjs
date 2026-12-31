import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {join} from 'node:path'
import {notice,imageText} from './ui/i18n.mjs'

// Stable, separate IDs let a repeated export refer to the same conversation.
function uuid(key){
 const bytes=createHash('sha256').update('shiye:gemini:'+key).digest().subarray(0,16)
 bytes[6]=(bytes[6]&15)|64
 bytes[8]=(bytes[8]&63)|128
 return bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5')
}

// Gemini's file importer accepts ChatGPT-style chat archives. Export only visible text.
function conversation(row){
 const notes=JSON.parse(row.notes)
 if(!notes.length||!notes.every(m=>['user','assistant'].includes(m.role)&&typeof m.text==='string')){
  throw notice('gemini.incomplete')
 }
 const id=uuid(row.id),root='client-created-root'
 const mapping={[root]:{id:root,parent:null,children:[],message:null}}
 let parent=root
 const valid=n=>Number.isFinite(n)&&n>0&&n<=8640000000000000
 const fallback=notes.find(m=>valid(m.at))?.at||(valid(row.stamp)?row.stamp:Date.now())
 let first,last=0
 for(const [i,{role,text,at}] of notes.entries()){
  const key=uuid(row.id+':'+i)
  const time=Math.max(valid(at)?Math.floor(at):fallback,last+1)
  first??=time
  last=time
  const message={id:key,author:{role,name:null,metadata:{}},create_time:time/1000,update_time:null,
   content:{content_type:'text',parts:[imageText(text)]},status:'finished_successfully',end_turn:role==='assistant',
   weight:1,metadata:{},recipient:'all'}
  mapping[key]={id:key,message,parent,children:[]}
  mapping[parent].children.push(key)
  parent=key
 }
 return {id,conversation_id:id,title:row.title,create_time:first/1000,update_time:last/1000,
  current_node:parent,mapping,moderation_results:[],is_archived:false}
}

export function writeGeminiExport(rows,folder){
 const path=fs.mkdtempSync(join(folder,'gemini-'))
 const fd=fs.openSync(join(path,'conversations.json'),'wx',0o600)
 let n=0
 try{
  fs.writeFileSync(fd,'[')
  for(const row of rows){
   if(!row)throw notice('error.removed')
   fs.writeFileSync(fd,(n?',':'')+JSON.stringify(conversation(row)))
   n++
  }
  fs.writeFileSync(fd,']')
 }finally{fs.closeSync(fd)}
 return {path,n}
}

// Takeout can put the prompt in the activity title instead of a subtitle.
export function geminiInput(data){
 if(!Array.isArray(data))return data
 return data.map(item=>{
  if(typeof item?.header!=='string'||!item.header.includes('Gemini')||!Array.isArray(item.safeHtmlItem)||
     item.subtitles?.some?.(s=>s?.value)||typeof item.title!=='string')return item
  const match=/^(?:Prompted\s+|You asked\s*[:：]\s*|(?:提示词|提问|你问了|您问了)\s*[:：]\s*)([\s\S]+)/i.exec(item.title)
  return match?{...item,subtitles:[{value:match[1]}]}:item
 })
}
