import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname,basename} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'
import {archiveId,codexThreadUrl,originalCodexUrl} from '../src/codex-index.mjs'
import {setLanguage} from '../src/ui/i18n.mjs'

// The error-message assertions below read English labels; pin them regardless of the device default.
setLanguage('en')

const notes=[
 {role:'user',text:'项目 A\n"改动" & <test>',at:1762000000000},
 {role:'assistant',text:'第一轮结果',at:1762000000020},
 {role:'user',text:'继续',at:null},
 {role:'assistant',text:'第二轮结果',at:null}
]
function fixture(t){
 const root=fs.realpathSync.native(fs.mkdtempSync(join(tmpdir(),'shiye-resume-')))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const folder=join(root,"演示 & 'Project"),id='a'.repeat(32),title='订单系统'
 fs.mkdirSync(folder)
 const env={...process.env,SHIYE_LANG:'en',SHIYE_LIBRARY:root,SHIYE_CODEX:join(root,'codex'),SHIYE_ZCODE:join(root,'no-zcode'),SHIYE_ANTIGRAVITY:join(root,'no-gravity'),SHIYE_WORKBUDDY:join(root,'no-workbuddy'),CLAUDE_CONFIG_DIR:join(root,'claude')}
 function invoke(action,args={}){
  const r=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],
   {input:JSON.stringify({action,id,folder,...args}),encoding:'utf8',env})
  assert.equal(r.status,0,r.stderr)
  return JSON.parse(r.stdout)
 }
 invoke('list')
 const db=new DatabaseSync(join(root,'archive.sqlite'))
 db.prepare("INSERT INTO threads VALUES (?,'gemini',?,1,?,1,'')").run(id,title,JSON.stringify(notes))
 db.close()
 return {invoke,folder,root,title}
}
const records=file=>fs.readFileSync(file,'utf8').trimEnd().split('\n').map(line=>JSON.parse(line))

test('Claude Code writes a separate linked transcript in the selected project',t=>{
 const {invoke,folder,root,title}=fixture(t)
 const before=invoke('read')
 const create=()=>invoke('createSession',{target:'claude-code'}).data
 const {id,file,cwd,command}=create()
 assert.deepEqual({file,cwd,command},{
  file:join(root,'claude','projects',folder.replace(/[^a-zA-Z0-9]/g,'-'),id+'.jsonl'),
  cwd:folder,command:'claude --resume '+id})
 const rows=records(file)
 assert.deepEqual(rows.at(-1),{type:'custom-title',customTitle:title,sessionId:id})
 assert.deepEqual(rows.slice(0,-1).map(m=>[m.sessionId,m.cwd,m.parentUuid,m.type,m.message.role,
  m.type==='user'?m.message.content:m.message.content[0].text,Date.parse(m.timestamp)]),
 notes.map((n,i)=>[id,folder,rows[i-1]?.uuid??null,n.role,n.role,n.text,n.at??Date.parse(rows[i].timestamp)]))
 assert.equal(new Set(rows.slice(0,-1).map(m=>m.uuid)).size,notes.length)
 assert.notEqual(create().id,id)
 assert.deepEqual(records(file),rows)
 assert.deepEqual(invoke('read'),before)
 assert.deepEqual(fs.readdirSync(folder),[])
})

test('Codex preserves both history views and syncs the copy only after continuation',t=>{
 const {invoke,folder,root}=fixture(t)
 const before=invoke('read')
 const {id,file,cwd,command}=invoke('createSession',{target:'codex'}).data
 assert.equal(codexThreadUrl(id),'codex://threads/'+id)
 const [meta,...items]=records(file)
 assert.deepEqual({id:meta.payload.id,cwd:meta.payload.cwd,command,folder:cwd},{id,cwd:folder,command:'codex resume '+id,folder})
 assert.equal(dirname(file),join(root,'codex','sessions',...meta.timestamp.slice(0,10).split('-')))
 assert.equal(basename(file),'rollout-'+meta.timestamp.slice(0,19).replaceAll(':','-')+'-'+id+'.jsonl')
 assert.deepEqual(items.map(r=>[r.type,r.payload.type,r.payload.content?.[0].text??r.payload.message]),
  notes.flatMap(n=>[['response_item','message',n.text],['event_msg',n.role==='user'?'user_message':'agent_message',n.text]]))
 assert.equal(invoke('sync').data.added,0)
 const at=Date.now()
 fs.appendFileSync(file,JSON.stringify({timestamp:new Date(at).toISOString(),type:'event_msg',payload:{type:'user_message',message:'下一步'}})+'\n')
 assert.equal(invoke('sync').data.added,1)
 const copy=invoke('read',{id:archiveId(id)}).data
 assert.deepEqual(copy.notes,[...notes.map(n=>({...n,at:n.at??Date.parse(meta.timestamp)})),{role:'user',text:'下一步',at}])
 assert.deepEqual(invoke('read'),before)
 assert.deepEqual(fs.readdirSync(folder),[])
})

test('rejects unavailable projects, unknown targets and missing threads before writing',t=>{
 const {invoke,root}=fixture(t)
 for(const args of [{folder:join(root,'missing')},{folder:'relative'},{target:'unknown'},{id:'missing'}]){
  assert.ok(invoke('createSession',{target:'codex',...args}).error)
 }
 assert.equal(fs.existsSync(join(root,'codex')),false)
 assert.equal(fs.existsSync(join(root,'claude')),false)
})

test('Codex App opens only matching local, unarchived UUIDs',()=>{
 const id='019c3641-9dac-7ae1-abfa-123456789abc'
 const index={threads:new Map([[id,{id,archived:0}]])}
 assert.equal(originalCodexUrl(archiveId(id),index),'codex://threads/'+id)
 assert.throws(()=>originalCodexUrl(archiveId('missing'),index),/not found/)
 index.threads.get(id).archived=1
 assert.throws(()=>originalCodexUrl(archiveId(id),index),/not found/)
 for(const value of [id+'?prompt=x','new',id+'/extra','https://example.org',null])assert.throws(()=>codexThreadUrl(value),/Invalid/)
})

test('batch creates independent copies, skips repeats and isolates failures',t=>{
 const {invoke,root,folder}=fixture(t)
 const db=new DatabaseSync(join(root,'archive.sqlite'))
 fs.mkdirSync(join(root,'codex'))
 const index=new DatabaseSync(join(root,'codex','state_5.sqlite'))
 index.exec('CREATE TABLE threads(id TEXT PRIMARY KEY,rollout_path TEXT NOT NULL,cwd TEXT,title TEXT,has_user_event INTEGER,first_user_message TEXT)')
 const second='b'.repeat(32),native='c'.repeat(32)
 const insert=db.prepare('INSERT INTO threads VALUES (?,?,?,2,?,0,?)')
 insert.run(second,'chatgpt','Other',JSON.stringify(notes),'')
 insert.run(native,'codex','Original',JSON.stringify(notes),'')
 db.close()
 const rows=invoke('candidates',{star:true}).data
 assert.equal(rows.length,1)
 const items=[rows[0].id,'missing',second,native].map(id=>({id,folder}))
 const copy=()=>invoke('createSessions',{target:'codex',items}).data
 const first=copy()
 assert.match(first[0].command,/^codex resume /)
 assert.ok(first[1].error)
 assert.notEqual(first[2].command,first[0].command)
 const indexed=index.prepare('SELECT * FROM threads').all()
 assert.equal(indexed.length,2)
 for(const row of indexed){
  assert.equal(row.cwd,folder)
  assert.equal(row.first_user_message,notes[0].text)
  assert.equal(row.has_user_event,1)
  assert.equal(records(row.rollout_path)[0].payload.id,row.id)
  assert.ok(first.some(r=>r.sessionId===row.id))
 }
 index.close()
 assert.equal(first[3].skipped,true)
 assert.equal(copy().filter(x=>x.skipped).length,3)
 assert.equal(fs.readdirSync(join(root,'codex','sessions'),{recursive:true}).filter(f=>f.endsWith('.jsonl')).length,2)
})

test('a failed Codex index insert leaves the batch retryable',t=>{
 const {invoke,root,folder}=fixture(t)
 fs.mkdirSync(join(root,'codex'))
 const index=new DatabaseSync(join(root,'codex','state_5.sqlite'))
 index.exec('CREATE TABLE threads(id TEXT PRIMARY KEY,rollout_path TEXT,required TEXT NOT NULL)')
 const items=[{id:invoke('candidates').data[0].id,folder}]
 const copy=()=>invoke('createSessions',{target:'codex',items}).data[0]
 assert.ok(copy().error)
 assert.equal(fs.readdirSync(join(root,'codex','sessions'),{recursive:true}).filter(f=>f.endsWith('.jsonl')).length,0)
 index.exec('ALTER TABLE threads DROP COLUMN required')
 assert.ok(copy().sessionId)
 assert.equal(copy().skipped,true)
 index.close()
})

test('retry registers missing Codex desktop roots once per destination without duplicating threads',t=>{
 const {invoke,root,folder}=fixture(t)
 const items=[{id:invoke('candidates').data[0].id,folder}]
 const copy=()=>invoke('createSessions',{target:'codex',items}).data[0]
 const first=copy().sessionId
 assert.ok(first)
 const desktop=new DatabaseSync(join(root,'codex','.codex-global-state.sqlite'))
 desktop.exec("CREATE TABLE settings(scope,key,value,PRIMARY KEY(scope,key))")
 const state=new DatabaseSync(join(root,'codex','state_5.sqlite'))
 state.exec(`CREATE TABLE projects(id PRIMARY KEY,name,position,created_at_ms,updated_at_ms);
 CREATE TABLE project_roots(project_id,position,path);
 CREATE TABLE project_idempotency_keys(key PRIMARY KEY,project_id,created_at_ms);
 CREATE TABLE threads(id PRIMARY KEY,rollout_path,cwd,project_id,archived DEFAULT 0)`)
 state.prepare('INSERT INTO threads(id,cwd) VALUES(?,?)').run(first,folder)
 assert.deepEqual(copy(),{id:items[0].id,sessionId:first,skipped:true})
 assert.ok(copy().skipped)
 const next=join(root,'another')
 fs.mkdirSync(next)
 items[0].folder=next
 assert.ok(copy().sessionId)
 const assignments=JSON.parse(desktop.prepare("SELECT value FROM settings WHERE key='thread-project-assignments'").get().value)
 assert.equal(Object.keys(assignments).length,2)
 const projects=JSON.parse(desktop.prepare("SELECT value FROM settings WHERE scope='global' AND key='local-projects'").get().value)
 const roots=state.prepare('SELECT key,path FROM project_roots JOIN project_idempotency_keys USING(project_id) ORDER BY project_roots.rowid').all()
 assert.deepEqual(roots.map(r=>r.path),[folder,next])
 assert.equal(Object.keys(projects).length,2)
 assert.equal(assignments[first].projectId,roots[0].key)
 assert.equal(state.prepare('SELECT count(*) AS n FROM threads JOIN project_roots USING(project_id) WHERE cwd=path').get().n,2)
 for(const {key,path} of roots)assert.deepEqual(projects[key].rootPaths,[path])
 state.close()
 desktop.close()
})
