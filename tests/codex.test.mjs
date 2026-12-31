import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'
import {zstdCompressSync} from 'node:zlib'
import {archiveId} from '../src/codex-index.mjs'

// A fresh library whose Codex home is the same temp folder, driven the way the server drives the engine.
function library(t){
 const root=fs.mkdtempSync(join(tmpdir(),'shiye-projects-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const sessions=join(root,'sessions')
 fs.mkdirSync(sessions)
 const invoke=(action,args={})=>{
  const r=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],
   {input:JSON.stringify({action,...args}),encoding:'utf8',env:{...process.env,SHIYE_LANG:'en',SHIYE_LIBRARY:root,SHIYE_CODEX:root,SHIYE_ZCODE:join(root,'no-zcode'),SHIYE_ANTIGRAVITY:join(root,'no-gravity'),SHIYE_WORKBUDDY:join(root,'no-workbuddy')}})
  assert.equal(r.status,0,r.stderr)
  const output=JSON.parse(r.stdout)
  assert.equal(output.error,undefined)
  return output.data
 }
 return {root,sessions,invoke}
}
const rollout=(sessions,id,extra,source='vscode')=>{
 const data=[{type:'session_meta',payload:{id,source}},extra].map(x=>JSON.stringify(x)).join('\n')
 fs.writeFileSync(join(sessions,id+'.jsonl.zst'),zstdCompressSync(Buffer.from(data)))
}

test('Codex backfill, nested folders, helper records, skipped files and real errors',t=>{
 const {root,sessions,invoke}=library(t)
 invoke('list')
 const old=new DatabaseSync(join(root,'archive.sqlite'))
 for(const id of ['first','review'])old.prepare("INSERT INTO threads VALUES (?,'codex','old',1,'[{\"text\":\"test\"}]',1,'')").run(archiveId(id))
 old.close()
 const db=new DatabaseSync(join(root,'state_5.sqlite'))
 db.exec(`CREATE TABLE threads(id,thread_source,project_id,cwd);
 CREATE TABLE projects(id,name); CREATE TABLE project_roots(project_id,path);
 INSERT INTO projects VALUES ('p','培训'),('c','会议 & 备忘'),('same','培训');
 INSERT INTO project_roots VALUES ('p','/a'),('c','/a/b'),('same','/a');
 INSERT INTO threads VALUES ('first','user',null,'/a/b/c'),('review','guardian_review',null,'/a'),
 ('explicit','user','p','/other'),('ordinary','user',null,'/abc'),('agent','subagent',null,'/abc')`)
 assert.equal(invoke('list').total,1)
 assert.equal(invoke('list').rows[0].category,'会议 & 备忘')
 for(const id of ['explicit','ordinary','agent'])rollout(sessions,id,{type:'event_msg',payload:{type:'user_message',message:'search text'}})
 rollout(sessions,'guardian',{type:'response_item',payload:{type:'compaction'}},{subagent:{other:'guardian'}})
 rollout(sessions,'empty',{type:'event_msg',payload:{type:'turn_aborted'}})
 const stats=invoke('sync')
 assert.equal(stats.failed,0)
 assert.equal(stats.report.internal,1)
 assert.equal(stats.report.aborted,1)
 assert.equal(invoke('list',{bucket:'plain'}).total,1)
 assert.equal(invoke('list',{bucket:'aux'}).total,2)
 assert.equal(invoke('list',{star:true}).total,2)
 assert.equal(invoke('list',{query:'search'}).total,2)
 const grouped=invoke('list',{bucket:'project'})
 assert.equal(grouped.total,2)
 const project=grouped.projects.find(p=>p.category==='培训').project
 assert.equal(invoke('list',{bucket:'project',project,query:'search'}).total,1)
 assert.equal(invoke('export',{bucket:'project',project,path:root}).n,1)
 db.exec("UPDATE threads SET project_id='c' WHERE id='explicit'")
 db.close()
 fs.writeFileSync(join(sessions,'bad.jsonl'),'{bad')
 const res=invoke('sync')
 assert.equal(res.failed,1)
 assert.equal(res.report.issues[0].name,'bad.jsonl')
 assert.equal(invoke('list',{bucket:'project'}).projects.length,1)
 assert.equal(invoke('list').syncReport.failed,1)
})

test('Windows: verbatim thread folders join their plain project root regardless of case',{skip:process.platform==='win32'?false:'Windows paths only'},t=>{
 const {root,sessions,invoke}=library(t)
 const db=new DatabaseSync(join(root,'state_5.sqlite'))
 db.exec(`CREATE TABLE threads(id,thread_source,project_id,cwd);
 CREATE TABLE projects(id,name); CREATE TABLE project_roots(project_id,path);
 INSERT INTO projects VALUES ('p','hstry'),('u','shared');
 INSERT INTO project_roots VALUES ('p','F:\\GitHub_pro'),('u','\\\\server\\share\\proj');
 INSERT INTO threads VALUES ('same','user',null,'\\\\?\\F:\\GitHub_pro'),('nested','user',null,'\\\\?\\F:\\GitHub_pro\\hstry'),
 ('cased','user',null,'\\\\?\\f:\\github_pro\\HSTRY'),('unc','user',null,'\\\\?\\UNC\\server\\share\\proj'),
 ('sibling','user',null,'\\\\?\\F:\\GitHub_projects')`)
 db.close()
 for(const id of ['same','nested','cased','unc','sibling'])rollout(sessions,id,{type:'event_msg',payload:{type:'user_message',message:'verbatim path'}})
 const stats=invoke('sync')
 assert.equal(stats.failed,0)
 const grouped=invoke('list',{bucket:'project'})
 assert.equal(grouped.total,4)
 assert.deepEqual(grouped.projects.map(p=>p.category+':'+p.n).sort(),['hstry:3','shared:1'])
 assert.equal(invoke('list',{bucket:'project',project:grouped.projects.find(p=>p.category==='hstry').project}).total,3)
 assert.equal(invoke('list',{bucket:'plain'}).total,1)
 assert.equal(invoke('list',{query:'verbatim'}).total,5)
})
