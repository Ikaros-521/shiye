import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {basename,join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {setLanguage} from '../src/ui/i18n.mjs'

// The error-message assertions below read English labels; pin them regardless of the device default.
setLanguage('en')
const threadId=id=>createHash('sha256').update('zcode:'+id).digest('hex').slice(0,32)
const report={internal:0,aborted:0,empty:0,issues:[],warning:''}

// A ZCode home with the two stores its own tooling writes: the CLI session DB and the desktop task index.
function fixture(t){
 const root=fs.realpathSync.native(fs.mkdtempSync(join(tmpdir(),'shiye-zcode-')))
 const home=join(root,'zcode'),folder=join(root,'项目 ZCode 1.2')
 fs.mkdirSync(join(home,'cli','db'),{recursive:true})
 fs.mkdirSync(join(home,'v2'))
 fs.mkdirSync(folder)
 const cli=new DatabaseSync(join(home,'cli','db','db.sqlite'))
 t.after(()=>{try{cli.close()}catch{};try{index.close()}catch{};fs.rmSync(root,{recursive:true,force:true})})
 cli.exec(`CREATE TABLE session(id TEXT PRIMARY KEY,project_id TEXT,parent_id TEXT,slug TEXT,directory TEXT,path TEXT,title TEXT,version TEXT,
  time_created INTEGER,time_updated INTEGER,time_archived INTEGER,time_deleted INTEGER,task_type TEXT,title_source TEXT,trace_id TEXT,owner_project_path TEXT);
 CREATE TABLE message(id TEXT PRIMARY KEY,session_id TEXT,time_created INTEGER,time_updated INTEGER,data TEXT,sequence INTEGER);
 CREATE TABLE part(id TEXT PRIMARY KEY,message_id TEXT,session_id TEXT,time_created INTEGER,time_updated INTEGER,data TEXT,sequence INTEGER)`)
 const index=new DatabaseSync(join(home,'v2','tasks-index.sqlite'))
 index.exec(`CREATE TABLE tasks(workspace_key TEXT,workspace_path TEXT,workspace_identity TEXT,task_id TEXT,title TEXT,task_status TEXT,provider TEXT,mode TEXT,
  model TEXT,migration_source TEXT,forked_from_task_id TEXT,created_at INTEGER,updated_at INTEGER,unread_at INTEGER,pinned INTEGER DEFAULT 0,
  archived INTEGER DEFAULT 0,deleted INTEGER DEFAULT 0,title_overridden INTEGER DEFAULT 0,meta_json TEXT,searchable_text TEXT,host_id TEXT,
  root_path TEXT,project_id TEXT,cli_title TEXT,cli_title_source TEXT,cli_created_at INTEGER,cli_updated_at INTEGER,cli_deleted INTEGER DEFAULT 0);
 CREATE TABLE projects(project_id TEXT PRIMARY KEY,host_id TEXT NOT NULL,name TEXT NOT NULL,name_overridden INTEGER NOT NULL DEFAULT 0,position INTEGER NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,pinned_at INTEGER,deleted INTEGER NOT NULL DEFAULT 0,deleted_at INTEGER,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
 CREATE UNIQUE INDEX projects_host_name ON projects(host_id,name) WHERE deleted=0;
 CREATE TABLE project_roots(project_id TEXT,root_path TEXT,position INTEGER,is_primary INTEGER)`)
 const env={...process.env,SHIYE_LANG:'en',SHIYE_LIBRARY:root,SHIYE_CODEX:join(root,'no-codex'),SHIYE_ZCODE:home,SHIYE_ANTIGRAVITY:join(root,'no-gravity'),SHIYE_WORKBUDDY:join(root,'no-workbuddy'),CLAUDE_CONFIG_DIR:join(root,'claude')}
 const invoke=(action,args={})=>{
  const r=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],{input:JSON.stringify({action,...args}),encoding:'utf8',env})
  assert.equal(r.status,0,r.stderr)
  return JSON.parse(r.stdout)
 }
 // One archived conversation, the way a file import leaves it, to copy into ZCode.
 const thread=(id,title,notes)=>{
  invoke('list')
  const archive=new DatabaseSync(join(root,'archive.sqlite'))
  archive.prepare("INSERT INTO threads VALUES (?,'chatgpt',?,1,?,1,'')").run(id,title,JSON.stringify(notes))
  archive.close()
 }
 return {root,home,folder,cli,index,invoke,thread}
}
let seq=0
function session(cli,{id,title,updated,parent=null,type='interactive',deleted=null}){
 cli.prepare('INSERT INTO session(id,project_id,parent_id,slug,directory,path,title,version,time_created,time_updated,time_archived,time_deleted,task_type,title_source,trace_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,'proj_x',parent,id,'C:\\work','C:\\work',title,'0.18.4',updated-1000,updated,null,deleted,type,'generated','t-'+id)
}
function message(cli,{session:id,msg,role,at,parts,...extra}){
 cli.prepare('INSERT INTO message VALUES(?,?,?,?,?,?)').run(msg,id,at,at,JSON.stringify({role,time:{created:at},agent:'zcode-agent',...extra}),seq++)
 for(const [i,data] of parts.entries())cli.prepare('INSERT INTO part VALUES(?,?,?,?,?,?,?)').run(msg+'_p'+i,msg,id,at,at,JSON.stringify(data),i)
}
const text=(value,extra={})=>({type:'text',text:value,...extra})

test('Sync reads ZCode tasks and forks only, keeps visible Q&A text and skips unchanged sessions',t=>{
 const {cli,index,invoke}=fixture(t)
 const at=1765000000000
 session(cli,{id:'sess_a',title:'Task A',updated:at+50})
 message(cli,{session:'sess_a',msg:'m1',role:'user',at,parts:[text('First question')],semantics:{kind:'user_prompt',uiVisibility:'visible'}})
 message(cli,{session:'sess_a',msg:'m2',role:'assistant',at:at+10,parts:[{type:'reasoning',text:'thinking'},text('First answer'),{type:'tool',tool:'Bash',state:{status:'completed',output:'raw output'}}],modelId:'GLM-9',semantics:{kind:'assistant_response',uiVisibility:'visible'}})
 message(cli,{session:'sess_a',msg:'m3',role:'user',at:at+20,parts:[text('todo reminder')],synthetic:true,semantics:{kind:'todo_reminder',uiVisibility:'hidden'}})
 message(cli,{session:'sess_a',msg:'m4',role:'assistant',at:at+30,parts:[text('hidden reply')],semantics:{kind:'assistant_response',uiVisibility:'hidden'}})
 message(cli,{session:'sess_a',msg:'m5',role:'user',at:at+40,parts:[text('Old format')],model:{modelID:'GLM-8'}})
 message(cli,{session:'sess_a',msg:'m6',role:'assistant',at:at+50,parts:[text('Part one',{synthetic:true}),text('Part two'),text('Part three')]})
 session(cli,{id:'sess_fork',title:'Forked',updated:at+70,parent:'sess_a',type:'fork'})
 message(cli,{session:'sess_fork',msg:'f1',role:'user',at:at+60,parts:[text('Fork question')]})
 session(cli,{id:'sess_sub',title:'Subagent',updated:at+80,parent:'sess_a',type:'subagent_child'})
 message(cli,{session:'sess_sub',msg:'s1',role:'user',at:at+70,parts:[text('Subagent prompt')]})
 session(cli,{id:'sess_del',title:'Deleted',updated:at+90,deleted:at+90})
 message(cli,{session:'sess_del',msg:'d1',role:'user',at:at+80,parts:[text('Deleted prompt')]})
 session(cli,{id:'sess_empty',title:'Empty',updated:at+95})
 message(cli,{session:'sess_empty',msg:'e1',role:'user',at:at+90,parts:[text('reminder')],synthetic:true})

 assert.deepEqual(invoke('sync').data,{added:2,updated:0,same:0,failed:0,report})
 const list=invoke('list',{source:'zcode'}).data
 assert.equal(list.total,2)
 assert.equal(list.counts.zcode,2)
 assert.ok(list.last.zcode>0&&list.synced===list.last.zcode)
 const id=threadId('sess_a')
 assert.deepEqual(invoke('read',{id}).data,{id,source:'zcode',title:'Task A',stamp:at+50,star:0,model:'GLM-9',bucket:'plain',project:'',category:'Session',
  notes:[{role:'user',text:'First question',at},{role:'assistant',text:'First answer',at:at+10},{role:'user',text:'Old format',at:at+40},{role:'assistant',text:'Part two\n\nPart three',at:at+50}]})
 assert.deepEqual(invoke('read',{id:threadId('sess_fork')}).data.notes,[{role:'user',text:'Fork question',at:at+60}])
 assert.deepEqual(invoke('sync').data,{added:0,updated:0,same:2,failed:0,report})

 index.exec("INSERT INTO projects VALUES('p','local','Demo',0,0,0,NULL,0,NULL,1,1)")
 index.prepare('INSERT INTO project_roots VALUES(?,?,0,1)').run('p','C:\\work')
 assert.equal(invoke('sync').data.same,2)
 const groups=invoke('list',{bucket:'project'}).data
 assert.equal(groups.total,2)
 assert.equal(groups.projects[0].category,'Demo')
 assert.equal(invoke('list',{bucket:'plain'}).data.total,0)
 cli.prepare('UPDATE session SET time_updated=? WHERE id=?').run(at+500,'sess_a')
 message(cli,{session:'sess_a',msg:'m7',role:'user',at:at+500,parts:[text('Follow up')]})
 assert.deepEqual(invoke('sync').data,{added:0,updated:1,same:1,failed:0,report})
 assert.deepEqual(invoke('read',{id}).data.notes.at(-1),{role:'user',text:'Follow up',at:at+500})
})

test('A copy for ZCode joins a project for its folder the way opening one there does, and adds a task without touching existing rows',t=>{
 const {home,cli,index,folder,invoke,thread}=fixture(t)
 const at=1765000000000
 const notes=[{role:'user',text:'问题一 "引号" <tag>',at},{role:'assistant',text:'回答一',at:at+20},{role:'user',text:'继续',at:null},{role:'assistant',text:'回答二',at:null}]
 const source='a'.repeat(32),title='订单系统'
 thread(source,title,notes)
 // An existing task and the app version must survive untouched.
 session(cli,{id:'sess_old',title:'Old',updated:at})
 index.prepare('INSERT INTO tasks(workspace_key,task_id,title,provider) VALUES(?,?,?,?)').run('C:\\work','sess_old','Old','glm')
 const project=(id,name,root,{deleted=0,position=0}={})=>{
  index.prepare('INSERT INTO projects VALUES(?,?,?,0,?,0,NULL,?,NULL,1,1)').run(id,'local',name,position,deleted)
  index.prepare('INSERT INTO project_roots VALUES(?,?,0,1)').run(id,root)
 }
 // The folder was a project once, but that one is deleted; another project already carries the folder's name.
 project('proj-gone',basename(folder),folder,{deleted:1})
 project('proj-other',basename(folder),'D:\\elsewhere',{position:4})
 project('proj-top','其他','D:\\top',{position:-2})
 const tasksBefore=index.prepare('SELECT * FROM tasks ORDER BY task_id').all()
 const sessionsBefore=cli.prepare('SELECT * FROM session ORDER BY id').all()

 const result=invoke('createSession',{target:'zcode',folder,id:source}).data
 assert.ok(/^sess_[0-9a-f-]{36}$/.test(result.id))
 assert.deepEqual({file:result.file,cwd:result.cwd},{file:join(home,'cli','db','db.sqlite'),cwd:folder})
 const {meta_json,project_id,...task}=index.prepare('SELECT * FROM tasks WHERE task_id=?').get(result.id)
 const trace=JSON.parse(meta_json).traceId
 assert.match(trace,/^[0-9a-f-]{36}$/)
 assert.match(project_id,/^[0-9a-f-]{36}$/)
 assert.deepEqual(task,{workspace_key:folder,workspace_path:folder,workspace_identity:null,task_id:result.id,title,task_status:null,provider:'glm',mode:'default',model:null,
  migration_source:null,forked_from_task_id:null,created_at:result.stamp,updated_at:result.stamp,unread_at:null,pinned:0,archived:0,deleted:0,title_overridden:0,
  searchable_text:'问题一 "引号" <tag>\n回答一\n继续\n回答二',host_id:'local',root_path:folder,cli_title:title,cli_title_source:'first_input',cli_created_at:result.stamp,cli_updated_at:result.stamp,cli_deleted:0})
 // ZCode lists a task under its folder only through a project, so the folder becomes one on top of the list, named after itself.
 assert.deepEqual({...index.prepare('SELECT * FROM projects WHERE project_id=?').get(project_id)},{project_id,host_id:'local',name:basename(folder)+' (2)',name_overridden:0,position:-3,pinned:0,pinned_at:null,deleted:0,deleted_at:null,created_at:result.stamp,updated_at:result.stamp})
 assert.deepEqual(index.prepare('SELECT * FROM project_roots WHERE project_id=?').all(project_id).map(r=>({...r})),[{project_id,root_path:folder,position:0,is_primary:1}])
 assert.deepEqual(JSON.parse(meta_json),{taskId:result.id,traceId:trace,title,workspacePath:folder,createdAt:result.stamp,updatedAt:result.stamp,mode:'default',provider:'glm'})
 // The app-server keys the project by its lower-cased path: other characters become single dashes and dots stay.
 assert.deepEqual({...cli.prepare('SELECT * FROM session WHERE id=?').get(result.id)},{id:result.id,project_id:'proj_'+folder.toLowerCase().split(/[^a-z0-9._-]+/).filter(Boolean).join('-').slice(0,80),parent_id:null,
  slug:result.id,directory:folder,path:folder,title,version:'0.18.4',time_created:result.stamp,time_updated:result.stamp,time_archived:null,time_deleted:null,task_type:'interactive',title_source:'first_input',trace_id:trace,owner_project_path:folder})
 const messages=cli.prepare('SELECT id,time_created,data,sequence FROM message WHERE session_id=? ORDER BY sequence').all(result.id)
 const data=messages.map(m=>JSON.parse(m.data))
 // Missing times fall back to the first known one, and times never run backwards.
 assert.deepEqual(data.map(d=>d.time.created),[at,at+20,at+21,at+22])
 assert.deepEqual(data[0],{role:'user',time:{created:at},agent:'zcode-agent',content:'问题一 "引号" <tag>',modelSelection:{providerId:'glm',modelId:'unknown'},model:{}})
 assert.deepEqual(data[1],{role:'assistant',time:{created:at+20,completed:at+20},agent:'zcode-agent',content:'回答一',modelId:'unknown',providerId:'glm',mode:'default',path:{cwd:folder,root:folder},
  cost:0,tokens:{input:0,output:0,reasoning:0,cache:{read:0,write:0}},finish:'stop',parentID:messages[0].id})
 assert.equal(data[3].parentID,messages[2].id)
 assert.deepEqual(cli.prepare('SELECT message_id,data FROM part WHERE session_id=? ORDER BY rowid').all(result.id).map(p=>[p.message_id,JSON.parse(p.data)]),
  messages.map((m,i)=>[m.id,{type:'text',text:notes[i].text,time:{start:data[i].time.created,end:data[i].time.created}}]))
 assert.deepEqual(index.prepare('SELECT * FROM tasks WHERE task_id<>? ORDER BY task_id').all(result.id),tasksBefore)
 assert.deepEqual(cli.prepare('SELECT * FROM session WHERE id<>? ORDER BY id').all(result.id),sessionsBefore)

 // The folder is a project now, so the next copy joins it instead of adding another.
 thread('b'.repeat(32),'第二次',[{role:'user',text:'又一问',at:null},{role:'assistant',text:'又一答',at:null}])
 const projectsBefore=index.prepare('SELECT * FROM projects ORDER BY project_id').all(),rootsBefore=index.prepare('SELECT * FROM project_roots ORDER BY project_id').all()
 const second=invoke('createSession',{target:'zcode',folder,id:'b'.repeat(32)}).data
 assert.equal(index.prepare('SELECT project_id FROM tasks WHERE task_id=?').get(second.id).project_id,project_id)
 assert.deepEqual(index.prepare('SELECT * FROM projects ORDER BY project_id').all(),projectsBefore)
 assert.deepEqual(index.prepare('SELECT * FROM project_roots ORDER BY project_id').all(),rootsBefore)

 // The unmodified copies are left out of the next sync; once continued, a copy is a new conversation.
 assert.deepEqual(invoke('sync').data,{added:0,updated:0,same:2,failed:0,report})
 assert.equal(invoke('list',{source:'zcode'}).data.total,0)
 cli.prepare('UPDATE session SET time_updated=time_updated+1000 WHERE id=?').run(result.id)
 message(cli,{session:result.id,msg:'next',role:'user',at:at+9000,parts:[text('And then?')]})
 assert.deepEqual(invoke('sync').data,{added:1,updated:0,same:1,failed:0,report})
 assert.deepEqual(invoke('read',{id:threadId(result.id)}).data.notes,[...notes.map((n,i)=>({...n,at:data[i].time.created})),{role:'user',text:'And then?',at:at+9000}])
})

test('Without a usable ZCode store nothing is written and the other tools still sync',t=>{
 const {root,home,cli,index,folder,invoke,thread}=fixture(t)
 const source='a'.repeat(32)
 thread(source,'标题',[{role:'user',text:'问题',at:null},{role:'assistant',text:'回答',at:null}])
 assert.equal(invoke('createSession',{target:'zcode',folder,id:source}).data.file,join(home,'cli','db','db.sqlite'))
 cli.close()
 index.close()
 fs.rmSync(home,{recursive:true})
 const missing='ZCode has not saved any conversations on this computer yet. Finish a conversation in ZCode first, then choose the folder again.'
 assert.equal(invoke('createSession',{target:'zcode',folder,id:source}).error,missing)
 assert.equal(invoke('sync').error,'No Codex, ZCode, WorkBuddy or Antigravity records were found on this computer yet. Finish a local conversation in one of them first.')
 // A store from an unknown ZCode version is reported, not imported, and does not hide the problem.
 fs.mkdirSync(join(home,'cli','db'),{recursive:true})
 fs.mkdirSync(join(home,'v2'))
 const broken=new DatabaseSync(join(home,'cli','db','db.sqlite'))
 broken.exec('CREATE TABLE other(x)')
 broken.close()
 new DatabaseSync(join(home,'v2','tasks-index.sqlite')).close()
 assert.equal(invoke('createSession',{target:'zcode',folder,id:source}).error,"ZCode's session store could not be read. Update Shiye or ZCode, then sync again.")
 const stats=invoke('sync').data
 assert.deepEqual({...stats,report:{...stats.report,issues:stats.report.issues.map(i=>i.name)}},{added:0,updated:0,same:0,failed:1,report:{...report,issues:['ZCode']}})
 assert.equal(stats.report.issues[0].reason,'issue.read')
 assert.equal(invoke('list').data.syncReport.report.issues[0].reason,'The file could not be read')
 assert.equal(invoke('list').data.total,1)
})
