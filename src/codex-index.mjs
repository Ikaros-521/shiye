import {DatabaseSync} from 'node:sqlite'
import {existsSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,normalize,basename,sep} from 'node:path'
import {createHash} from 'node:crypto'
import {notice} from './ui/i18n.mjs'

export const codexHome=process.env.SHIYE_CODEX||process.env.CODEX_HOME||join(homedir(),'.codex')
const win=process.platform==='win32'
// Codex on Windows stores a thread's cwd verbatim (\\?\C:\dir, \\?\UNC\server\share) while project roots are plain; NTFS names ignore case too.
const canonical=path=>{
 if(!path)return ''
 const p=normalize(path).normalize('NFC')
 return (win?p.replace(/^\\\\\?\\UNC\\/i,'\\\\').replace(/^\\\\\?\\/,''):p).replace(/[\\/]+$/,'')
}
// Comparison form only; the stored root keeps its case so group keys and labels stay stable.
const fold=p=>win?p.toUpperCase():p
const key=value=>createHash('sha256').update(value).digest('hex').slice(0,32)
export const archiveId=id=>key('codex:'+id)
export function codexThreadUrl(id){
 if(typeof id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw notice('codex.invalidId')
 return 'codex://threads/'+id
}

export function originalCodexUrl(id,{threads,warning}=loadIndex()){
 if(warning)throw notice(warning)
 for(const thread of threads.values()){
  if(!thread.archived&&archiveId(thread.id)===id)return codexThreadUrl(thread.id)
 }
 throw notice('codex.originalMissing')
}

export function loadIndex(){
 const threads=new Map(),projects=new Map(),roots=[]
 const file=existsSync(codexHome)&&readdirSync(codexHome).filter(n=>/^state_\d+\.sqlite$/.test(n)).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))[0]
 let db,warning=''
 if(file){
  try{
   db=new DatabaseSync(join(codexHome,file),{readOnly:true})
   db.exec('PRAGMA busy_timeout=2000; BEGIN')
   const columns=db.prepare('PRAGMA table_info(threads)').all().map(c=>c.name)
   const fields=['id','title','name','source','thread_source','project_id','cwd','archived'].filter(k=>columns.includes(k))
   for(const t of db.prepare('SELECT '+fields.join(',')+' FROM threads').iterate())threads.set(t.id,t)
   const tables=new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name))
   if(tables.has('projects')){
    for(const p of db.prepare('SELECT id,name FROM projects').iterate())projects.set(p.id,p)
   }
   if(tables.has('project_roots')){
    for(const r of db.prepare('SELECT project_id,path FROM project_roots').iterate()){
     const path=canonical(r.path),p=projects.get(r.project_id)
     if(path&&p){roots.push({path,fold:fold(path),p});p.root??=path}
    }
    roots.sort((a,b)=>b.fold.length-a.fold.length)
   }
  }catch{warning='codex.indexWarning'} // a key; the engine renders it per language
  finally{db?.close()}
 }
 function classify(meta){
  const t=threads.get(meta?.id)
  let source=t?.source??meta?.source
  if(typeof source==='string'&&source.startsWith('{'))try{source=JSON.parse(source)}catch{}
  const type=t?.thread_source
  const aux=source?.subagent?.other==='guardian'||type==='guardian_review'?'内部审核':
   type==='automation'?'自动任务':type==='agent_created_thread'?'AI 创建的会话':
   type==='subagent'||source?.subagent?'子任务':''
  if(aux)return {bucket:'aux',project:'',label:aux}
  const cwd=fold(canonical(t?.cwd||meta?.cwd))
  const project=projects.get(t?.project_id)||roots.find(r=>cwd===r.fold||cwd.startsWith(r.fold+sep))?.p
  if(project)return {bucket:'project',project:key(project.root||project.id),label:project.name||basename(project.root||'')||'未命名项目'}
  return {bucket:'plain',project:'',label:'普通会话'}
 }
 return {threads,classify,warning}
}
