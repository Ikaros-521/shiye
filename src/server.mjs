import {win,chooseDirectory,showFile,openBrowser,zipFolder,openSession} from './windows.mjs'
import {projectPath} from './native-session.mjs'
import {codexThreadUrl,originalCodexUrl} from './codex-index.mjs'
import http from 'node:http'
import {promisify} from 'node:util'
import {candidate,location,missing,panelLayout,language} from './storage.mjs'
import {t,setLanguage,getLanguage,htmlLanguage,notice,Notice} from './ui/i18n.mjs'
import {execFile} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {mkdtemp,stat,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {pipeline} from 'node:stream/promises'
import {createReadStream,createWriteStream} from 'node:fs'

process.umask(0o077)
const base=fileURLToPath(new URL('.',import.meta.url))
const session=randomBytes(32).toString('hex')
const launched=process.argv.includes('--launcher')
const launchedBy=process.ppid
setLanguage(language())
const batchFolders=new Map()
const batchCodexIds=new Set()
let origin,mutating=false,choosing=false,pending,project,created
const runFile=promisify(execFile)
async function pickFolder(forSession=false){
 if(choosing)throw notice('server.pickBusy')
 choosing=true
 if(!forSession)pending=null
 try{
  const stdout=win?await chooseDirectory(forSession):(await runFile(join(base,'../MacOS/Shiye'),[forSession?'--choose-project':'--choose-folder'],{timeout:300000})).stdout
  if(!stdout)return null
  if(forSession){
   project={folder:projectPath(stdout),token:randomBytes(16).toString('hex')}
   return project
  }
  pending=candidate(stdout)
  return pending
 }catch(e){if(e.code||e.killed)throw notice('server.pickFailed');throw e}
 finally{choosing=false}
}
async function launchSession({cwd,command}){
 if(projectPath(cwd)!==cwd)throw notice('session.changed')
 // Only the server-generated verb and UUID enter the command. The path is a separate argument.
 if(win)return openSession(cwd,command)
 return runFile('/usr/bin/osascript',['-e',`on run argv
  set folderPath to quoted form of (item 1 of argv)
  set resumeCommand to item 2 of argv
  tell application "Terminal"
   do script "cd -- " & folderPath & " && " & resumeCommand
   activate
  end tell
 end run`,'--',cwd,command],{timeout:60000})
}
const json=(res,data,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
const actions=new Set(['lang','layout','status','list','read','star','auto','sync','existing','import','export','storage','reveal','pick','move','backup','inspect','restore','pickProject','createSession','launchSession','openCodex','candidates','createSessions'])
const sources=['codex','zcode','workbuddy','antigravity','gemini','chatgpt']
function call(args){
 const place=location()
 if(place.custom&&!place.available)throw Error(missing)
 return new Promise((resolve,reject)=>{
  // The engine renders its messages in the language the device last chose.
  const child=execFile(process.execPath,['--no-warnings',join(base,'engine.mjs')],{maxBuffer:192*1024**2,timeout:600000,env:{...process.env,SHIYE_LANG:getLanguage()}},(err,stdout)=>{
   if(err&&place.custom)return reject(notice(missing))
   if(err)return reject(notice('server.engineFailed'))
   try{const r=JSON.parse(stdout);if(r.error)reject(new Notice(r.error));else resolve(r.data)}
   catch{reject(notice('server.engineUnreadable'))}
  })
  child.stdin.on('error',()=>{})
  child.stdin.end(JSON.stringify(args))
 })
}
const staticFiles={'/':'index.html','/app.js':'app.js','/panels.mjs':'panels.mjs','/preview.mjs':'preview.mjs','/markdown-it.mjs':'markdown-it.mjs','/style.css':'style.css','/icon.svg':'icon.svg','/i18n.mjs':'i18n.mjs','/Shiye-Gemini.zip':'Shiye-Gemini.zip'}
// Keep the UI paired with this process's routes even if the app is updated in place.
const ui=new Map()
for(const name of Object.values(staticFiles)){
 if(!name.endsWith('.zip'))ui.set(name,await readFile(join(base,'ui',name)))
}
const types={html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',svg:'image/svg+xml',zip:'application/zip'}
async function handle(req,res){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 if('http://'+req.headers.host!==origin || (req.headers.origin&&req.headers.origin!==origin))return json(res,{},403)
 const url=new URL(req.url,origin)
 if(req.method==='GET' && Object.hasOwn(staticFiles,url.pathname)){
  const name=staticFiles[url.pathname]
  let data=ui.get(name)??await readFile(join(base,'ui',name))
  if(name==='index.html')data=data.toString().replace(/<html lang="[^"]*">/,'<html lang="'+htmlLanguage()+'">')
  res.writeHead(200,{'Content-Type':types[name.split('.').pop()]+'; charset=utf-8'});res.end(data);return
 }
 if(req.method!=='POST'||req.headers['x-shiye']!==session)return json(res,{error:t('server.auth')},403)
 const action=url.pathname.slice(1)
 if(!actions.has(action))return json(res,{},404)
 const mut=['sync','import','existing','star','auto','move','restore','backup','createSession','createSessions'].includes(action)
 if(mut&&mutating)return json(res,{error:t('server.busy')},409)
 if(mut)mutating=true
 let scratch
 try{
  let args={action}
  if(action==='backup'){
   scratch=await mkdtemp(join(tmpdir(),'shiye-'))
   const path=join(scratch,'archive.shiye')
   await call({action,path})
   const {size}=await stat(path)
   res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':size,'Content-Disposition':'attachment; filename="archive.shiye"'})
   await pipeline(createReadStream(path),res)
   return
  }
  if(action==='inspect'||action==='restore'){
   const size=Number(req.headers['content-length'])
   if(!Number.isSafeInteger(size)||size<=0||size>9*1024**3)throw notice('server.backupInvalid')
   scratch=await mkdtemp(join(tmpdir(),'shiye-'))
   const path=join(scratch,'archive.shiye')
   await pipeline(req,createWriteStream(path,{mode:0o600}))
   const digest=req.headers['x-shiye-digest']
   return json(res,{data:await call({action,path,digest})})
  }
  if(action==='import'){
   const src=url.searchParams.get('source')
   if(!['chatgpt','gemini','antigravity'].includes(src))throw notice('server.sourceFirst')
   const size=Number(req.headers['content-length'])
   if(!size||size>2**31)throw notice('server.tooLarge')
   scratch=await mkdtemp(join(tmpdir(),'shiye-'))
   const path=join(scratch,url.searchParams.get('zip')==='1'?'data.zip':'data.json')
   await pipeline(req,createWriteStream(path,{mode:0o600}))
   args={action,source:src,files:[path]}
  }else{
   let length=0;const chunks=[]
   for await(const data of req){chunks.push(data);length+=data.length;if(length>12000)throw notice('server.inputTooLong')}
   const x=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')
   if(action==='lang'){
    if(x.lang!==undefined)setLanguage(language(String(x.lang)))
    return json(res,{data:{lang:getLanguage()}})
   }
   if(action==='pickProject'){
    const choice=await pickFolder(true)
    if(choice&&x.batch){
     batchFolders.set(choice.token,choice.folder)
     project=null
    }
    return json(res,{data:choice})
   }
   if(action==='createSessions'){
    if(!Array.isArray(x.items)||x.items.length>50)throw notice('server.inputTooLong')
    args.target=x.target
    args.items=x.items.map(({id,token})=>{
     if(!batchFolders.has(token))throw notice('server.rechooseProject')
     return {id,folder:batchFolders.get(token)}
    })
   }
   if(action==='openCodex'){
    // Only dispatch local thread IDs from the Codex index or the session we just wrote.
    let link
    if(x.original===true){
     link=originalCodexUrl(x.id)
    }else{
     if(!batchCodexIds.has(x.id)&&(created?.target!=='codex'||created.id!==x.id))throw notice('server.sessionExpired')
     link=codexThreadUrl(x.id)
    }
    await (win?openBrowser(link):runFile('/usr/bin/open',[link],{timeout:15000})).catch(()=>{
     throw notice('server.codexUnavailable')
    })
    return json(res,{data:true})
   }
   if(action==='createSession'){
    if(!project||x.token!==project.token)throw notice('server.rechooseProject')
    args.folder=project.folder
    args.target=x.target
   }
   if(action==='launchSession'){
    if(!created||created.id!==x.id)throw notice('server.runCommand')
    await launchSession(created).catch(()=>{throw notice('server.terminalFailed')})
    return json(res,{data:true})
   }
   if(action==='layout')return json(res,{data:panelLayout(x.layout)})
   if(action==='export'&&['gemini','antigravity'].includes(x.format))args.format=x.format
   args.source=sources.includes(x.source)?x.source:''
   args.bucket=['plain','project','aux'].includes(x.bucket)?x.bucket:''
   args.project=typeof x.project==='string'&&/^[a-f0-9]{32}$/.test(x.project)?x.project:''
   args.id=typeof x.id==='string'?x.id:''
   args.query=String(x.query||'').trim().slice(0,250)
   args.order=!!x.order;args.star=!!x.star;args.value=!!x.value;args.offset=Math.max(0,Number(x.offset)||0)
  }
  if(action==='storage')return json(res,{data:location()})
  if(action==='reveal'){
   const place=location()
   if(!place.available)throw notice(missing)
   await (win?showFile(place.file):runFile('/usr/bin/open',['-R',place.file])).catch(()=>{throw notice('server.revealFailed')})
   return json(res,{data:true})
  }
  if(action==='pick')return json(res,{data:await pickFolder()})
  if(action==='move'){
   if(!pending||args.id!==pending.id)throw notice('server.choiceExpired')
   args.choice=pending
   pending=null
  }
  if(action==='export'){
   scratch=await mkdtemp(join(tmpdir(),'shiye-'))
   const zip=!args.id||!!args.format
   args.path=zip?scratch:join(scratch,t('file.markdown'))
   const {path,n}=await call(args)
   if(!n)throw notice('server.nothingToExport')
   let result=path
   if(zip){
    result=join(scratch,'archive.zip')
    if(win)await zipFolder(path,result)
    else await new Promise((resolve,reject)=>execFile('/usr/bin/zip',['-q',result,'-r','.'],{cwd:path},err=>err?reject(notice('server.zipFailed')):resolve()))
   }
   const {size}=await stat(result)
   res.writeHead(200,{'Content-Type':zip?'application/zip':'application/octet-stream','Content-Length':size,'Content-Disposition':'attachment'})
   await pipeline(createReadStream(result),res)
   return
  }
  const data=await call(args)
  if(action==='createSessions'&&args.target==='codex'){
   for(const row of data)if(row.sessionId)batchCodexIds.add(row.sessionId)
  }
  if(action==='createSession'){
   created={...data,target:args.target}
   if(project?.folder===args.folder)project=null
  }
  json(res,{data})
 }catch(e){if(res.headersSent){res.destroy();return}json(res,{error:e instanceof Notice?e.message:t('server.generic')},400)}
 finally{if(mut)mutating=false;if(scratch)await rm(scratch,{recursive:true,force:true}).catch(()=>{})}
}
const srv=http.createServer((req,res)=>handle(req,res).catch(()=>{if(!res.headersSent)json(res,{error:t('server.requestFailed')},500);else res.destroy()}))
srv.listen(0,'127.0.0.1',()=>{
 origin='http://127.0.0.1:'+srv.address().port
 const address=origin+'/#'+session
 if(win&&process.argv.includes('--windows')){
  console.log(t('server.consoleStarted'))
  openBrowser(address).catch(()=>console.log(t('server.consoleOpen')+' '+address))
 }else console.log(address)
 if(launched)setInterval(()=>{if(process.ppid!==launchedBy)process.exit()},4000).unref()
})
async function periodic(){
 if(mutating)return
 try{
  const {auto,last}=await call({action:'status'})
  if(auto && Date.now()-last>=300000&&!mutating){mutating=true;try{await call({action:'sync'})}finally{mutating=false}}
 }catch{}
}
setInterval(periodic,60000).unref()
setTimeout(periodic,1500).unref()
