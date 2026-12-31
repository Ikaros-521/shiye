import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn,spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const src=fileURLToPath(new URL('../src/',import.meta.url))
const read=name=>fs.readFileSync(join(src,name),'utf8')
const flat=o=>Object.entries(o).flatMap(([k,v])=>typeof v==='object'?flat(v).map(([a,b])=>[k+'.'+a,b]):[[k,v]])

test('English and 简体中文 expose the same keys, and every key the code asks for exists',async()=>{
 const {messages}=await import('../src/ui/i18n.mjs')
 const en=Object.fromEntries(flat(messages.en)),zh=Object.fromEntries(flat(messages.zh))
 assert.deepEqual(Object.keys(zh).sort(),Object.keys(en).sort())
 const names=s=>[...s.matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort()
 for(const [k,v] of Object.entries(en)){
  assert.equal(typeof v,'string',k)
  // Both languages interpolate the same placeholders.
  assert.deepEqual(names(zh[k]),names(v),k)
 }
 const used=new Set(),constants=new Map()
 const files=['ui/app.js','ui/panels.mjs','ui/preview.mjs','server.mjs','engine.mjs','storage.mjs','backup.mjs','native-session.mjs','gemini-transfer.mjs','codex-index.mjs','zcode-index.mjs','workbuddy-index.mjs','windows.mjs']
 for(const file of files)for(const m of read(file).matchAll(/(?:export )?const (\w+)='([a-z][\w.]*)'/g))constants.set(m[1],m[2])
 // Every key literal inside a t()/notice()/issue() call, including ternary branches and named keys.
 for(const file of files){
  const text=read(file)
  for(const m of text.matchAll(/\b(?:t|notice|issue)\(/g)){
   let depth=1,i=m.index+m[0].length
   while(depth&&i<text.length){if(text[i]==='(')depth++;else if(text[i]===')')depth--;i++}
   const call=text.slice(m.index+m[0].length,i)
   // Skip fragments of composed keys and values being compared.
   for(const k of call.matchAll(/'([a-z][\w.]*)'/g))if(k[1].length>1&&!k[1].endsWith('.')&&!/==\s*$/.test(call.slice(0,k.index)))used.add(k[1])
   const named=call.match(/^(\w+)[,)]/)
   if(constants.has(named?.[1]))used.add(constants.get(named[1]))
  }
 }
 // Keys used inside i18n.mjs itself or carried across modules by a variable.
 for(const k of ['codex.indexWarning','guide.export.name','time.unknown'])used.add(k)
 for(const m of read('ui/app.js').matchAll(/\blabel\('([a-zA-Z]+)'/g))used.add('batch.'+m[1])
 // Keys composed at run time: guide topics, pane names, the static page, and the labels stored in archives.
 for(const topic of ['gemini','chatgpt','codex','zcode','workbuddy','antigravity','export']){
  for(const suffix of ['title','trouble'])used.add('guide.'+topic+'.'+suffix)
  for(let i=1;i<=(['codex','zcode','workbuddy','antigravity'].includes(topic)?3:4);i++)for(const part of ['t','b'])used.add('guide.'+topic+'.s'+i+part)
 }
 for(const pane of ['nav','list','reader'])used.add('panels.'+pane)
 for(const m of read('ui/index.html').matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g))used.add(m[1])
 for(const m of read('ui/i18n.mjs').matchAll(/storedLabels=\{([^}]+)\}/g))for(const k of m[1].matchAll(/'([a-z]+\.[\w.]+)'/g))used.add(k[1])
 assert.deepEqual([...used].filter(k=>!(k in en)),[],'unknown keys')
 assert.deepEqual(Object.keys(en).filter(k=>!used.has(k)),[],'unused keys')
})

test('Language switches text, dates and stored labels without touching the archive',async()=>{
 const i18n=await import('../src/ui/i18n.mjs')
 i18n.setLanguage('en')
 assert.equal(i18n.t('nav.settings'),'Data & settings')
 assert.equal(i18n.htmlLanguage(),'en')
 assert.match(i18n.formatDate(new Date(2026,11,31,14,5).getTime(),true),/^Dec 31, 2026, 14:05$/)
 assert.equal(i18n.formatDate(0),'Time unknown')
 assert.equal(i18n.categoryLabel('子任务'),'Subagent task')
 assert.equal(i18n.categoryLabel('会议 & 备忘'),'会议 & 备忘')
 assert.equal(i18n.imageText('看[图片]这里'),'看[Image]这里')
 i18n.setLanguage('zh-CN')
 assert.equal(i18n.t('nav.settings'),'数据与设置')
 assert.equal(i18n.htmlLanguage(),'zh-CN')
 assert.equal(i18n.formatDate(new Date(2026,11,31,14,5).getTime(),true),'2026/12/31 14:05')
 assert.equal(i18n.categoryLabel('子任务'),'子任务')
 assert.equal(i18n.imageText('看[图片]这里'),'看[图片]这里')
 assert.equal(i18n.t('missing.key'),'missing.key')
 assert.equal(i18n.t('guide.import',{name:'ChatGPT'}),'导入 ChatGPT')
 assert.equal(i18n.notice('error.removed').key,'error.removed')
 i18n.setLanguage('en')
})

test('The device language persists next to the layout and normalises unknown values',async t=>{
 const folder=fs.mkdtempSync(join(tmpdir(),'shiye-lang-'))
 const previous=process.env.SHIYE_LIBRARY
 t.after(()=>{
  if(previous===undefined)delete process.env.SHIYE_LIBRARY
  else process.env.SHIYE_LIBRARY=previous
  fs.rmSync(folder,{recursive:true,force:true})
 })
 process.env.SHIYE_LIBRARY=folder
 const {language}=await import('../src/storage.mjs')
 assert.equal(language(),'zh')
 assert.equal(language('en-US'),'en')
 assert.deepEqual(JSON.parse(fs.readFileSync(join(folder,'language.json'),'utf8')),{lang:'en'})
 assert.equal(language(),'en')
 assert.equal(language('fr'),'zh')
 assert.equal(language(),'zh')
})

test('The server hands the stored language to the page and to the engine',async t=>{
 const folder=fs.mkdtempSync(join(tmpdir(),'shiye-server-'))
 const server=spawn(process.execPath,['--no-warnings',join(src,'server.mjs')],{env:{...process.env,SHIYE_LIBRARY:folder}})
 t.after(()=>{server.kill();fs.rmSync(folder,{recursive:true,force:true})})
 let err=''
 server.stderr.on('data',chunk=>{err+=chunk})
 const address=await new Promise((resolve,reject)=>{
  let out=''
  server.stdout.on('data',chunk=>{out+=chunk;const m=out.match(/http:\/\/127\.0\.0\.1:\d+\/#([0-9a-f]+)/);if(m)resolve(m)})
  server.on('exit',()=>reject(Error('server exited: '+out+err)))
 })
 const [origin,key]=[address[0].split('/#')[0],address[1]]
 const post=(action,body)=>fetch(origin+'/'+action,{method:'POST',headers:{'X-Shiye':key},body:JSON.stringify(body)}).then(r=>r.json())
 const html=async()=>(await fetch(origin+'/')).text()
 assert.match(await html(),/<html lang="zh-CN">/)
 assert.match(await html(),/data-i18n="nav\.settings">数据与设置</)
 assert.match(await (await fetch(origin+'/i18n.mjs')).text(),/export function t\(/)
 assert.deepEqual(await post('lang',{lang:'en'}),{data:{lang:'en'}})
 assert.match(await html(),/<html lang="en">/)
 assert.equal(JSON.parse(fs.readFileSync(join(folder,'language.json'),'utf8')).lang,'en')
 assert.deepEqual(await post('lang',{lang:'xx'}),{data:{lang:'zh'}})
 assert.match(await html(),/<html lang="zh-CN">/)
 // The engine renders user-facing errors in the device language.
 const engine=lang=>JSON.parse(spawnSync(process.execPath,['--no-warnings',join(src,'engine.mjs')],{input:JSON.stringify({action:'read',id:'unknown'}),encoding:'utf8',env:{...process.env,SHIYE_LIBRARY:folder,SHIYE_LANG:lang}}).stdout).error
 assert.equal(engine('en'),'This conversation was removed. Refresh the list.')
 assert.equal(engine('zh'),'对话已移除，请刷新列表。')
})
