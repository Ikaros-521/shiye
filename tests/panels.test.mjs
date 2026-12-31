import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dimensions} from '../src/ui/panels.mjs'
import fs from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

test('Keep room for reading, adapt to drawers without erasing desktop sizes',()=>{
 const prefs={nav:455,list:710}
 for(const width of [726,800,945,946,980,1100,1280,1360,1600,2160]){
  const result=dimensions(width,prefs)
  assert.equal(result.nav,width>945)
  assert.ok(result.listWidth>=260)
  assert.ok(width-result.navWidth-result.listWidth>=340)
 }
 assert.equal(dimensions(725,prefs).split,false)
 assert.equal(dimensions(1920,prefs).listWidth,710)
 assert.equal(dimensions(1360,{hideNav:true,hideList:true}).reader,true)
 assert.equal(dimensions(1360,{hideReader:true}).list,true)
 assert.equal(dimensions(1360,{hideReader:true,hideList:true}).reader,true)
})

test('Only display preferences persist locally, independent from the database',async t=>{
 const folder=fs.mkdtempSync(join(tmpdir(),'shiye-layout-'))
 const previous=process.env.SHIYE_LIBRARY
 t.after(()=>{
  if(previous===undefined)delete process.env.SHIYE_LIBRARY
  else process.env.SHIYE_LIBRARY=previous
  fs.rmSync(folder,{recursive:true,force:true})
 })
 process.env.SHIYE_LIBRARY=folder
 const {panelLayout}=await import('../src/storage.mjs')
 assert.deepEqual(panelLayout(),{})
 panelLayout({nav:210,list:400,hideList:true,hideReader:true,other:'discard'})
 assert.deepEqual(panelLayout(),{nav:210,list:400,hideList:true})
 assert.deepEqual(fs.readdirSync(folder),['layout.json'])
 fs.writeFileSync(join(folder,'layout.json'),'{')
 assert.deepEqual(panelLayout(),{})
})
