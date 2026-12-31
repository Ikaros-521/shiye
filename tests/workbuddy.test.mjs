import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {setLanguage} from '../src/ui/i18n.mjs'
import {projectKey} from '../src/workbuddy-index.mjs'
import {parseSessionFile} from '../src/vendor/adapters/workbuddy/adapter.ts'

// The error-message assertions below read English labels; pin them regardless of the device default.
setLanguage('en')
const threadId=id=>createHash('sha256').update('workbuddy:'+id).digest('hex').slice(0,32)
const report={internal:0,aborted:0,empty:0,issues:[],warning:''}
const uuid=n=>n.padStart(8,'0')+'-1111-4111-8111-111111111111'
const lines=file=>fs.readFileSync(file,'utf8').trimEnd().split('\n').map(l=>JSON.parse(l))

// A WorkBuddy home the way the app leaves it: a SQLite index plus one JSONL transcript per workspace folder.
function fixture(t){
 const root=fs.realpathSync.native(fs.mkdtempSync(join(tmpdir(),'shiye-workbuddy-')))
 const home=join(root,'workbuddy'),projects=join(home,'projects'),work=join(root,'Work Space')
 fs.mkdirSync(projects,{recursive:true})
 fs.mkdirSync(work)
 const db=new DatabaseSync(join(home,'workbuddy.db'))
 t.after(()=>{try{db.close()}catch{};fs.rmSync(root,{recursive:true,force:true})})
 db.exec(`CREATE TABLE sessions(id TEXT PRIMARY KEY,cwd TEXT NOT NULL,user_id TEXT NOT NULL,title TEXT,custom_title TEXT,status TEXT NOT NULL DEFAULT 'Pending',
  created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,deleted_at INTEGER,is_playground INTEGER NOT NULL DEFAULT 0,model TEXT,last_activity_at INTEGER,
  source_mode TEXT,mode TEXT,transport TEXT NOT NULL DEFAULT 'local',is_background_automation INTEGER,unread INTEGER NOT NULL DEFAULT 0,pin_order INTEGER NOT NULL DEFAULT 0)`)
 const env={...process.env,SHIYE_LANG:'en',SHIYE_LIBRARY:root,SHIYE_CODEX:join(root,'no-codex'),SHIYE_ZCODE:join(root,'no-zcode'),SHIYE_ANTIGRAVITY:join(root,'no-gravity'),SHIYE_WORKBUDDY:home,CLAUDE_CONFIG_DIR:join(root,'claude')}
 const invoke=(action,args={})=>{
  const r=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],{input:JSON.stringify({action,...args}),encoding:'utf8',env})
  assert.equal(r.status,0,r.stderr)
  return JSON.parse(r.stdout)
 }
 const row=(id,{title='Generated',custom=null,deleted=null,automation=null,updated=1765000001000,cwd=work}={})=>
  db.prepare('INSERT INTO sessions(id,cwd,user_id,title,custom_title,status,created_at,updated_at,deleted_at,is_background_automation,model,source_mode,mode,transport) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .run(id,cwd.replaceAll('\\','/'),'u1',title,custom,'completed',updated-1000,updated,deleted,automation,'hy-2','craft','craft','local')
 const user=(id,text,at)=>({id:uuid(id)+'-u',timestamp:at,type:'message',role:'user',content:[{type:'input_text',text:'<system-reminder>environment</system-reminder>'},{type:'input_text',text:'<user_query>'+text+'</user_query>'}],sessionId:uuid(id),cwd:work})
 const reply=(id,text,at)=>({id:uuid(id)+'-a',parentId:uuid(id)+'-u',timestamp:at,type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text}],providerData:{model:'hy-1'},sessionId:uuid(id),cwd:work})
 const transcript=(id,events,folder=work)=>{
  const dir=join(projects,projectKey(folder)),file=join(dir,id+'.jsonl')
  fs.mkdirSync(dirname(file),{recursive:true})
  fs.writeFileSync(file,events.map(e=>JSON.stringify(e)).join('\n')+'\n')
  return file
 }
 // One archived conversation, the way a file import leaves it, to copy into WorkBuddy.
 const thread=(id,title,notes)=>{
  invoke('list')
  const archive=new DatabaseSync(join(root,'archive.sqlite'))
  archive.prepare("INSERT INTO threads VALUES (?,'chatgpt',?,1,?,1,'')").run(id,title,JSON.stringify(notes))
  archive.close()
 }
 return {root,home,projects,work,db,invoke,row,user,reply,transcript,thread}
}

test('Sync reads WorkBuddy transcripts once each, keeps only Q&A text and honours the index',async t=>{
 const {db,invoke,row,user,reply,transcript}=fixture(t)
 const at=1765000000000
 row(uuid('11111111'),{title:'Index title',updated:at+100})
 const first=transcript(uuid('11111111'),[
  {type:'session-meta',sessionId:uuid('11111111'),timestamp:at},
  user('11111111','Question one',at+1),
  {id:'r',timestamp:at+2,type:'reasoning',rawContent:[{type:'reasoning_text',text:'Let me think'}]},
  {id:'c',timestamp:at+3,type:'function_call',name:'Read',callId:'call1',arguments:'{"p":"x"}'},
  {id:'x',timestamp:at+4,type:'function_call_result',callId:'call1',name:'Read',status:'completed',output:{type:'text',text:'file body'}},
  reply('11111111','Answer one',at+30),
  {type:'ai-title',aiTitle:'AI title'}
 ])
 row(uuid('22222222'),{title:'Generated',custom:'Custom title'})
 transcript(uuid('22222222'),[user('22222222','Second question',at+40),reply('22222222','Second answer',at+50)])
 transcript(uuid('33333333'),[user('33333333','Third question',at+60),reply('33333333','Third answer',at+70),{type:'ai-title',aiTitle:'AI title only',timestamp:at+71}])
 transcript(uuid('44444444'),[user('44444444','  Fourth\n\nquestion  ',at+80),reply('44444444','Fourth answer',at+90)])
 row(uuid('55555555'),{deleted:at+95})
 transcript(uuid('55555555'),[user('55555555','Deleted question',at+85)])
 row(uuid('66666666'),{automation:1})
 transcript(uuid('66666666'),[user('66666666','Scheduled prompt',at+86)])
 transcript(join('77777777','subagents','agent-1'),[user('77777777','Subagent prompt',at+87)])

 assert.deepEqual(invoke('sync').data,{added:4,updated:0,same:0,failed:0,report})
 const list=invoke('list',{source:'workbuddy'}).data
 assert.equal(list.total,4)
 assert.equal(list.counts.workbuddy,4)
 assert.equal(list.counts.project,4)
 assert.equal(invoke('list',{bucket:'project',project:list.projects[0].project}).data.total,4)
 db.prepare('UPDATE sessions SET is_playground=1 WHERE id=?').run(uuid('22222222'))
 assert.deepEqual(list.rows.map(r=>r.title),['Custom title','Index title','Fourth question','AI title only'])
 assert.deepEqual(invoke('read',{id:threadId(uuid('11111111'))}).data,{id:threadId(uuid('11111111')),source:'workbuddy',title:'Index title',stamp:at+100,star:0,model:'hy-1',bucket:'project',project:list.projects[0].project,category:'Work Space',
  notes:[{role:'user',text:'Question one',at:at+1},{role:'assistant',text:'Answer one',at:at+30}]})
 assert.deepEqual(invoke('read',{id:threadId(uuid('33333333'))}).data.notes.map(m=>m.text),['Third question','Third answer'])
 assert.deepEqual(invoke('sync').data,{added:0,updated:0,same:4,failed:0,report})

 assert.equal(invoke('list',{bucket:'plain'}).data.total,1)
 assert.equal(invoke('list',{bucket:'project'}).data.total,3)
 fs.appendFileSync(first,JSON.stringify(user('11111111','Follow up',at+1000))+'\n')
 assert.deepEqual(invoke('sync').data,{added:0,updated:1,same:3,failed:0,report})
 assert.deepEqual(invoke('read',{id:threadId(uuid('11111111'))}).data.notes.at(-1),{role:'user',text:'Follow up',at:at+1000})
 // Reading never writes to WorkBuddy's own index.
 assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n,4)
})

test('A copy for WorkBuddy is written in its own transcript shape and listed for the same account',async t=>{
 const {projects,work,db,invoke,row,thread}=fixture(t)
 const at=1765000000000
 const notes=[{role:'user',text:'问题一 "引号" <tag>',at},{role:'assistant',text:'回答一',at:at+20},{role:'user',text:'继续',at:null},{role:'assistant',text:'回答二',at:null}]
 const source='a'.repeat(32),title='订单系统'
 thread(source,title,notes)
 row(uuid('existing'),{title:'Existing'})
 const before=db.prepare('SELECT * FROM sessions ORDER BY id').all()

 const result=invoke('createSession',{target:'workbuddy',folder:work,id:source}).data
 assert.match(result.id,/^[0-9a-f-]{36}$/)
 // The workspace folder is named after the path: lower-case drive letter, separators become single dashes.
 const key=work.replace(/^[A-Za-z](?=:)/,d=>d.toLowerCase()).replace(/[/\\:]/g,'-').replace(/^-+|-+$/g,'').replace(/-+/g,'-')
 assert.deepEqual({file:result.file,cwd:result.cwd},{file:join(projects,key,result.id+'.jsonl'),cwd:work})
 assert.equal(fs.readFileSync(join(projects,key,result.id+'.acp-session.json'),'utf8'),JSON.stringify({acpSessionId:result.id}))
 const records=lines(result.file)
 assert.deepEqual(records.map(r=>[r.type,r.role,r.sessionId,r.cwd]),notes.map(n=>['message',n.role,result.id,work]))
 assert.deepEqual(records.map(r=>r.parentId??null),[null,records[0].id,records[1].id,records[2].id])
 // Missing times fall back to now; ids and times never run backwards.
 assert.deepEqual(records.map(r=>r.timestamp-at),[0,20,21,22])
 for(const r of records)assert.match(r.id,/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
 assert.deepEqual(records[0].content,[{type:'input_text',text:'<user_query>问题一 "引号" <tag></user_query>'}])
 assert.equal(records[0].providerData.startsNewUserRequest,true)
 assert.deepEqual(records[1].content,[{providerData:{annotations:[]},type:'output_text',text:'回答一'}])
 assert.equal(records[1].status,'completed')
 assert.equal(records[1].providerData.model,'hy-2')
 assert.match(records[0]._meta.traceparent,/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/)
 const {created_at,updated_at,last_activity_at,...listed}=db.prepare('SELECT * FROM sessions WHERE id=?').get(result.id)
 assert.ok(created_at===updated_at&&updated_at===last_activity_at&&created_at>at+22)
 assert.deepEqual(listed,{id:result.id,cwd:work.replaceAll('\\','/'),user_id:'u1',title,custom_title:null,status:'completed',
  deleted_at:null,is_playground:0,model:'hy-2',source_mode:'craft',mode:'craft',transport:'local',is_background_automation:null,unread:0,pin_order:0})
 assert.deepEqual(db.prepare('SELECT * FROM sessions WHERE id<>? ORDER BY id').all(result.id),before)
 // The copy reads back with the same text and is left out of the next sync until it is continued.
 const copy=await parseSessionFile(result.file)
 assert.deepEqual(copy.messages.map(m=>[m.role,m.content]),notes.map(n=>[n.role,n.text]))
 assert.deepEqual(invoke('sync').data,{added:0,updated:0,same:1,failed:0,report})
 assert.equal(invoke('list',{source:'workbuddy'}).data.total,0)
 fs.appendFileSync(result.file,JSON.stringify({...records[2],id:uuid('next')+'-u',timestamp:at+5000,content:[{type:'input_text',text:'<user_query>And then?</user_query>'}]})+'\n')
 assert.deepEqual(invoke('sync').data,{added:1,updated:0,same:0,failed:0,report})
 assert.deepEqual(invoke('read',{id:threadId(result.id)}).data.notes,[...notes.map((n,i)=>({...n,at:records[i].timestamp})),{role:'user',text:'And then?',at:at+5000}])
})

test('Without a usable WorkBuddy index nothing is written and a failed index leaves no transcript',t=>{
 const {home,projects,work,db,invoke,row,thread}=fixture(t)
 const source='a'.repeat(32)
 thread(source,'标题',[{role:'user',text:'问题',at:null},{role:'assistant',text:'回答',at:null}])
 const missing='WorkBuddy has not saved any conversations on this computer yet. Finish a conversation in WorkBuddy first, then choose the folder again.'
 assert.equal(invoke('createSession',{target:'workbuddy',folder:work,id:source}).error,missing)
 row(uuid('existing'))
 // An index that refuses the row must not leave a transcript behind.
 db.exec("CREATE TRIGGER refuse BEFORE INSERT ON sessions BEGIN SELECT RAISE(ABORT,'refused'); END")
 const result=invoke('createSession',{target:'workbuddy',folder:work,id:source})
 assert.equal(result.error,'The session could not be saved. Check the session directory permissions and disk space of the target tool.')
 assert.deepEqual(fs.readdirSync(join(projects,projectKey(work))),[])
 db.close()
 fs.rmSync(home,{recursive:true})
 assert.equal(invoke('createSession',{target:'workbuddy',folder:work,id:source}).error,missing)
})
