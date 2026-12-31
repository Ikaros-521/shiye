import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'

test('portable migration preserves all four tables, previews safely and rolls back on failure',t=>{
 const root=fs.mkdtempSync(join(tmpdir(),'shiye-backup-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const path=join(root,'跨平台.shiye')
 const old=join(root,'old'),target=join(root,'new')
 const invoke=(home,action,args={})=>{
  const r=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],
    {input:JSON.stringify({action,...args}),encoding:'utf8',env:{...process.env,SHIYE_LANG:'en',SHIYE_LIBRARY:home,SHIYE_CODEX:join(root,'missing')}})
  assert.equal(r.status,0,r.stderr)
  return JSON.parse(r.stdout)
 }
 const snapshot=home=>{
  const db=new DatabaseSync(join(home,'archive.sqlite'),{readOnly:true})
  try{return ['threads','codex_groups','prefs','files'].map(table=>db.prepare('SELECT * FROM '+table+' ORDER BY 1').all())}
  finally{db.close()}
 }
 invoke(old,'list')
 const writer=new DatabaseSync(join(old,'archive.sqlite'))
 for(let i=1;i<=4;i++){
  const id=String(i).repeat(32)
  writer.prepare('INSERT INTO threads VALUES (?,?,?,?,?,?,?)').run(id,['','codex','codex','chatgpt','gemini'][i],'例子',1234,JSON.stringify([{text:'测试'.repeat(30000),role:'user',at:null}]),i===1?1:0,'')
  if(i<=2)writer.prepare('INSERT INTO codex_groups VALUES (?,?,?,?)').run(id,i===1?'project':'aux',i===1?'a'.repeat(32):'',i===1?'测试项目':'后台')
 }
 writer.exec("INSERT INTO prefs VALUES ('auto','1'); INSERT INTO files VALUES ('example.jsonl','1234')")
 const {data}=invoke(old,'backup',{path,source:'chatgpt',query:'ignored'})
 writer.close()
 assert.equal(data.stored,4)
 assert.equal(data.stars,1)
 assert.equal(data.aux,1)
 assert.equal(data.projects,1)
 assert.equal(data.auto,true)
 const {digest}=data
 const preview=invoke(target,'inspect',{path})
 assert.deepEqual(preview.data,data)
 assert.equal(invoke(target,'list').data.total,0)
 assert.equal(invoke(target,'restore',{path,digest}).data.previous,'')
 assert.deepEqual(snapshot(target),snapshot(old))
 invoke(target,'star',{id:'1'.repeat(32)})
 const before=snapshot(target)
 const bad=join(root,'damaged.shiye')
 fs.writeFileSync(bad,fs.readFileSync(path).subarray(0,-6))
 assert.match(invoke(target,'inspect',{path:bad}).error,/incomplete or malformed/)
 assert.match(invoke(target,'restore',{path:bad,digest}).error,/incomplete or malformed/)
 assert.match(invoke(target,'restore',{path,digest:'0'.repeat(64)}).error,/has changed/)
 assert.deepEqual(snapshot(target),before)
 const {previous}=invoke(target,'restore',{path,digest}).data
 assert(fs.existsSync(previous))
 assert.deepEqual(snapshot(target),snapshot(old))
 const recovery=invoke(target,'inspect',{path:previous}).data
 invoke(target,'restore',{path:previous,digest:recovery.digest})
 assert.deepEqual(snapshot(target),before)
})
