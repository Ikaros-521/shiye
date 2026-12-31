import {DatabaseSync} from 'node:sqlite'
import {existsSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,normalize,basename,sep} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {notice} from './ui/i18n.mjs'

export const codexHome=process.env.SHIYE_CODEX||process.env.CODEX_HOME||join(homedir(),'.codex')
const win=process.platform==='win32'
// Codex on Windows stores a thread's cwd verbatim (\\?\C:\dir, \\?\UNC\server\share) while project roots are plain; NTFS names ignore case too.
export const canonical=path=>{
 if(!path)return ''
 const p=normalize(path).normalize('NFC')
 return (win?p.replace(/^\\\\\?\\UNC\\/i,'\\\\').replace(/^\\\\\?\\/,''):p).replace(/[\\/]+$/,'')
}
// Comparison form only; the stored root keeps its case so group keys and labels stay stable.
export const fold=p=>win?p.toUpperCase():p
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

// Desktop groups local conversations by workspace root. Its project IDs
// differ from the IDs in the CLI's state database.
export function ensureDesktopProject(cwd,threadIds){
 const file=join(codexHome,'.codex-global-state.sqlite')
 if(!existsSync(file))return false
 const db=new DatabaseSync(file)
 try{
  const state=stateFile()
  if(state)db.prepare('ATTACH DATABASE ? AS indexed').run(join(codexHome,state))
  db.exec('PRAGMA busy_timeout=3000; BEGIN IMMEDIATE')
  const read=db.prepare("SELECT value FROM settings WHERE scope='global' AND key=?")
  const write=db.prepare("INSERT INTO settings(scope,key,value) VALUES('global',?,?) ON CONFLICT(scope,key) DO UPDATE SET value=excluded.value")
  function setting(key){
   const value=JSON.parse(read.get(key)?.value??'{}')
   if(!value||typeof value!=='object'||Array.isArray(value))throw notice('session.projectFailed')
   return value
  }
  const projects=setting('local-projects')
  const path=fold(canonical(cwd))
  let project=Object.values(projects).find(p=>p.rootPaths.some(root=>fold(canonical(root))===path))
  const now=Date.now()
  if(!project){
   const id=randomUUID()
   project={id,name:basename(cwd)||cwd,rootPaths:[cwd],createdAt:now,updatedAt:now}
   projects[id]=project
   write.run('local-projects',JSON.stringify(projects))
   const order=JSON.parse(read.get('project-order')?.value??'[]')
   order.push(id)
   write.run('project-order',JSON.stringify(order))
  }
  const assignments=setting('thread-project-assignments')
  let changed=false
  for(const id of threadIds){
   codexThreadUrl(id)
   if(Object.hasOwn(assignments,id))continue
   assignments[id]={projectKind:'local',projectId:project.id}
   changed=true
  }
  if(changed)write.run('thread-project-assignments',JSON.stringify(assignments))
  if(state&&db.prepare("SELECT 1 FROM indexed.sqlite_master WHERE type='table' AND name='project_idempotency_keys'").get()){
   const root=db.prepare('SELECT project_id FROM indexed.project_roots WHERE path=?').get(cwd)
   const mapped=db.prepare('SELECT project_id FROM indexed.project_idempotency_keys WHERE key=?').get(project.id)
   const id=mapped?.project_id||root?.project_id||randomUUID()
   if(!root&&!mapped){
    db.prepare('INSERT INTO indexed.projects(id,name,position,created_at_ms,updated_at_ms) SELECT ?,?,coalesce(max(position),-1)+1,?,? FROM indexed.projects').run(id,project.name,now,now)
    db.prepare('INSERT INTO indexed.project_roots(project_id,position,path) VALUES(?,0,?)').run(id,cwd)
    db.prepare('INSERT INTO indexed.project_idempotency_keys(key,project_id,created_at_ms) VALUES(?,?,?)').run(project.id,id,now)
   }
   if(db.prepare('PRAGMA indexed.table_info(threads)').all().some(c=>c.name==='project_id')){
    const assign=db.prepare('UPDATE indexed.threads SET project_id=? WHERE id=? AND cwd=? AND project_id IS NULL AND archived=0')
    for(const threadId of threadIds)assign.run(id,threadId,cwd)
   }
  }
  db.exec('COMMIT')
  return true
 }finally{db.close()}
}

function stateFile(){
 const file=existsSync(codexHome)&&readdirSync(codexHome).filter(n=>/^state_\d+\.sqlite$/.test(n)).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))[0]
 return file
}

// Codex lists threads from SQLite once its initial rollout scan is complete.
// Insert only new rows, never change an existing thread or migrate Codex's schema.
export function registerCodex({id,file,cwd,title,notes,now}){
 const state=stateFile()
 if(!state)return false
 codexThreadUrl(id)
 const ms=Date.parse(now),seconds=Math.floor(ms/1000)
 const first=notes.find(m=>m.role==='user').text
 const row={
  id,rollout_path:file,created_at:seconds,updated_at:seconds,created_at_ms:ms,updated_at_ms:ms,
  recency_at:seconds,recency_at_ms:ms,source:'cli',originator:'shiye',model_provider:'openai',
  cwd,title:title||first.slice(0,120),name:title||null,first_user_message:first,preview:first.slice(0,512),
  has_user_event:1,sandbox_policy:'{"type":"read-only"}',approval_mode:'on-request'
 }
 const db=new DatabaseSync(join(codexHome,state))
 try{
  db.exec('PRAGMA busy_timeout=3000')
  const columns=new Set(db.prepare('PRAGMA table_info(threads)').all().map(c=>c.name))
  const fields=Object.keys(row).filter(k=>columns.has(k))
  db.prepare('INSERT INTO threads ('+fields.join(',')+') VALUES ('+fields.map(()=>'?').join(',')+') ON CONFLICT(id) DO NOTHING')
   .run(...fields.map(k=>row[k]))
  const saved=db.prepare('SELECT rollout_path FROM threads WHERE id=?').get(id)
  if(saved?.rollout_path!==file)throw notice('session.indexFailed')
  return true
 }finally{db.close()}
}

export function loadIndex(){
 const threads=new Map(),projects=new Map(),roots=[]
 const file=stateFile()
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
