import test from 'node:test'
import assert from 'node:assert/strict'
import {collect} from '../gemini-extension/collect.js'
import {parseGeminiExport} from '../src/vendor/adapters/gemini/adapter.ts'

const controls={progress(){},stopped:()=>false}
const chat=id=>({
 externalId:id,title:'测试 '+id,createdAt:1750000000000,updatedAt:1750000010000,
 messages:[{role:'user',content:'问题'},{role:'assistant',content:'回答',model:'gemini'}]
})

test('Gemini plugin batches round-trip through the importer with stable IDs and roles',async()=>{
 const result=await collect(async({state,push,report})=>{
  const last=!!state.pending
  await report({detected:2,processed:last?2:1})
  await push('gemini-web','gemini',last?[chat('one'),chat('two')]:[chat('one')])
  return {state:{pending:true},hasMore:!last}
 },controls)
 assert.equal(result.error,null)
 assert.equal(result.processed,2)
 const data=JSON.parse(JSON.stringify({conversations:result.conversations}))
 const parsed=parseGeminiExport(data)
 assert.deepEqual(parsed.map(c=>c.externalId),['one','two'])
 assert.equal(parsed[0].updatedAt,chat('one').updatedAt)
 assert.deepEqual(parsed[0].messages.map(m=>[m.role,m.content]),[['user','问题'],['assistant','回答']])
})

test('Gemini partial export keeps completed batches and omits raw errors',async()=>{
 const result=await collect(async({push,report})=>{
  await report({detected:3,processed:1})
  await push('gemini-web','gemini',[chat('one')])
  throw new Error('private response')
 },controls)
 assert.equal(result.error,'read')
 assert.equal(result.conversations.length,1)
 assert.equal(result.detected,3)
 assert.ok(!JSON.stringify(result).includes('private response'))
})

test('The extension ships matching English and 简体中文 catalogs that cover every message it shows',async()=>{
 const {readFile,readdir}=await import('node:fs/promises')
 const {fileURLToPath}=await import('node:url')
 const root=fileURLToPath(new URL('../gemini-extension/',import.meta.url))
 const load=async lang=>Object.fromEntries(Object.entries(JSON.parse(await readFile(root+'_locales/'+lang+'/messages.json','utf8'))).map(([k,v])=>[k,v.message]))
 const en=await load('en'),zh=await load('zh_CN')
 assert.deepEqual(Object.keys(zh).sort(),Object.keys(en).sort())
 for(const key of Object.keys(en))assert.deepEqual(zh[key].match(/\$\d/g)||[],en[key].match(/\$\d/g)||[],key)
 const used=new Set()
 for(const m of (await readFile(root+'manifest.json','utf8')).matchAll(/__MSG_(\w+)__/g))used.add(m[1])
 for(const m of (await readFile(root+'export.html','utf8')).matchAll(/data-i18n(?:-[a-z]+)?="(\w+)"/g))used.add(m[1])
 // t() takes one key; show() takes a title key and a body key.
 for(const m of (await readFile(root+'export.js','utf8')).matchAll(/\b(?:t|show)\(([^)]*)\)/g))for(const k of m[1].matchAll(/'(\w+)'/g))used.add(k[1])
 assert.deepEqual([...used].filter(k=>!(k in en)),[])
 assert.deepEqual(Object.keys(en).filter(k=>!used.has(k)),[])
 assert.equal((await readdir(root+'_locales')).sort().join(),'en,zh_CN')
 assert.match(await readFile(root+'manifest.json','utf8'),/"default_locale": "zh_CN"/)
})
