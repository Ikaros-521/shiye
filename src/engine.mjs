import {brain,transcript,exportTranscripts} from './antigravity.mjs'
import {geminiInput,writeGeminiExport} from './gemini-transfer.mjs'
import {win,jsonEntries} from './windows.mjs'
import {createSession,projectPath} from './native-session.mjs'
import {backup,inspect,restore} from './backup.mjs'
import {ensureDesktopProject,loadIndex,codexHome,archiveId,canonical,fold} from './codex-index.mjs'
import {loadZCode,zcodeKey} from './zcode-index.mjs'
import {loadWorkBuddy} from './workbuddy-index.mjs'
import {openArchive,relocate} from './storage.mjs'
import {t,notice,Notice,formatDate,categoryLabel,imageText} from './ui/i18n.mjs'
import {DatabaseSync} from 'node:sqlite'
import {homedir} from 'node:os'
import {join,basename,parse,win32} from 'node:path'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {parseConversation} from './vendor/adapters/chatgpt/adapter.ts'
import {parseGeminiExport} from './vendor/adapters/gemini/adapter.ts'
import {parseRolloutFile} from './vendor/adapters/codex/adapter.ts'
import {parseSessionFile} from './vendor/adapters/workbuddy/adapter.ts'
import {isSystemContext} from './vendor/adapters/types/first-message.ts'

process.umask(0o077)
const profiles={codex:'Codex',zcode:'ZCode',workbuddy:'WorkBuddy',antigravity:'Antigravity',gemini:'Gemini',chatgpt:'ChatGPT'}
// Tools whose conversations Shiye reads from this computer; each stamps its own last sync time.
const local=['codex','zcode','workbuddy','antigravity']
const db=openArchive()
db.exec(`PRAGMA busy_timeout=10000; PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS threads(id TEXT PRIMARY KEY,source TEXT,title TEXT,stamp INTEGER,notes TEXT,star INTEGER DEFAULT 0,model TEXT);
CREATE INDEX IF NOT EXISTS byTime ON threads(stamp DESC);
CREATE TABLE IF NOT EXISTS files(path TEXT PRIMARY KEY,stamp TEXT);
CREATE TABLE IF NOT EXISTS prefs(k TEXT PRIMARY KEY,v TEXT);
CREATE TABLE IF NOT EXISTS codex_groups(id TEXT PRIMARY KEY,bucket TEXT,project TEXT,category TEXT);
CREATE TEMP VIEW entries AS SELECT t.*,coalesce(g.bucket,'plain') AS bucket,coalesce(g.project,'') AS project,
 coalesce(g.category,CASE WHEN t.source IN ('codex','zcode','workbuddy','antigravity') THEN '普通会话' ELSE '' END) AS category
 FROM threads t LEFT JOIN codex_groups g ON t.id=g.id;`)
const run=(sql,...a)=>db.prepare(sql).run(...a)
const all=(sql,...a)=>db.prepare(sql).all(...a)
const get=(sql,...a)=>db.prepare(sql).get(...a)
const pref=k=>get('SELECT v FROM prefs WHERE k=?',k)?.v
const set=(k,v)=>run('INSERT OR REPLACE INTO prefs VALUES (?,?)',k,String(v))
// The most recent sync of any local tool drives the auto-sync timer.
const lastSync=()=>Math.max(...local.map(k=>Number(pref(k)||0)))
const digest=x=>createHash('sha256').update(x).digest('hex').slice(0,32)
const label=x=>String(x||'').replace(/\s+/g,' ').trim().slice(0,120)
function clean(m){
 if(!['user','assistant'].includes(m.role)||m.parts?.some(p=>p.type==='thinking')||m.metadata?.source==='response_item.agent_message')return
 let text=String(m.content||'').replace(/data:image\/[^;\s]+;base64,[a-zA-Z0-9+/=]+/g,'[图片]').trim()
 if(!text||isSystemContext(text)||/^<(environment_context|permissions instructions|skills_instructions|user_instructions|system-reminder|turn_aborted|subagent_notification|collaboration_mode|command_sessions|developer_instructions|app-context|model_instructions)\b/i.test(text))return
 return {role:m.role,text,at:m.createdAt||null}
}
function save(c,source,stats){
 if(!c) return false
 const notes=c.messages.map(clean).filter(Boolean)
 if(!notes.length)return false
 let ext=c.externalId
 if(!ext||c.metadata?.source==='my-activity')ext=JSON.stringify([c.createdAt,notes[0].text])
 let id=digest(source+':'+ext)
 if(source==='antigravity'&&c.archiveId&&get("SELECT 1 FROM threads WHERE id=? AND source='antigravity'",c.archiveId))id=c.archiveId
 const title=label((source!=='codex'&&c.title)||notes.find(m=>m.role==='user')?.text||c.title||notes[0].text)
 const stamp=Number(c.updatedAt||c.createdAt||notes.at(-1).at)||0
 const old=get('SELECT stamp,notes FROM threads WHERE id=?',id)
 const json=JSON.stringify(notes)
 if(source==='antigravity'){
  // A manually selected log has no parent session folder. Match it to a synced copy.
  if(!old&&stamp){
   const match=get("SELECT id FROM threads WHERE source='antigravity' AND stamp=? AND notes=?",stamp,json)
   if(match){stats.same++;return match.id}
  }
 }
 if(old && (old.stamp>stamp || old.notes===json)){stats.same++;return id}
 run(`INSERT INTO threads(id,source,title,stamp,notes,model) VALUES(?,?,?,?,?,?)
 ON CONFLICT(id) DO UPDATE SET title=excluded.title,stamp=excluded.stamp,notes=excluded.notes,model=excluded.model`,id,source,title,stamp,json,label(c.model))
 stats[old?'updated':'added']++
 return id
}
function importTranscript(data,stats,sessionId){
 const c=transcript(data,sessionId)
 if(!c)return false
 const id=save(c,'antigravity',stats)
 if(!id)return false
 if(c.root||!get('SELECT 1 FROM codex_groups WHERE id=?',id))assignGroup(id,workspaceGroup({root:c.root}))
 return true
}
function syncAntigravity(stats){
 if(!fs.existsSync(brain))return false
 for(const dir of fs.readdirSync(brain,{withFileTypes:true})){
  if(!dir.isDirectory())continue
  const logs=join(brain,dir.name,'.system_generated','logs')
  const file=['transcript_full.jsonl','transcript.jsonl'].map(name=>join(logs,name)).find(p=>fs.existsSync(p))
  if(!file)continue
  try{
   const stamp=fileStamp(file)
   if(get('SELECT stamp FROM files WHERE path=?',file)?.stamp===stamp){stats.same++;continue}
   if(!importTranscript(fs.readFileSync(file),stats,dir.name)){stats.report.empty++;continue}
   run('INSERT OR REPLACE INTO files VALUES(?,?)',file,stamp)
  }catch{issue(stats,dir.name,'issue.read')}
 }
 return true
}
function parseFile(data,src,stats){
 if(src==='antigravity'){
  if(!importTranscript(data,stats))throw notice('error.noMessages')
  return
 }
 const x=JSON.parse(data.toString('utf8').replace(/^\uFEFF/,''))
 const records=src==='chatgpt'?(Array.isArray(x)?x:[x]).filter(e=>e?.mapping).map(e=>parseConversation({...e,id:e.id||e.conversation_id})):parseGeminiExport(geminiInput(x))
 if(!records.length){
  // A full Takeout ZIP may also contain activity files for unrelated Google products.
  if(src==='gemini'&&Array.isArray(x)&&x.every(e=>typeof e?.header==='string'&&!e.header.includes('Gemini')))return
  throw notice('error.parse')
 }
 let usable=0
 for(const c of records)if(save(c,src,stats))usable++
 if(!usable)throw notice('error.noMessages')
 if(usable<records.length)stats.failed+=records.length-usable
}
function importFile(file,source,stats){
 if(!/\.zip$/i.test(file)){parseFile(fs.readFileSync(file),source,stats);return}
 if(win){
  const entries=jsonEntries(file,source)
  if(!entries.length)throw notice('error.noJson')
  for(const entry of entries)try{parseFile(fs.readFileSync(entry),source,stats)}catch{stats.failed++}
  return
 }
 // macOS unzip mangles UTF-8 Takeout paths. BSD tar streams ZIP entries without unpacking them.
 const mac=process.platform==='darwin'
 const unzip=(args,maxBuffer)=>execFileSync(mac?'/usr/bin/tar':'/usr/bin/unzip',args,{maxBuffer,timeout:90000,stdio:['ignore','pipe','pipe']})
 const matches=source==='antigravity'?/(?:^|\/)transcript(?:_full)?\.jsonl$/i:source==='chatgpt'?/(?:^|\/)conversations(?:[-_]\d+)?\.json$/i:/(?:^|\/)(?:My ?Activity|我的活动(?:记录)?|gemini-conversations)\.json$/i
 const names=unzip([mac?'-tf':'-Z1',file],16e6).toString().split(/\r?\n/).filter(name=>matches.test(name))
 if(!names.length) throw notice('error.noJson')
 for(const name of names){
  try{parseFile(unzip([...(mac?['-xOf',file,'--']:['-p',file]),name.replace(/([*?\[\]\\])/g,'\\$1')],512*1024*1024),source,stats)}
  catch{stats.failed++}
 }
}
function assignGroup(id,{bucket,project,label}){
 run('INSERT OR REPLACE INTO codex_groups VALUES(?,?,?,?)',id,bucket,project,label)
}
function workspaceGroup({root,name}){
 const path=canonical(root)
 if(!path||fold(path)===fold(canonical(homedir()))||path===parse(path).root||/^[a-z]:$/i.test(path))
  return {bucket:'plain',project:'',label:'普通会话'}
 return {bucket:'project',project:digest(fold(path)),label:label(name)||win32.basename(path)||basename(path)}
}
function refreshGroup(id,workspace){
 const old=get('SELECT * FROM codex_groups WHERE id=?',id)
 if(old&&!workspace)return true
 if(!old&&!get('SELECT 1 FROM threads WHERE id=?',id))return false
 const group=workspaceGroup(workspace||{})
 if(!old||old.project!==group.project||old.category!==group.label)assignGroup(id,group)
 return true
}
function reclassify(index){
 const imported=new Set(all("SELECT id FROM threads WHERE source='codex'").map(t=>t.id))
 for(const t of index.threads.values()){
  const id=archiveId(t.id)
  if(!imported.has(id))continue
  if(!index.warning)assignGroup(id,index.classify(t))
  if(t.name||t.title)run('UPDATE threads SET title=? WHERE id=? AND title<>?',label(t.name||t.title),id,label(t.name||t.title))
 }
}
// Backfill older archives on first open without resyncing message content.
if(!pref('grouped')&&get("SELECT 1 FROM threads WHERE source='codex' LIMIT 1")){
 const index=loadIndex()
 if(!index.warning&&index.threads.size){
  db.exec('BEGIN IMMEDIATE')
  try{reclassify(index);set('grouped',1);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 }
}
function fileStamp(path){
 const stat=fs.statSync(path)
 return stat.mtimeMs+'-'+stat.size
}
// Reasons are keys; `list` renders them in the language of whoever reads the report.
function issue(stats,name,reason){
 stats.failed++
 if(stats.report.issues.length<25)stats.report.issues.push({name,reason})
}
async function syncCodex(stats){
 const index=loadIndex()
 const {threads}=index
 reclassify(index)
 const report=stats.report
 report.warning=index.warning
 let count=0
 for(const sub of ['sessions','archived_sessions']){
  const path=join(codexHome,sub)
  if(!fs.existsSync(path))continue
  for(const f of fs.readdirSync(path,{recursive:true,withFileTypes:true})){
   if(!f.isFile()||!f.name.match(/\.jsonl(\.zst)?$/))continue
   const full=join(f.parentPath,f.name)
   if(full.endsWith('.zst')&&fs.existsSync(full.slice(0,-4)))continue
   count++
   const info={}
   let stamp,c
   try{
    stamp=fileStamp(full)
    if(get('SELECT stamp FROM files WHERE path=?',full)?.stamp===stamp){stats.same++;continue}
    c=await parseRolloutFile(full,threads,undefined,info)
   }catch(e){
    issue(stats,f.name,['EACCES','EPERM'].includes(e.code)?'issue.permission':e.code==='ENOENT'?'issue.moved':full.endsWith('.zst')?'issue.compressed':'issue.read')
    continue
   }
   if(info.malformed||!info.recognized){issue(stats,f.name,'issue.incomplete');continue}
   const group=index.classify(info.meta)
   if(group.bucket==='aux'&&group.label==='内部审核'){report.internal++;continue}
   if(!save(c,'codex',stats)){
    if(info.aborted)report.aborted++
    else report.empty++
    continue
   }
   const id=archiveId(c.externalId),t=threads.get(c.externalId)
   if(!index.warning||!get('SELECT 1 FROM codex_groups WHERE id=?',id))assignGroup(id,group)
   if(t?.name||t?.title)run('UPDATE threads SET title=? WHERE id=?',label(t.name||t.title),id)
   run('INSERT OR REPLACE INTO files VALUES(?,?)',full,stamp)
  }
 }
 if(!count)return false
 if(!index.warning&&threads.size)set('grouped',1)
 return true
}
// ZCode's session row changes whenever a turn is added, so its update time is the change stamp.
function syncZCode(stats){
 const store=loadZCode()
 if(!store)return false
 try{
  for(const s of store.sessions){
   const stamp=String(s.updated),path=zcodeKey(s.id)
   const id=digest('zcode:'+s.id),workspace=store.project(s)
   if(get('SELECT stamp FROM files WHERE path=?',path)?.stamp===stamp){
    refreshGroup(id,workspace)
    stats.same++;continue
   }
   let messages
   try{messages=store.read(s.id).messages}catch{issue(stats,s.id,'issue.read');continue}
   const model=messages.findLast(m=>m.role==='assistant'&&m.model)?.model
   if(!save({externalId:s.id,title:s.title,createdAt:s.created,updatedAt:s.updated,model,messages},'zcode',stats))continue
   assignGroup(id,workspaceGroup(workspace))
   run('INSERT OR REPLACE INTO files VALUES(?,?)',path,stamp)
  }
 }finally{store.close()}
 return true
}
// Thinking and tool calls stay in WorkBuddy; the archive keeps the question and answer text.
async function syncWorkBuddy(stats){
 const store=loadWorkBuddy()
 if(!store)return false
 try{
  for(const [id,file] of store.files){
   const row=store.rows.get(id)
   // Deleted sessions and scheduled runs are not conversations the user had.
   if(row?.deleted_at||row?.is_background_automation)continue
   let stamp
   try{stamp=fileStamp(file)}catch{issue(stats,id,'issue.moved');continue}
   const thread=digest('workbuddy:'+id)
   const workspace=row?.is_playground?{}:row?.cwd?{root:row.cwd}:null
   if(get('SELECT stamp FROM files WHERE path=?',file)?.stamp===stamp){
    if(refreshGroup(thread,workspace)||workspace){stats.same++;continue}
    // Older unindexed transcripts need one read to recover their working directory.
   }
   let c
   try{c=await parseSessionFile(file)}catch{issue(stats,id,'issue.read');continue}
   if(!c)continue
   c={...c,title:row?.custom_title||row?.title||c.title,updatedAt:Math.max(c.updatedAt||0,row?.updated_at||0),model:c.model||row?.model||undefined,
    messages:c.messages.map(m=>m.parts?.some(p=>p.type==='thinking')?{...m,parts:m.parts.filter(p=>p.type!=='thinking')}:m)}
   if(!save(c,'workbuddy',stats))continue
   assignGroup(thread,workspaceGroup(workspace||{root:c.workspace}))
   run('INSERT OR REPLACE INTO files VALUES(?,?)',file,stamp)
  }
 }finally{store.close()}
 return true
}
function existing(stats){
 const file=join(homedir(),'.local','share','hstry','hstry.db')
 if(!fs.existsSync(file))throw notice('error.noHstry')
 const old=new DatabaseSync(file,{readOnly:true})
 try{
  for(const c of old.prepare("SELECT * FROM conversations WHERE source_id IN ('codex','workbuddy','chatgpt','gemini')").iterate()){
   const messages=old.prepare("SELECT role,content,parts_json,created_at FROM messages WHERE conversation_id=? ORDER BY idx").all(c.id).map(m=>({...m,parts:JSON.parse(m.parts_json||'[]'),createdAt:m.created_at}))
   if(!save({externalId:c.external_id,title:c.title,createdAt:c.created_at,updatedAt:c.updated_at,messages,model:c.model},c.source_id,stats))stats.failed++
  }
 }finally{old.close()}
}
function subset({source,star,query='',bucket='',project=''}){
 const where=[],args=[]
 if(source){where.push('source=?');args.push(source)}
 if(star)where.push('star=1')
 if(bucket){where.push("source IN ('codex','zcode','workbuddy','antigravity') AND bucket=?");args.push(bucket)}
 else if(!star)where.push("bucket<>'aux'")
 if(project){where.push('project=?');args.push(project)}
 if(query){where.push('(instr(lower(title),lower(?)) OR EXISTS (SELECT 1 FROM json_each(entries.notes) msg WHERE instr(lower(json_extract(msg.value,\'$.text\')),lower(?))))');args.push(query,query)}
 return {where:where.length?' WHERE '+where.join(' AND '):'',args}
}
function markdown(c){
 const kind=categoryLabel(c.category)
 let content='# '+c.title+'\n\n'+profiles[c.source]+(kind?' · '+kind:'')+' · '+date(c.stamp)+'\n'
 for(const m of JSON.parse(c.notes))content+='\n## '+(m.role==='user'?t('me'):profiles[c.source])+(m.at?' · '+date(m.at):'')+'\n\n'+imageText(m.text)+'\n'
 return content
}
const date=n=>formatDate(n,true)
function readThread(id){
 const row=get('SELECT * FROM entries WHERE id=?',id)
 if(!row)throw notice('error.removed')
 return {...row,category:categoryLabel(row.category),notes:JSON.parse(row.notes).map(m=>({...m,text:imageText(m.text)}))}
}
function saveSession(target,folder,thread){
  const result=createSession(target,folder,thread)
  if(local.includes(target)){
   // Skip the unmodified copy on the next sync. Once continued it is a new conversation.
   try{run('INSERT OR IGNORE INTO files VALUES(?,?)',target==='zcode'?zcodeKey(result.id):result.file,target==='zcode'?String(result.stamp):fileStamp(result.file))}
   catch{result.warning=t('error.duplicate')}
  }
  return result
 }

async function main(a){
 switch(a.action){
 case 'backup':return backup(db,a.path)
 case 'inspect':return inspect(a.path)
 case 'restore':return restore(db,a.path,a.digest)
 case 'move':return relocate(db,a.choice)
 case 'status':return {auto:pref('auto')==='1',last:lastSync()}
 case 'list':{
  const {where,args}=subset(a)
  const total=get('SELECT count(*) AS n FROM entries'+where,...args).n
  const counts=get("SELECT count(*) AS stored,count(*) FILTER (WHERE bucket<>'aux') AS allCount,coalesce(sum(star),0) AS stars FROM entries")
  for(const row of all("SELECT source,count(*) AS n FROM entries WHERE bucket<>'aux' GROUP BY source"))counts[row.source]=row.n
  for(const row of all("SELECT bucket,count(*) AS n FROM entries WHERE source IN ('codex','zcode','workbuddy','antigravity') GROUP BY bucket"))counts[row.bucket]=row.n
  const projects=all("SELECT project,category,count(*) AS n FROM entries WHERE bucket='project' GROUP BY project ORDER BY max(stamp) DESC")
  const stored=JSON.parse(pref('syncReport')||'null'),report=stored?.report
  const syncReport=stored?{...stored,report:{...report,warning:report.warning?t(report.warning):'',issues:report.issues.map(i=>({...i,reason:t(i.reason)}))}}:null
  const rows=all('SELECT id,title,stamp,source,star,notes,category,bucket,project FROM entries'+where+' ORDER BY stamp '+(a.order?'ASC':'DESC')+',id LIMIT 60 OFFSET ?',...args,a.offset||0)
  return {total,counts,projects:projects.map(p=>({...p,category:categoryLabel(p.category)})),syncReport,rows:rows.map(({notes,...r})=>{
   const items=JSON.parse(notes),q=a.query?.toLowerCase()
   const text=items.find(m=>q&&m.text.toLowerCase().includes(q))?.text||items.at(-1).text
   const i=q?Math.max(0,text.toLowerCase().indexOf(q)-28):0
   return {...r,category:categoryLabel(r.category),preview:(i?'…':'')+text.slice(i,i+Math.max(145,28+(q?.length||0))),n:items.length}
  }),auto:pref('auto')==='1',last:Object.fromEntries(['codex','zcode','workbuddy','antigravity','chatgpt','gemini'].map(k=>[k,Number(pref(k)||0)])),synced:lastSync()}
 }
 case 'candidates':{
  const {where,args}=subset(a)
  return all('SELECT id,title,source,project,category,stamp FROM entries'+where+' ORDER BY stamp DESC,id',...args)
   .map(row=>({...row,category:categoryLabel(row.category)}))
 }
 case 'createSessions':{
  db.exec('CREATE TABLE IF NOT EXISTS session_copies(signature TEXT PRIMARY KEY)')
  if(!all('PRAGMA table_info(session_copies)').some(c=>c.name==='session_id'))db.exec('ALTER TABLE session_copies ADD COLUMN session_id TEXT')
  const results=[],byFolder=new Map()
  for(const {id,folder} of a.items){
   try{
    const thread=readThread(id)
    const signature=digest(JSON.stringify([a.target,folder,id,thread.notes]))
    if(thread.source===a.target){
     results.push({id,skipped:true})
     continue
    }
    const previous=get('SELECT session_id FROM session_copies WHERE signature=?',signature)
    const item={id}
    if(previous){
     item.skipped=true
     item.sessionId=previous.session_id
    }else{
     const result=saveSession(a.target,folder,thread)
     item.sessionId=result.id
     item.command=result.command
     item.warning=result.warning
     try{run('INSERT INTO session_copies(signature,session_id) VALUES(?,?)',signature,result.id)}
     catch{item.warning=t('error.duplicate')}
    }
    results.push(item)
    if(a.target==='codex'){
     if(!byFolder.has(folder))byFolder.set(folder,[])
     byFolder.get(folder).push(item)
    }
   }catch(e){results.push({id,error:e instanceof Notice?e.message:t('error.generic')})}
  }
  for(const [folder,items] of byFolder){
   const ids=items.map(item=>item.sessionId).filter(Boolean)
   try{
    if(projectPath(folder)===folder&&ensureDesktopProject(folder,ids))continue
   }catch{}
   for(const item of items)item.warning??=t('session.projectFailed')
  }
  return results
 }
 case 'createSession':return saveSession(a.target,a.folder,readThread(a.id))
 case 'read':return readThread(a.id)
 case 'star':run('UPDATE threads SET star=1-star WHERE id=?',a.id);return true
 case 'auto':set('auto',a.value?'1':'0');return true
 case 'export':{
  const {where,args}=subset(a)
  const rows=a.id?[get('SELECT * FROM entries WHERE id=?',a.id)]:db.prepare('SELECT * FROM entries'+where).iterate(...args)
  if(a.format==='antigravity')return exportTranscripts(rows,a.path,markdown)
  if(a.format==='gemini')return writeGeminiExport(rows,a.path)
  let n=0
  const path=a.id?a.path:fs.mkdtempSync(join(a.path,t('file.exportDir')))
  for(const row of rows){
   const out=a.id?path:join(path,profiles[row.source]+'-'+row.title.replace(/[\x00-\x1f/:*?"<>|\\]/g,'_').slice(0,46)+'-'+row.id.slice(0,10)+'.md')
   fs.writeFileSync(out,markdown(row),{flag:a.id?'w':'wx'})
   n++
  }
  return {n,path}
 }
 case 'sync': case 'import':case 'existing':{
  const stats={added:0,updated:0,same:0,failed:0}
  db.exec('BEGIN IMMEDIATE')
  try{
   if(a.action==='sync'){
    stats.report={internal:0,aborted:0,empty:0,issues:[],warning:''}
    const found={}
    // Each tool is read on its own, so one unreadable store does not hide the others.
    for(const [tool,sync] of [['codex',syncCodex],['zcode',syncZCode],['workbuddy',syncWorkBuddy],['antigravity',syncAntigravity]]){
     try{found[tool]=await sync(stats)}
     catch{found[tool]=true;issue(stats,profiles[tool],'issue.read')}
    }
    if(!Object.values(found).some(Boolean))throw notice('error.noLocal')
    const now=Date.now()
    for(const tool of local)if(found[tool])set(tool,now)
    set('syncReport',JSON.stringify(stats))
   }else if(a.action==='existing')existing(stats)
   else for(const file of a.files){try{importFile(file,a.source,stats)}catch{stats.failed++}}
   if(a.action!=='sync'&&!stats.added&&!stats.updated&&!stats.same)throw notice(a.source==='antigravity'?'error.noGravity':a.source==='gemini'?'error.noGemini':'error.noChats')
   if(a.action==='import')set(a.source,Date.now())
   db.exec('COMMIT')
   return stats
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 default: throw notice('error.unavailable')
 }
}
try{const data=await main(JSON.parse(fs.readFileSync(0,'utf8')));process.stdout.write(JSON.stringify({data}))}
catch(e){process.stdout.write(JSON.stringify({error:e instanceof Notice?e.message:t('error.generic')}))}
finally{db.close()}
