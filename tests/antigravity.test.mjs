import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync,execFileSync} from 'node:child_process'

test('Antigravity local logs, workspace grouping, portable export and file import',t=>{
 const root=fs.mkdtempSync(join(tmpdir(),'shiye-ag-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const logs=join(root,'brain','session1','.system_generated','logs')
 fs.mkdirSync(logs,{recursive:true})
 const env={...process.env,SHIYE_LIBRARY:root,SHIYE_ANTIGRAVITY:root,SHIYE_CODEX:join(root,'missing'),SHIYE_ZCODE:join(root,'missing'),SHIYE_WORKBUDDY:join(root,'missing')}
 const invoke=(action,args={})=>{
  const r=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],{input:JSON.stringify({action,...args}),encoding:'utf8',env})
  assert.equal(r.status,0,r.stderr)
  const result=JSON.parse(r.stdout)
  assert.ok(result.data,result.error)
  return result.data
 }
 const log=join(logs,'transcript.jsonl')
 const lines=[
  {type:'USER_INPUT',content:'<USER_REQUEST>hello</USER_REQUEST><ADDITIONAL_METADATA>Workspace Root: /tmp/demo</ADDITIONAL_METADATA>'},
  {type:'SYSTEM_MESSAGE',content:'hidden'},
  {type:'PLANNER_RESPONSE',content:'答复\nline two',model:'model'},
  {type:'RUN_COMMAND',content:'hidden'}
 ].map((s,i)=>JSON.stringify({...s,step_index:i,status:'DONE',created_at:new Date(1765000000000+i*1000).toISOString()})).join('\n')
 fs.writeFileSync(log,lines)
 assert.equal(invoke('sync').added,1)
 assert.equal(invoke('sync').same,1)
 const list=invoke('list',{source:'antigravity',bucket:'project'})
 assert.equal(list.total,1)
 assert.equal(list.rows[0].category,'demo')
 const {id}=list.rows[0]
 const original=invoke('read',{id})
 assert.deepEqual(original.notes.map(m=>m.text),['hello','答复\nline two'])
 assert.equal(invoke('import',{source:'antigravity',files:[log]}).same,1)
 assert.equal(invoke('export',{source:'antigravity',format:'antigravity',path:root}).n,1)
 const {path}=invoke('export',{id,format:'antigravity',path:root})
 assert.doesNotMatch(fs.readFileSync(join(path,id,'context.md'),'utf8'),/hidden|ADDITIONAL_METADATA/)
 const portable=join(path,id,'transcript.jsonl')
 assert.equal(invoke('import',{source:'antigravity',files:[portable]}).same,1)
 env.SHIYE_LIBRARY=join(root,'other')
 fs.mkdirSync(env.SHIYE_LIBRARY)
 const files=[join(path,id,'transcript.jsonl')]
 assert.equal(invoke('import',{source:'antigravity',files}).added,1)
 assert.equal(invoke('import',{source:'antigravity',files}).same,1)
 const copy=invoke('list',{source:'antigravity'}).rows[0]
 assert.deepEqual(invoke('read',{id:copy.id}).notes,original.notes)
 if(process.platform!=='win32'){
  const zip=join(root,'export.zip')
  execFileSync('/usr/bin/zip',['-qr',zip,'.'],{cwd:path})
  assert.equal(invoke('import',{source:'antigravity',files:[zip]}).same,1)
 }
})
