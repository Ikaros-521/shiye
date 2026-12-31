import fs from 'node:fs'
import {join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {createGzip,createGunzip} from 'node:zlib'
import {pipeline} from 'node:stream/promises'
import {StringDecoder} from 'node:string_decoder'
import {location} from './storage.mjs'
import {t,notice} from './ui/i18n.mjs'

// A portable stream of data only. Never open uploaded files as databases or execute their SQL.
const tables={
 threads:['id','source','title','stamp','notes','star','model'],
 codex_groups:['id','bucket','project','category'],
 files:['path','stamp'],
 prefs:['k','v']
}
const invalid='backup.invalid'
const check=ok=>{if(!ok)throw notice(invalid)}
const count=n=>Number.isSafeInteger(n)&&n>=0
const text=s=>typeof s==='string'
const isId=s=>text(s)&&/^[a-f0-9]{32}$/.test(s)
const maxBytes=8*1024**3,maxLine=256*1024**2
function validPref(k,v){
 check(text(k)&&text(v))
 if(k==='syncReport'){
  const s=JSON.parse(v),r=s.report
  check([s.added,s.updated,s.same,s.failed,r.internal,r.aborted,r.empty].every(count))
  check(text(r.warning)&&Array.isArray(r.issues)&&r.issues.every(i=>text(i.name)&&text(i.reason)))
 }else if(['auto','grouped'].includes(k))check(['0','1'].includes(v))
 else check(['codex','zcode','workbuddy','antigravity','chatgpt','gemini'].includes(k)&&count(Number(v)))
}
function validate(table,row,summary,seen,projects){
 check(text(table)&&Object.hasOwn(tables,table)&&Array.isArray(row)&&row.length===tables[table].length)
 const [id,source,title,stamp,notes,star,model]=row
 check(!seen[table].has(id))
 switch(table){
 case 'threads':{
  check(isId(id)&&['codex','zcode','workbuddy','antigravity','chatgpt','gemini'].includes(source)&&text(title)&&Number.isFinite(stamp)&&text(notes)&&[0,1].includes(star)&&text(model))
  const items=JSON.parse(notes)
  check(Array.isArray(items)&&items.length&&items.every(m=>['user','assistant'].includes(m.role)&&text(m.text)&&(m.at==null||Number.isFinite(m.at))))
  summary.stored++;summary.stars+=star
  break
 }
 case 'codex_groups':
  const [,bucket,project,category]=row
  check(['codex','zcode','workbuddy','antigravity'].includes(seen.threads.get(id))&&['plain','aux','project'].includes(bucket)&&text(category))
  if(bucket==='project'){check(isId(project));projects.add(project)}
  else check(project==='')
  if(bucket==='aux'){check(seen.threads.get(id)==='codex');summary.aux++}
  break
 case 'prefs':validPref(id,source);if(id==='auto')summary.auto=source==='1';break
 case 'files':check(text(id)&&text(source));break
 }
 seen[table].set(id,source)
}
function* lines(db){
 const hash=createHash('sha256')
 let size=0
 function encode(item){
  const line=JSON.stringify(item)+'\n'
  const bytes=Buffer.byteLength(line)
  size+=bytes
  if(bytes>maxLine||size>maxBytes-1024)throw notice('backup.tooLarge')
  hash.update(line)
  return line
 }
 yield encode(['ShiyeDesk',1,Date.now()])
 for(const [table,columns] of Object.entries(tables)){
  const q=db.prepare('SELECT '+columns.join(',')+' FROM '+table)
  q.setReturnArrays(true)
  for(const row of q.iterate())yield encode([table,row])
 }
 yield JSON.stringify(['end',hash.digest('hex')])+'\n'
}
async function writeSnapshot(db,file){
 const stream=fs.createWriteStream(file,{flags:'wx',mode:0o600,flush:true})
 try{
  await pipeline(lines(db),createGzip(),stream)
  // Verify the on-disk copy before allowing it to replace an existing archive.
  return await inspect(file)
 }catch(e){
  if(e.code!=='EEXIST')try{fs.unlinkSync(file)}catch{}
  throw e
 }
}
export async function backup(db,file){
 db.exec('BEGIN')
 try{return await writeSnapshot(db,file)}finally{db.exec('ROLLBACK')}
}
export async function inspect(file,insert){
 const hash=createHash('sha256'),decoder=new StringDecoder('utf8')
 const summary={stored:0,stars:0,aux:0,auto:false},projects=new Set()
 const seen=Object.fromEntries(Object.keys(tables).map(t=>[t,new Map()]))
 let bytes=0,tail='',first=true,done=false
 function consume(line){
  check(!done&&Buffer.byteLength(line)<maxLine)
  const item=JSON.parse(line)
  check(Array.isArray(item))
  if(first){
   check(item[0]==='ShiyeDesk'&&count(item[2])&&item[2]<=8640000000000000)
   if(item[1]!==1)throw notice('backup.version')
   first=false;summary.created=item[2]
  }else if(item[0]==='end'){
   summary.digest=hash.digest('hex')
   check(item[1]===summary.digest)
   done=true;return
  }else{
   validate(item[0],item[1],summary,seen,projects)
   if(insert)insert[item[0]].run(...item[1])
  }
  hash.update(line+'\n')
 }
 try{
  await pipeline(fs.createReadStream(file),createGunzip(),async chunks=>{
   for await(const chunk of chunks){
    bytes+=chunk.length;check(bytes<=maxBytes)
    const parts=decoder.write(chunk).split('\n')
    if(parts.length===1){tail+=parts[0];check(tail.length<=maxLine);continue}
    consume(tail+parts[0])
    for(let i=1;i<parts.length-1;i++)consume(parts[i])
    tail=parts.at(-1)
   }
  })
  check(done&&!tail&&!decoder.end())
  return {...summary,projects:projects.size}
 }catch(e){
  if(e.code==='ERR_SQLITE_ERROR')throw notice('backup.writeFailed')
  if(e.key==='backup.version')throw e
  throw notice(invalid)
 }
}
export async function restore(db,file,digest){
 check(typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest))
 db.exec('BEGIN IMMEDIATE')
 try{
  let previous=''
  if(db.prepare('SELECT 1 FROM threads UNION ALL SELECT 1 FROM prefs UNION ALL SELECT 1 FROM files LIMIT 1').get()){
   previous=join(location().folder,t('migration.preRestoreFile')+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'-'+randomUUID().slice(0,8)+'.shiye')
   try{await writeSnapshot(db,previous)}catch{throw notice('backup.preFailed')}
  }
  const insert={}
  for(const [table,cols] of Object.entries(tables)){
   db.exec('DELETE FROM '+table)
   insert[table]=db.prepare('INSERT INTO '+table+' ('+cols.join(',')+') VALUES ('+cols.map(()=>'?').join(',')+')')
  }
  const result=await inspect(file,insert)
  if(result.digest!==digest)throw notice('backup.changed')
  check(db.prepare('PRAGMA quick_check').get().quick_check==='ok')
  db.exec('COMMIT')
  return {...result,previous}
 }catch(e){db.exec('ROLLBACK');throw e}
}
