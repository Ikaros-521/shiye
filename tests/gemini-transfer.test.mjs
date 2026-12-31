import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {parseConversation} from '../src/vendor/adapters/chatgpt/adapter.ts'
import {zipFolder} from '../src/windows.mjs'

function fixture(t){
 const root=fs.mkdtempSync(join(tmpdir(),'shiye-gemini-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const env={...process.env,SHIYE_LANG:'en',SHIYE_LIBRARY:root,SHIYE_CODEX:join(root,'codex')}
 function invoke(action,args={}){
  const result=spawnSync(process.execPath,['--no-warnings',fileURLToPath(new URL('../src/engine.mjs',import.meta.url))],
   {env,encoding:'utf8',input:JSON.stringify({action,...args})})
  assert.equal(result.status,0,result.stderr)
  const output=JSON.parse(result.stdout)
  if(output.error)throw Error(output.error)
  return output.data
 }
 return {root,invoke}
}

test('Gemini App Takeout ZIP imports only Gemini activities, preserving text and skipping duplicates',async t=>{
 const {root,invoke}=fixture(t)
 const path=join(root,'Takeout'),folder=join(path,'My Activity','Gemini Apps')
 fs.mkdirSync(folder,{recursive:true})
 const zip=join(root,'takeout.zip')
 fs.writeFileSync(join(path,'MyActivity.json'),JSON.stringify([{header:'Google Search',title:'ignored'}]))
 fs.writeFileSync(join(folder,'我的活动记录.json'),JSON.stringify([
  {header:'Search',title:'Ignored',time:'2026-01-01T00:00:00Z'},
  {header:'Gemini Apps',time:'2026-01-02T00:00:00Z',title:'Prompted 你好\n世界',safeHtmlItem:[{html:'<p>你好 &amp; 欢迎</p>'}]},
  {header:'Gemini',time:'2026-01-01T00:00:00Z',title:'Prompted fallback',subtitles:[{value:'指定提示'}],safeHtmlItem:[{html:'<p>回答</p>'}]}
 ]))
 if(process.platform==='win32')await zipFolder(path,zip)
 else execFileSync('zip',['-q',zip,'-r','.'],{cwd:path})
 const args={source:'gemini',files:[zip]}
 assert.deepEqual(invoke('import',args),{added:2,same:0,updated:0,failed:0})
 assert.deepEqual(invoke('import',args),{added:0,same:2,updated:0,failed:0})
 const chats=invoke('list').rows.map(({id})=>invoke('read',{id}).notes.map(({role,text})=>[role,text]))
 assert.deepEqual(chats,[[['user','你好\n世界'],['assistant','你好 & 欢迎']],[['user','指定提示'],['assistant','回答']]])
})

test('Gemini compatible export round-trips ordered text, respects filters and excludes private archive fields',t=>{
 const {root,invoke}=fixture(t)
 const file=join(root,'gemini-conversations.json')
 const messages=[{role:'user',content:'甲\n乙'},{role:'assistant',content:'好'},{role:'user',content:'继续'},{role:'assistant',content:'答案'}]
 const records=['订单','其他'].map((title,i)=>({id:'upstream-id-'+i,title,create_time:1750000000,update_time:1750000100,messages}))
 fs.writeFileSync(file,JSON.stringify({conversations:records}))
 invoke('import',{files:[file],source:'gemini'})
 const id=invoke('list',{query:'订单'}).rows[0].id
 const read=args=>{
  const {path}=invoke('export',{path:root,format:'gemini',...args})
  assert.deepEqual(fs.readdirSync(path),['conversations.json'])
  const data=fs.readFileSync(join(path,'conversations.json'),'utf8')
  assert.equal(data.includes('upstream-id-'),false)
  assert.equal(data.includes(root),false)
  return JSON.parse(data)
 }
 const single=read({id})
 assert.deepEqual(single,read({query:'订单'}))
 assert.deepEqual(read({}).map(c=>c.title).sort(),['其他','订单'])
 assert.deepEqual(single.map(c=>parseConversation(c).messages.map(({role,content})=>({role,content}))),[messages])
 assert.throws(()=>read({id:'unknown'}),/was removed/)
})
