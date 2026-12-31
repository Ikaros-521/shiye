import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'

const root=fs.mkdtempSync(join(tmpdir(),'shiye-move-'))
const home=process.env.SHIYE_LIBRARY=join(root,'home')
process.env.SHIYE_LANG='en'
const {candidate,location}=await import('../src/storage.mjs')
function run(action,args={}){
 const result=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],
  {input:JSON.stringify({action,...args}),encoding:'utf8'})
 if(result.status!==0)throw Error(result.stderr)
 return JSON.parse(result.stdout)
}

test('change folder without losing unsaved WAL pages or overwriting files',t=>{
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 assert.equal(run('list').data.total,0)
 const original=location().file
 assert.throws(()=>candidate(home),/already in use/)
 const target=join(root,"测试 '存储' & folder")
 fs.mkdirSync(target)
 const choice=candidate(target)
 fs.writeFileSync(choice.file,'protected')
 assert.match(run('move',{choice}).error,/already exists/)
 assert.equal(fs.readFileSync(choice.file,'utf8'),'protected')
 fs.unlinkSync(choice.file)
 const writer=new DatabaseSync(original)
 try{
  writer.exec("INSERT INTO threads VALUES ('1','codex','example',0,'[{\"text\":\"测试\"}]',1,''); INSERT INTO files VALUES('sample','1')")
  assert.equal(run('auto',{value:true}).data,true)
  assert.equal(run('move',{choice}).data.n,1)
 }finally{writer.close()}
 assert.equal(location().file,choice.file)
 assert.equal(run('list',{query:'测试'}).data.counts.stars,1)
 assert.equal(run('status').data.auto,true)
 assert.equal(run('star',{id:'1'}).data,true)
 assert.equal(run('list').data.counts.stars,0)
 const old=new DatabaseSync(original,{readOnly:true})
 assert.equal(old.prepare('SELECT star FROM threads').get().star,1)
 old.close()
 fs.renameSync(target,target+'-offline')
 assert.throws(()=>run('list'),/cannot be opened/)
 assert(!fs.existsSync(target))
 fs.renameSync(target+'-offline',target)
 assert.equal(run('list').data.total,1)
})
