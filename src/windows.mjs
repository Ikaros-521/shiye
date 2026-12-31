import {execFile,execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {promisify} from 'node:util'
import fs from 'node:fs'
import {t} from './ui/i18n.mjs'

export const win=process.platform==='win32'
const system=process.env.SystemRoot||'C:\\Windows'
const exe=join(system,'System32','WindowsPowerShell','v1.0','powershell.exe')
const run=promisify(execFile)
function script(code){
 const setup="$ErrorActionPreference='Stop';[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false);"
 return ['-NoProfile','-NonInteractive','-STA','-EncodedCommand',Buffer.from(setup+code,'utf16le').toString('base64')]
}
const opts=(vars={})=>({windowsHide:true,timeout:300000,env:{...process.env,...vars}})
export async function chooseDirectory(project=false){
 const result=await run(exe,script(`
 Add-Type -AssemblyName System.Windows.Forms
 $dialog=New-Object System.Windows.Forms.FolderBrowserDialog
 $dialog.Description=$env:SHIYE_PROMPT
 if($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK){[Console]::Write($dialog.SelectedPath)}
 $dialog.Dispose()`),opts({SHIYE_PROMPT:t(project?'win.pickProject':'win.pickStorage')}))
 return result.stdout
}
export function openSession(cwd,command){
 return run(exe,script(`
 Start-Process -FilePath (Join-Path $PSHOME 'powershell.exe') -WorkingDirectory $env:SHIYE_PROJECT -ArgumentList @('-NoExit','-Command',$env:SHIYE_RESUME)
 `),opts({SHIYE_PROJECT:cwd,SHIYE_RESUME:command}))
}
export function showFile(file){
 return run(join(system,'explorer.exe'),['/select,',file],opts()).catch(e=>{if(e.code!==1)throw e})
}
export function openBrowser(url){
 return run(exe,script('Start-Process -FilePath $env:SHIYE_LOCAL_URL'),opts({SHIYE_LOCAL_URL:url}))
}
export function zipFolder(dir,out){
 return run(exe,script(`
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 [System.IO.Compression.ZipFile]::CreateFromDirectory($env:SHIYE_DIR,$env:SHIYE_ZIP)
 `),opts({SHIYE_DIR:dir,SHIYE_ZIP:out}))
}
// Extract only recognised JSON entries. Never use an archive path as a destination.
export function jsonEntries(file,source){
 const dir=join(file,'..','entries')
 // Re-importing the same archive must not collide with leftovers of the previous run.
 fs.rmSync(dir,{recursive:true,force:true})
 fs.mkdirSync(dir)
 execFileSync(exe,script(`
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $archive=[System.IO.Compression.ZipFile]::OpenRead($env:SHIYE_ZIP)
 $n=0
 try{
  foreach($entry in $archive.Entries){
   if($entry.Name -notmatch $env:SHIYE_FILTER){continue}
   if($entry.Length -gt 536870912 -or $n -ge 256){throw 'size'}
   $dest=Join-Path $env:SHIYE_DIR ($n.ToString()+'.json')
   [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry,$dest)
   $n++
  }
 }finally{$archive.Dispose()}
 `),opts({SHIYE_ZIP:file,SHIYE_DIR:dir,SHIYE_FILTER:source==='antigravity'?'^transcript(?:_full)?[.]jsonl$':source==='chatgpt'?'^conversations(?:[-_][0-9]+)?[.]json$':'^(?:My ?Activity|我的活动(?:记录)?|gemini-conversations)[.]json$'}))
 return fs.readdirSync(dir).map(f=>join(dir,f))
}
