import {syncGemini} from './providers/gemini.js'
import {collect} from './collect.js'
// Messages come from _locales and default to 简体中文 unless the browser's UI language is English, until
// the visitor picks another one here. chrome.i18n only serves the browser locale, so the other catalog is fetched.
const browser=chrome.i18n.getUILanguage().toLowerCase().startsWith('en')?'en':'zh_CN'
const catalogs={}
let lang=localStorage.getItem('lang')||browser
async function use(code){
 const catalog=await (await fetch(chrome.runtime.getURL('_locales/'+code+'/messages.json'))).json()
 catalogs[code]=Object.fromEntries(Object.entries(catalog).map(([k,v])=>[k,v.message]))
 lang=code
}
function t(key,subs){
 const message=catalogs[lang]?.[key]??chrome.i18n.getMessage(key)
 return subs?message.replace(/\$(\$|\d)/g,(_,c)=>c==='$'?'$':String(subs[Number(c)-1]??'')):message
}
const el=id=>document.getElementById(id)
const start=el('start'),stop=el('stop'),save=el('save'),bar=el('progress'),langButton=el('lang')
let stopping=false,again=false,status
function show(title,body,subs){
 status={title,body,subs}
 el('heading').textContent=t(title,subs)
 el('status').textContent=t(body,subs)
}
function apply(){
 document.documentElement.lang=lang==='zh_CN'?'zh-CN':'en'
 document.title=t('title')
 for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=t(el.dataset.i18n)
 for(const el of document.querySelectorAll('[data-i18n-aria]'))el.setAttribute('aria-label',t(el.dataset.i18nAria))
 start.textContent=again?t('again'):t('start')
 langButton.textContent=lang==='en'?t('switchToZh'):t('switchToEn')
 langButton.lang=lang==='en'?'zh-CN':'en'
 if(status)show(status.title,status.body,status.subs)
}
langButton.onclick=async()=>{
 langButton.disabled=true
 try{
  await use(lang==='en'?'zh_CN':'en')
  localStorage.setItem('lang',lang)
  apply()
 }finally{langButton.disabled=false}
}
stop.onclick=()=>{stopping=true;stop.disabled=true;show('stopping','stoppingBody')}
start.onclick=async()=>{
 if(save.hasAttribute('href')){URL.revokeObjectURL(save.href);save.removeAttribute('href')}
 start.hidden=save.hidden=true
 bar.hidden=stop.hidden=stop.disabled=stopping=false
 bar.removeAttribute('value')
 show('readingList','keepOpen')
 const result=await collect(syncGemini,{
  stopped:()=>stopping,
  progress({detected,processed}){
   if(!detected)return
   bar.max=detected;bar.value=processed
   show('reading','progress',[processed,detected])
  }
 })
 stop.hidden=bar.hidden=true
 start.hidden=false;again=true
 const {conversations,detected,failures,error}=result
 const n=conversations.length
 start.classList.toggle('again',!!n)
 if(!n){
  if(stopping)show('stopped','stoppedBody')
  else if(error==='login')show('loginTitle','loginBody')
  else if(error||failures)show('incompleteTitle','incompleteBody')
  else show('noneTitle','noneBody')
  return
 }
 const partial=stopping||error||n<detected
 show(partial?'partialTitle':'readyTitle',partial?'readyPartial':'readyDone',[detected,n])
 save.href=URL.createObjectURL(new Blob([JSON.stringify({conversations})],{type:'application/json'}))
 save.hidden=false;save.focus()
}
if(lang!==browser)await use(lang)
apply()
