import {setupPanels} from './panels.mjs'
import {preview,highlighter,excerpt} from './preview.mjs'
import {t,has,setLanguage,getLanguage,htmlLanguage,formatDate as date} from './i18n.mjs'
const $=s=>document.querySelector(s)
const names={codex:'Codex',zcode:'ZCode',workbuddy:'WorkBuddy',antigravity:'Antigravity',chatgpt:'ChatGPT',gemini:'Gemini'}
// Tools whose conversations are read from this computer rather than imported from a file.
const local=['codex','zcode','workbuddy','antigravity']
const key=location.hash.slice(1)||sessionStorage.getItem('shiye')
if(location.hash){sessionStorage.setItem('shiye',key);history.replaceState(null,'','/')}
const windows=/Win/i.test(navigator.platform)
if(windows)$('kbd').textContent='Ctrl K'
const icons={
 panelLeft:'M3 5h18v14H3zM9 5v14',
 panelCenter:'M3 5h18v14H3zM9 5v14M15 5v14',
 panelRight:'M3 5h18v14H3zM15 5v14',
 external:'M14 4h6v6M20 4l-9 9M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
 archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
 layers:'M12 3 2 8l10 5 10-5L12 3ZM2 12l10 5 10-5M2 16l10 5 10-5',
 report:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
 folder:'M3 6a2 2 0 0 1 2-2h5l2.5 3H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
 plus:'M12 5v14M5 12h14',sync:'M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5M4 14a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
 settings:'M4 6h7m4 0h5M4 12h3m4 0h9M4 18h10m4 0h2M11 4h4v4h-4zM7 10h4v4H7zM14 16h4v4h-4z',
 shield:'M12 3 4 6v6q0 6 8 9 8-3 8-9V6zM8.5 12l2.5 2.5 4.5-5',
 menu:'M4 6h16M4 12h16M4 18h16',search:'M17 17l4 4M18 10.5a7.5 7.5 0 1 0-15 0 7.5 7.5 0 1 0 15 0',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 upload:'M12 15V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 sort:'M5 7h13M5 12h9M5 17h5M19 12v8m-3-3 3 3 3-3',
 star:'M12 2.5l3 6 6.7 1-4.9 4.7 1.2 6.7-6-3.2-6 3.2 1.2-6.7-4.9-4.7 6.7-1Z',
 all:'M3 6q0-2 2-2h14q2 0 2 2v10q0 2-2 2H9l-5 3v-4q-1-.3-1-2zM8 9h8M8 13h5',
 close:'M6 6l12 12M18 6 6 18',back:'M19 12H5m6-6-6 6 6 6',
 copy:'M9 8h10q2 0 2 2v9q0 2-2 2H9q-2 0-2-2v-9q0-2 2-2ZM4 15q-2 0-2-2V5q0-2 2-2h10q2 0 2 2',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.2Q12 12 12 14m0 3v.1',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M5 20a7 6 0 0 1 14 0',
 globe:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c2.5 2.5 3.8 5.6 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3Z'
}
function icon(n,cls=''){
 const inner=n==='antigravity'?'<path d="M3 18Q7 17 10 7Q12 2 14 7Q17 17 21 18" stroke="#5269de" stroke-width="3"/>':n==='codex'?'<path fill="#2775e9" stroke="none" d="M6 20C-1 20-2 9 5 8A7.5 7.5 0 0 1 19 9c6 1 6 11-1 11Z"/><path d="m7.5 10 3.3 3-3.3 3m5 0h4" stroke="white" stroke-width="1.9"/>':n==='gemini'?'<path stroke="none" fill="url(#gem)" d="M12 0Q13.6 10.6 24 12 13.7 13.5 12 24 10.3 13.5 0 12 10.4 10.5 12 0Z"/>':n==='zcode'?'<rect x="2" y="2" width="20" height="20" rx="5.5" fill="#5148d6" stroke="none"/><path d="M8.5 8.5h7l-7 7h7" stroke="white" stroke-width="1.9"/>':n==='workbuddy'?'<circle cx="12" cy="12" r="10.5" fill="#1f8fff" stroke="none"/><path d="m6.5 9 2 6.5L12 9.5l3.5 6 2-6.5" stroke="white" stroke-width="1.9"/>':n==='chatgpt'?Array.from({length:6},(_,i)=>'<path stroke="#087b67" stroke-width="1.65" transform="rotate('+60*i+' 12 12)" d="M12 8.5 17.1 11.45V16A5.2 5.2 0 0 1 7.3 18.45"/>').join(''):'<path d="'+icons[n]+'"/>'
 const pane={panelLeft:4,panelCenter:10,panelRight:16}[n]
 const fill=pane?'<rect x="'+pane+'" y="6" width="4" height="12" rx="0.6" stroke="none" fill="none"/>':''
 return '<svg aria-hidden="true" class="'+cls+'" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">'+inner+fill+'</svg>'
}
document.body.insertAdjacentHTML('beforeend','<svg width="0" height="0" aria-hidden="true"><defs><linearGradient id="gem" x1="0" y1="1" x2=".7" y2="0"><stop stop-color="#e55f85"/><stop offset=".48" stop-color="#7957e4"/><stop offset="1" stop-color="#227fee"/></linearGradient></defs></svg>')
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const art='<svg aria-hidden="true" viewBox="0 0 160 112" class="hero"><ellipse cx="81" cy="100" rx="56" ry="5" fill="#e9edfb"/><path fill="#424cc0" d="M23 39q0-7 7-7h34l12 10h51q8 0 8 8v40H23Z"/><g transform="rotate(-11 60 50)"><rect x="39" y="12" width="69" height="68" rx="6" fill="#ffc971"/><path stroke="#d18438" stroke-width="3" stroke-linecap="round" d="M48 22h31"/></g><g transform="rotate(8 88 48)"><rect x="53" y="15" width="72" height="67" rx="6" fill="#fff" stroke="#c0c8ed" stroke-width="1.5"/><path stroke="#b4bce9" stroke-width="4" stroke-linecap="round" d="M64 26h26M64 36h49M64 46h39"/></g><path fill="#acb9ff" d="M27 52h105q7 0 6 7l-6 30q-1 9-8 9H36q-7 0-8-9l-7-29q-2-8 6-8Z"/><path fill="#676de1" d="M24 57h112q6 0 5 6l-7 30q-1 6-9 6H34q-7 0-8-6l-8-30q-1-6 6-6Z"/><rect x="61" y="69" width="38" height="14" rx="4" fill="#f6f7ff"/><rect x="69" y="75" width="22" height="3" rx="1.5" fill="#9fa7e9"/></svg>'
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let source='',bucket='',project='',star=false,query='',order=false,rows=[],total=0,current=null,state,version=0,readVersion=0,active='',busy=false,timer,toastTimer
const modal=$('#modal'),input=$('#query'),list=$('#list'),reader=$('#reader')
const opt=()=>({source,bucket,project,star,query,order})
// The server renders the stored language into <html lang>; later switches re-apply this in place.
setLanguage(document.documentElement.lang)
function applyStatic(){
 document.documentElement.lang=htmlLanguage()
 document.title=t('app.title')
 for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=t(el.dataset.i18n)
 for(const el of document.querySelectorAll('[data-i18n-title]'))el.title=t(el.dataset.i18nTitle)
 for(const el of document.querySelectorAll('[data-i18n-aria]'))el.setAttribute('aria-label',t(el.dataset.i18nAria))
 for(const el of document.querySelectorAll('[data-i18n-placeholder]'))el.placeholder=t(el.dataset.i18nPlaceholder)
}
applyStatic()
async function request(action,args={},file){
 const url='/'+action+(file&&action==='import'?'?source='+args.source+'&zip='+Number(/\.zip$/i.test(file.name)):'')
 const res=await fetch(url,{method:'POST',headers:{'X-Shiye':key,...(args.digest?{'X-Shiye-Digest':args.digest}:{})},body:file||JSON.stringify(args)}).catch(()=>{throw Error(t('error.disconnected'))})
 if(res.ok&&['export','backup'].includes(action))return res.blob()
 if(res.status===404)throw Error(t(windows?'error.staleWin':'error.stale'))
 const json=await res.json()
 if(!res.ok||json.error)throw Error(json.error||t('error.reopen'))
 return json.data
}
function toast(message,mode=''){
 clearTimeout(toastTimer);const node=$('#toast');node.hidden=false;node.className=mode
 node.innerHTML=(mode==='loading'?icon('sync'):'')+esc(message)
 if(mode!=='loading')toastTimer=setTimeout(()=>node.hidden=true,mode==='error'?7000:3500)
}
function importNotice(src,message){
 toast(message,'error')
 const node=$('#toast')
 node.insertAdjacentHTML('beforeend','<button data-do="help" data-guide="'+src+'">'+t('process.viewGuide')+'</button>')
 node.querySelector('button').onclick=()=>{node.hidden=true}
}
function fail(e){toast(e.message||t('error.action'),'error')}
const labels=()=>({plain:t('groups.plain'),project:t('groups.project'),aux:t('groups.aux')})
function nav(){
 const c=state.counts,l=labels()
 const syncButton=$('aside [data-do=sync]')
 syncButton.querySelector('span').textContent=state.auto?t('nav.autoSyncing'):t('nav.sync')
 syncButton.title=state.synced?t('nav.syncTitle',{date:date(state.synced,true)}):t('nav.syncNow')
 const report=$('[data-do=report]')
 report.hidden=!state.syncReport
 report.classList.toggle('warn',!!(state.syncReport?.failed||state.syncReport?.report?.warning))
 const button=(scope,text,logo,count,selected)=>'<button data-do="scope" data-scope="'+scope+'" title="'+esc(text)+'" class="'+(selected?'active':'')+'" aria-pressed="'+selected+'">'+icon(logo)+'<span>'+esc(text)+'</span><small>'+count+'</small></button>'
 $('#folders').innerHTML=button('',t('nav.all'),'all',c.allCount,!star&&!source&&!bucket)+button('stars',t('favorites.title'),'star',c.stars,star)
 $('#sources').innerHTML=Object.entries(names).map(([s,name])=>button(s,name,s,c[s]||0,source===s&&!bucket)).join('')
 $('#classification').hidden=!c.plain&&!c.project&&!c.aux
 $('#groups').innerHTML=button('plain',l.plain,'all',c.plain||0,bucket==='plain')+
  button('project',l.project,'folder',c.project||0,bucket==='project'&&!project)+
  state.projects.map(p=>button('p-'+p.project,p.category,'folder',p.n,project===p.project)).join('')+
  (c.aux?button('aux',l.aux,'layers',c.aux,bucket==='aux'):'')
 const heading=star?t('favorites.title'):state.projects.find(p=>p.project===project)?.category||l[bucket]||names[source]||t('nav.all')
 $('#name').textContent=heading
 $('#name').title=heading
 $('#total').textContent=total
 $('#bulk').disabled=!total
 $('#sort span').textContent=order?t('list.sortOldest'):t('list.sortNewest')
 $('#groupNote').hidden=bucket!=='aux'
}
function syncReport(){
 const {added,updated,failed,report:r}=state.syncReport
 const head=failed?t('sync.attention',{n:failed}):t('sync.complete')
 const issues=r.issues.map(i=>'<li>'+esc(i.name)+'<br>'+esc(i.reason)+'</li>').join('')
 panel(t('sync.title'),'<p class="hint">'+date(state.synced,true)+' · '+head+'</p><p>'+t('sync.changed',{added,updated})+'</p>'+
 '<p class="hint">'+t('sync.skipped',{internal:r.internal,aborted:r.aborted,empty:r.empty})+'</p>'+
 (r.warning?'<p class="hint">'+esc(r.warning)+'</p>':'')+
 (issues?'<h3>'+t('sync.failedFiles')+(failed>25?t('sync.first25'):'')+'</h3><ul class="issues">'+issues+'</ul>':'')+
 '<footer><button class="secondary" data-do="close">'+t('close')+'</button><button class="primary" data-do="sync">'+t('sync.again')+'</button></footer>')
}
function category(r){
 return r.category?'<span class="category" title="'+esc(r.category)+'"> · '+esc(r.category)+'</span>':''
}
function tutorialLink(s){
 const text=local.includes(s)?t('tutorial.sync'):t('tutorial.export')
 return '<button class="tutorialLink" data-do="help" data-guide="'+s+'" aria-label="'+esc(t('tutorial.aria',{name:names[s],text}))+'">'+text+'</button>'
}
function choices(){
 return '<div class="choices">'+Object.entries(names).map(([s,name])=>{
  const sync=local.includes(s)
  const subtitle=state.last[s]?t('choice.last',{date:date(state.last[s],true)}):sync?t('choice.readLocal'):s==='gemini'?t('choice.gemini'):t('choice.chatgpt')
  return `<div class="choice">
   <div class="sourceLogo ${s}">${icon(s)}</div>
   <div class="choiceInfo"><strong>${name}</strong><small>${subtitle}</small></div>
   ${s==='antigravity'?'<button class="link" data-do="choose" data-src="antigravity">'+t('gravity.file')+'</button>':''}
   ${tutorialLink(s)}
   <button class="${sync?'primary':'secondary'}" data-do="${sync?'sync':s==='gemini'?'geminiImport':'choose'}" data-src="${s}">${icon(sync?'sync':'upload')}${sync?t('choice.sync'):s==='gemini'?t('choice.import'):t('choice.file')}</button>
  </div>`
 }).join('')+'</div>'
}
function external(url,label){
 return '<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+icon('external')+'</a>'
}
const guideDocs={chatgpt:'https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data'}
function guides(){
 const g=k=>t('guide.'+k)
 // Guides differ in length; titles may carry placeholders just like bodies.
 const steps=(topic,params)=>{
  const list=[]
  for(let i=1;has('guide.'+topic+'.s'+i+'t');i++)list.push([t('guide.'+topic+'.s'+i+'t',params),t('guide.'+topic+'.s'+i+'b',params)])
  return list
 }
 return{
  gemini:{
   name:'Gemini',title:g('gemini.title'),
   steps:steps('gemini',{button:t('guide.download'),link:external('https://gemini.google.com/app',t('guide.signInGemini')),ext:t('guide.extName'),start:t('guide.extStart'),download:t('guide.extDownload'),import:t('guide.import',{name:'Gemini'})}),
   trouble:g('gemini.trouble')
  },
  chatgpt:{
   name:'ChatGPT',title:g('chatgpt.title'),
   steps:steps('chatgpt',{link:external('https://chatgpt.com/',t('guide.openChatgpt')),import:t('guide.import',{name:'ChatGPT'})}),
   trouble:t('guide.chatgpt.trouble',{link:external('https://privacy.openai.com/',t('guide.privacyPortal'))})
  },
  codex:{
   name:'Codex',title:g('codex.title'),
   steps:steps('codex',{sync:t('nav.sync'),plain:t('groups.plain'),aux:t('groups.aux'),settings:t('nav.settings'),auto:t('settings.auto')}),
   trouble:t('guide.codex.trouble',{migration:t('nav.migration')})
  },
  zcode:{
   name:'ZCode',title:g('zcode.title'),
   steps:steps('zcode',{sync:t('nav.sync'),continue:t('reader.continue'),migration:t('nav.migration')}),
   trouble:g('zcode.trouble')
  },
  antigravity:{
   name:'Antigravity',title:g('antigravity.title'),steps:steps('antigravity',{sync:t('nav.sync'),continue:t('reader.continue')}),
   trouble:g('antigravity.trouble')
  },
  workbuddy:{
   name:'WorkBuddy',title:g('workbuddy.title'),
   steps:steps('workbuddy',{sync:t('nav.sync'),continue:t('reader.continue'),migration:t('nav.migration')}),
   trouble:g('workbuddy.trouble')
  },
  export:{
   name:g('export.name'),title:g('export.title'),
   steps:steps('export',{bulk:t('header.bulk'),migration:t('nav.migration'),export:t('migration.export'),restore:t('welcome.restore')}),
   trouble:g('export.trouble')
  }
 }
}
function showGuide(topic,focusTab=false){
 const all=guides()
  const key=Object.hasOwn(all,topic)?topic:'gemini'
  const guide=all[key]
  const file=key==='gemini'||key==='chatgpt'
  const controls=key==='antigravity'?'<button class="secondary" data-do="choose" data-src="antigravity">'+icon('upload')+t('gravity.file')+'</button><button class="primary" data-do="sync" data-src="antigravity">'+t('nav.sync')+'</button>':file?'<button class="primary" data-do="choose" data-src="'+key+'">'+icon('upload')+t('guide.import',{name:guide.name})+'</button>':
  local.includes(key)?'<button class="secondary" data-do="settings">'+t('nav.settings')+'</button><button class="primary" data-do="sync" data-src="'+key+'">'+icon('sync')+t('nav.sync')+'</button>':
  '<button class="secondary" data-do="bulk" '+(total?'':'disabled')+'>'+t('header.bulk')+'</button><button class="primary" data-do="migration">'+t('nav.migration')+'</button>'
 const tabs=Object.entries(all).map(([k,g])=>'<button data-do="help" data-guide="'+k+'" aria-pressed="'+(key===k)+'">'+(k==='export'?'':icon(k))+g.name+'</button>').join('')
 panel(t('guide.title'),`<div class="guide">
  <div class="guideTopics" role="group" aria-label="${t('guide.topics')}">${tabs}</div>
  <section aria-labelledby="topicTitle">
   <h3 id="topicTitle">${guide.title}</h3>
   <ol>${guide.steps.map(([title,body])=>'<li><strong>'+title+'</strong><p>'+body+'</p></li>').join('')}</ol>
   ${key==='gemini'?'<p class="guideNote">'+t('guide.noteGemini')+'</p>':file?'<p class="guideNote">'+t('guide.noteFile')+'</p>':''}
   <details><summary>${file?t('guide.troubleFile'):local.includes(key)?t('guide.troubleCodex'):t('guide.troubleExport')}</summary>
    <p>${guide.trouble}${key==='chatgpt'?' '+t('guide.chatgptExtra'):''}</p>
   </details>
  </section>
  <footer>${key==='gemini'?'<a class="getExtension" href="/Shiye-Gemini.zip" download="Shiye-Gemini.zip">'+icon('export')+t('guide.download')+'</a>':guideDocs[key]?external(guideDocs[key],t('guide.docs')):''}${controls}</footer>
 </div>`)
 modal.scrollTop=0
 if(focusTab)modal.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
 if(busy)modal.querySelectorAll('footer button:not([data-do=bulk])').forEach(b=>b.disabled=true)
}
const panels=setupPanels(request,toast)
function renderRows(){
 const mark=highlighter(query)
 list.innerHTML=rows.map(r=>'<button class="row '+(r.id===active?'selected':'')+'" data-do="open" data-id="'+r.id+'"><span class="meta">'+icon(r.source)+names[r.source]+category(r)+(r.star?icon('star','gold'):'')+'<time>'+date(r.stamp)+'</time></span><b>'+mark(r.title)+'</b><span class="preview">'+mark(excerpt(r.preview,query))+'</span></button>').join('')+(rows.length<total?'<button class="link" data-do="more">'+t('list.more')+'</button>':'')
}
async function refresh(more=false){
 const v=++version
 const data=await request('list',{...opt(),offset:more?rows.length:0})
 if(v!==version)return
 state=data;total=data.total;rows=more?[...rows,...data.rows]:data.rows
 nav()
 const empty=!state.counts.stored&&!query&&!star&&!source&&!bucket
 $('#empty').hidden=!empty
 $('#library').hidden=reader.hidden=empty
 panels.setEmpty(empty)
 if(empty){
  $('#empty').innerHTML='<div class="welcome">'+art+'<h1>'+t('welcome.title')+'</h1><p>'+t('welcome.body')+'</p>'+choices()+'<button class="link help" data-do="help">'+icon('help')+t('welcome.guide')+'</button><button class="link help" data-do="migration">'+icon('archive')+t('welcome.restore')+'</button></div>'
  document.body.classList.remove('reading');return
 }
 if(!more)list.scrollTop=0
 if(!rows.length){
  panels.reveal("list")
  active='';current=null;readVersion++;document.body.classList.remove('reading')
  const l=labels()
  const heading=query?t('empty.noMatch'):star?t('empty.noFavorites'):bucket?t('empty.noBucket',{label:l[bucket]}):t('empty.noSource',{name:names[source]})
  const hint=query?t('empty.shorter'):bucket?t('empty.syncHint'):star?t('empty.starHint'):local.includes(source)?t('empty.codexHint'):source==='gemini'?t('empty.geminiHint'):t('empty.exportHint',{name:names[source]})
  const label=query?t('empty.clear'):star?t('empty.browseAll'):local.includes(source)?t('nav.sync'):t('choice.file')
  list.innerHTML='<div class="nohit"><h2>'+heading+'</h2>'+hint+'<br><button class="secondary" data-do="'+(query?'clear':star?'scope':local.includes(source)?'sync':'choose')+'" data-src="'+source+'">'+label+'</button></div>'
  if(!query&&!star&&source)list.querySelector('.nohit').insertAdjacentHTML('beforeend','<br>'+tutorialLink(source))
  reader.innerHTML='<div class="nohit">'+t('reader.pick')+'</div>';return
 }
 if(!rows.some(r=>r.id===active))active=rows[0].id
 renderRows()
 if(!more)await openThread(active,false)
}
async function openThread(id,chosen=true){
 const rev=++readVersion
 active=id
 if(current?.id!==id){current=null;reader.replaceChildren()}
 if(chosen){panels.reveal('reader');document.body.classList.add('reading')}
 list.querySelectorAll('.row').forEach(b=>b.classList.toggle('selected',b.dataset.id===id))
 const c=await request('read',{id})
 if(rev!==readVersion||active!==id)return
 current=c
 const mark=highlighter(query)
 const button=(action,ic,title,extra='')=>'<button class="square '+extra+'" title="'+title+'" aria-label="'+title+'" data-do="'+action+'">'+icon(ic)+'</button>'
 reader.innerHTML='<div class="readerhead"><div class="sub">'+button('back','back',t('reader.back'),'return')+icon(c.source)+names[c.source]+category(c)+' · '+date(c.stamp,true)+' · '+t('reader.messages',{n:c.notes.length})+'<div class="tools"><button class="link continue-in" data-do="continueIn">'+icon('external')+t('reader.continue')+'</button>'+button('favorite','star',c.star?t('reader.unfavorite'):t('reader.favorite'),c.star?'favorite':'')+button('copyAll','copy',t('reader.copyAll'))+button('single','export',t('reader.exportOne'))+'</div></div><h2>'+mark(c.title)+'</h2></div><div id="body">'+c.notes.map((m,i)=>'<section class="msg '+m.role+'"><div class="by">'+icon(m.role==='user'?'user':c.source)+'<b>'+(m.role==='user'?t('me'):names[c.source])+'</b>'+(m.at?date(m.at,true):'')+'<button class="square" data-do="copy" data-idx="'+i+'" aria-label="'+t('reader.copyMessage')+'" title="'+t('reader.copyMessage')+'">'+icon('copy')+'</button></div><div class="markdown">'+preview(m.text,mark)+'</div></section>').join('')+'</div>'
 if(query){
  const matches=$('#body').querySelectorAll('mark')
  if(matches.length){
   let position=0
   const control=document.createElement('div')
   control.className='matches'
   control.innerHTML='<span></span><button class="square" aria-label="'+t('reader.prev')+'" title="'+t('reader.prev')+'">'+icon('back')+'</button><button class="square" aria-label="'+t('reader.next')+'" title="'+t('reader.next')+'">'+icon('back')+'</button>'
   $('.readerhead').append(control)
   function go(delta){
    matches[position].classList.remove('hit')
    position=(position+delta+matches.length)%matches.length
    matches[position].classList.add('hit')
    control.firstChild.textContent=t('reader.matches',{i:position+1,n:matches.length})
    matches[position].scrollIntoView({block:'center',inline:'nearest'})
   }
   control.children[1].onclick=()=>go(-1)
   control.children[2].onclick=()=>go(1)
   go(0)
  }
 }
}
function panel(title,content){
 modal.scrollTop=0
 modal.innerHTML='<h2 id="dialogTitle">'+title+'<button class="square close" data-do="close" aria-label="'+t('close')+'">'+icon('close')+'</button></h2>'+content
 if(!modal.open)modal.showModal()
 else modal.querySelector('.close').focus({preventScroll:true})
}
function geminiImport(){
 panel(t('gemini.importTitle'),`<div class="transfer gemini-options">
  <h3>${t('gemini.paste')}</h3>
  <p>${t('gemini.pasteBody')}</p>
  <button class="primary" id="pasteGemini">${icon('copy')}${t('gemini.pasteButton')}</button>
  <h3>${t('gemini.bulkTitle')}</h3>
  <p>${t('gemini.bulkBody',{guide:'<button class="tutorialLink" data-do="help" data-guide="gemini">'+t('gemini.guideLink')+'</button>'})}</p>
  <p>${t('gemini.bulkTakeout',{link:external('https://takeout.google.com/',t('gemini.takeout'))})}</p>
  <button class="secondary" data-do="choose" data-src="gemini">${icon('upload')}${t('gemini.choose')}</button>
 </div>`)
 $('#pasteGemini').onclick=geminiPaste
}
function geminiPaste(){
 panel(t('gemini.pasteTitle'),`<div class="transfer gemini-options">
  <p>${t('gemini.pasteNote')}</p>
  <div id="geminiRounds"></div>
  <button class="link" id="addRound">${icon('plus')}${t('gemini.addRound')}</button>
  <div id="transferStatus" role="status"></div>
  <footer><button class="secondary" data-do="close">${t('cancel')}</button><button class="primary" id="saveRounds">${t('gemini.importInto')}</button></footer>
 </div>`)
 const rounds=$('#geminiRounds')
 function addRound(){
  const group=document.createElement('fieldset')
  group.innerHTML='<legend>'+t('gemini.round',{n:rounds.childElementCount+1})+'</legend><label>'+t('me')+'<textarea rows="2" placeholder="'+t('gemini.question')+'"></textarea></label><label>Gemini<textarea rows="4" placeholder="'+t('gemini.answer')+'"></textarea></label>'
  rounds.append(group)
  group.querySelector('textarea').focus()
 }
 addRound()
 $('#addRound').onclick=addRound
 $('#saveRounds').onclick=async()=>{
  const messages=[]
  for(const group of rounds.children){
   const [question,answer]=group.querySelectorAll('textarea')
   if(!question.value.trim()&&!answer.value.trim()&&rounds.childElementCount>1)continue
   if(!question.value.trim()||!answer.value.trim()){
    $('#transferStatus').className='warning'
    $('#transferStatus').textContent=t('gemini.both')
    const missing=question.value.trim()?answer:question
    missing.focus()
    return
   }
   messages.push({role:'user',content:question.value.trim()},{role:'assistant',content:answer.value.trim()})
  }
  if(!messages.length){rounds.querySelector('textarea').focus();return}
  const bytes=new TextEncoder().encode(JSON.stringify(messages))
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  const id='paste-'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
  const time=Date.now()/1000
  const file=new File([JSON.stringify({conversations:[{id,create_time:time,update_time:time,messages}]})],'gemini-conversations.json')
  await processData('import','gemini',[file])
 }
}
function geminiExport(thread){
 const params=thread?{id:thread.id}:opt()
 const title=thread?esc(thread.title):t('gemini.scopeTitle',{n:total})
 panel(t('gemini.exportTitle'),`<div class="transfer gemini-options">
  <h3>${title}</h3>
  <p>${t('gemini.exportBody')}</p>
  <button class="primary" id="geminiZip">${icon('export')}${t('gemini.downloadZip')}</button>
  <div id="transferStatus" role="status"></div>
  <h3>${t('gemini.confirmTitle')}</h3>
  <p>${t('gemini.confirmBody',{link:external('https://gemini.google.com/import',t('gemini.importPage'))})}</p>
  <p>${t('gemini.limits',{link:external('https://support.google.com/gemini/answer/16868299#import_chat',t('gemini.googleNotes'))})}</p>
  ${thread?`<h3>${t('gemini.chatDirectly')}</h3>
  <p>${t('gemini.chatDirectlyBody')}</p>
  <div class="place-actions"><button class="secondary" id="copyGemini">${icon('copy')}${t('gemini.copyQA')}</button>
  ${windows?'':'<a href="googlegemini://newchat">'+t('gemini.openApp')+'</a>'}${external('https://gemini.google.com/app',t('gemini.web'))}</div>`:''}
  <footer><button class="secondary" id="geminiBack">${t('back')}</button><button class="primary" data-do="close">${t('done')}</button></footer>
 </div>`)
 $('#geminiBack').onclick=()=>thread?continueIn(thread):action($('#bulk'))
 $('#geminiZip').onclick=()=>transfer(t('gemini.building'),async()=>{
  const data=await request('export',{...params,format:'gemini'})
  download(data,t('file.geminiZip')+(thread?thread.id.slice(0,8):new Date().toLocaleDateString('sv-SE'))+'.zip')
  $('#transferStatus').textContent=t('gemini.zipReady')
 })
 if(thread)$('#copyGemini').onclick=()=>transfer('',async()=>{
  await navigator.clipboard.writeText(t('gemini.clipboard')+thread.title+'\n\n'+thread.notes.map(m=>(m.role==='user'?t('me'):names[thread.source])+'\n'+m.text).join('\n\n'))
  $('#copyGemini').textContent=t('gemini.qaCopied')
 })
}
function download(data,name){
 const a=document.createElement('a')
 a.download=name
 a.href=URL.createObjectURL(data)
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function openCodex(id,original=false){
 return transfer(t('session.openingCodex'),async()=>{
  await request('openCodex',{id,original})
  $('#transferStatus').textContent=original?t('session.codexOriginal'):t('session.codexNew',{terminal:t('session.continueTerminal')})
 })
}
function gravityExport(thread){
 const params=thread?{id:thread.id}:opt()
 panel(t('gravity.title'),`<div class="transfer gemini-options">
  <h3>${thread?esc(thread.title):t('bulk.title',{n:total})}</h3>
  <p>${t('gravity.body')}</p>
  ${thread?'<button class="primary" data-do="copyAll">'+icon('copy')+t('gemini.copyQA')+'</button>':''}
  <button class="secondary" id="gravityZip">${icon('export')}${t('gravity.zip')}</button>
  <div id="transferStatus" role="status"></div>
  <footer><button class="secondary" id="gravityBack">${t('back')}</button><button class="primary" data-do="close">${t('done')}</button></footer>
 </div>`)
 $('#gravityBack').onclick=()=>thread?continueIn(thread):action($('#bulk'))
 $('#gravityZip').onclick=()=>transfer(t('download.preparing'),async()=>{
  const data=await request('export',{...params,format:'antigravity'})
  download(data,'Antigravity-'+(thread?thread.id.slice(0,8):new Date().toLocaleDateString('sv-SE'))+'.zip')
  $('#transferStatus').textContent=t('download.ready')
 })
}
async function batchImport(){
 const rows=await request('candidates',opt())
 if(!modal.open)return
 const targets={codex:'Codex','claude-code':'Claude Code',zcode:'ZCode',workbuddy:'WorkBuddy'}
 let target='codex',groups=[],selected=new Set(),defaultFolder
 const folders=new Map()
 function choose(){
  panel(t('batch.title'),`<div class="transfer batch">
   <select id="destination" aria-label="${t('session.targets')}">${Object.entries(targets).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')}</select>
   <p>${t('batch.scope')}</p>
   <label><input type="checkbox" id="selectScope"> ${t('batch.all')}</label>
   <div class="batchRows"></div>
   <footer><span id="picked"></span><button class="primary" id="review">${t('batch.next')}</button></footer>
  </div>`)
  $('#destination').value=target
  $('#destination').onchange=e=>{target=e.target.value;selected.clear();render()}
  $('#review').onclick=review
  render()
 }
 function render(){
  const byProject=new Map()
  for(const row of rows){
   if(row.source===target)continue
   if(!byProject.has(row.project))byProject.set(row.project,[])
   byProject.get(row.project).push(row)
  }
  groups=[...byProject].map(([key,items])=>({key,items,name:key?items[0].category:t('batch.plain')}))
  $('.batchRows').innerHTML=groups.map(({name,items})=>`<details ${groups.length===1?'open':''}>
   <summary><input type="checkbox" aria-label="${esc(name)}"> ${esc(name)} · ${items.length}</summary>
   ${items.map(r=>`<label><input type="checkbox" value="${esc(r.id)}"><span>${esc(r.title)}<small>${names[r.source]} · ${esc(date(r.stamp))}</small></span></label>`).join('')}
  </details>`).join('')||t('batch.empty')
  const boxes=[...modal.querySelectorAll('.batchRows label input')]
  const summaries=[...modal.querySelectorAll('summary input')]
  function update(){
   for(const box of boxes)box.checked=selected.has(box.value)
   summaries.forEach((box,i)=>{
    const items=groups[i].items,n=items.filter(r=>selected.has(r.id)).length
    box.checked=n===items.length
    box.indeterminate=n>0&&!box.checked
   })
   $('#selectScope').checked=boxes.length>0&&selected.size===boxes.length
   $('#selectScope').indeterminate=selected.size>0&&selected.size<boxes.length
   $('#picked').textContent=t('batch.count',{n:selected.size,total:boxes.length})
   $('#review').disabled=!selected.size
  }
  function toggle(items,checked){
   for(const {id} of items)checked?selected.add(id):selected.delete(id)
   update()
  }
  $('#selectScope').onchange=e=>toggle(groups.flatMap(g=>g.items),e.target.checked)
  summaries.forEach((box,i)=>box.onchange=()=>toggle(groups[i].items,box.checked))
  for(const box of boxes)box.onchange=()=>toggle([{id:box.value}],box.checked)
  update()
 }
 function review(){
  const chosen=groups.map(g=>({...g,items:g.items.filter(r=>selected.has(r.id))})).filter(g=>g.items.length)
  panel(targets[target]+' · '+t('batch.start',{n:selected.size}),`<div class="transfer batch">
   <p>${t('session.body')} ${t('batch.skip')}</p>
   ${target==='codex'?'<p>'+t('batch.projects')+'</p>':''}
   <button class="secondary" id="defaultFolder">${t('batch.folder')}</button>
   <div class="file-path" id="defaultPath"></div>
   <div class="batchRows">${chosen.map(g=>`<section><button class="link">${t('session.chooseFolder')}</button>
    <strong>${esc(g.name)} · ${g.items.length}</strong><div class="file-path"></div></section>`).join('')}</div>
   <div id="transferStatus" role="status"></div>
   <footer><button class="secondary" id="previous">${t('batch.back')}</button><button class="primary" id="startBatch">${t('batch.start',{n:selected.size})}</button></footer>
  </div>`)
  const destination=g=>folders.get(g.key)||defaultFolder
  const sections=[...modal.querySelectorAll('.batchRows section')]
  function paths(){
   $('#defaultPath').textContent=defaultFolder?.folder||''
   sections.forEach((section,i)=>section.querySelector('div').textContent=destination(chosen[i])?.folder||'')
   $('#startBatch').disabled=!chosen.every(destination)
  }
  const pick=async group=>{
   await transfer(t('session.picking'),async()=>{
    const choice=await request('pickProject',{batch:true})
    $('#transferStatus').textContent=''
    if(!choice)return
    if(group)folders.set(group.key,choice)
    else defaultFolder=choice
   })
   paths()
  }
  $('#previous').onclick=choose
  $('#defaultFolder').onclick=()=>pick()
  sections.forEach((section,i)=>section.querySelector('button').onclick=()=>pick(chosen[i]))
  paths()
  $('#startBatch').onclick=()=>transfer(t('session.creating'),async()=>{
   const items=chosen.flatMap(g=>g.items.map(({id})=>({id,token:destination(g).token})))
   const results=[]
   for(let i=0;i<items.length;i+=50){
    $('#transferStatus').textContent=t('batch.progress',{n:i,total:items.length})
    results.push(...await request('createSessions',{target,items:items.slice(i,i+50)}))
   }
   const failed=results.filter(r=>r.error),skipped=results.filter(r=>r.skipped).length
   const titles=new Map(rows.map(r=>[r.id,r.title]))
   panel(targets[target],`<div class="transfer"><h3>${t('batch.result',{n:results.length-skipped-failed.length,skipped,failed:failed.length})}</h3>
    <p>${t(({codex:'session.codexSame','claude-code':'session.claudeOpen',zcode:'session.zcodeOpen',workbuddy:'session.workbuddyOpen'})[target])}</p>
    <div class="batchRows">${results.filter(r=>r.error||r.warning||r.command).map(r=>`<section>${target==='codex'&&r.sessionId?`<button class="link" data-resume="${esc(r.sessionId)}">${t('session.openCodex')}</button>`:''}${esc(titles.get(r.id))}<div class="warning">${esc(r.error||r.warning)}</div><code>${esc(r.command)}</code></section>`).join('')}</div>
    <div id="transferStatus" role="status"></div>
    <footer><button class="primary" data-do="close">${t('done')}</button></footer></div>`)
   for(const button of modal.querySelectorAll('[data-resume]'))button.onclick=()=>openCodex(button.dataset.resume)
  })
 }
 choose()
}

function continueIn(thread){
 const targets={codex:'Codex App / CLI','claude-code':'Claude Code',zcode:'ZCode',workbuddy:'WorkBuddy',antigravity:'Antigravity',gemini:'Gemini App'}
 let projectChoice,target='codex'
 panel(t('session.title'),`<div class="transfer">
  <h3>${esc(thread.title)}</h3>
  <p>${names[thread.source]} · ${t('reader.messages',{n:thread.notes.length})}</p>
  ${thread.source==='codex'?`<button class="secondary" id="openOriginal">${icon('external')}${t('session.openOriginal')}</button>
  <h3>${t('session.copyTitle')}</h3>`:''}
  <div class="session-target" role="group" aria-label="${t('session.targets')}">
   ${Object.entries(targets).map(([id,name])=>`<button data-target="${id}" aria-pressed="${id===target}">${name}</button>`).join('')}
  </div>
  <div id="projectPath"></div>
  <p>${t('session.body')}</p>
  <div id="transferStatus" role="status"></div>
  <footer>
   <button class="primary" id="chooseProject">${icon('folder')}${t('session.chooseFolder')}</button>
   <button class="primary" id="createSession" hidden>${t('session.create')}</button>
  </footer>
 </div>`)
 if($('#openOriginal'))$('#openOriginal').onclick=()=>openCodex(thread.id,true)
 const choose=$('#chooseProject'),create=$('#createSession')
 const buttons=modal.querySelectorAll('[data-target]')
 for(const button of buttons)button.onclick=()=>{
  if(button.dataset.target==='antigravity')return gravityExport(thread)
  if(button.dataset.target==='gemini')return geminiExport(thread)
  target=button.dataset.target
  for(const b of buttons)b.setAttribute('aria-pressed',String(b===button))
  $('#transferStatus').textContent=''
 }
 choose.onclick=()=>transfer(t('session.picking'),async()=>{
  const picked=await request('pickProject')
  $('#transferStatus').textContent=''
  if(!picked)return
  projectChoice=picked
  $('#projectPath').innerHTML=describePath(t('session.projectFolder'),picked.folder)
  choose.className='secondary'
  choose.textContent=t('session.rechoose')
  create.hidden=false
 })
 create.onclick=()=>transfer(t('session.creating'),async()=>{
  const result=await request('createSession',{id:thread.id,target,token:projectChoice.token})
  // ZCode and WorkBuddy list the copy in their own apps; only Codex and Claude Code resume from a terminal command.
  const codex=target==='codex',terminal=!!result.command
  panel(t('session.created',{name:codex?'Codex':targets[target]}),`<div class="transfer">
   ${result.warning?'<p>'+esc(result.warning)+'</p>':''}
   ${describePath(t('session.projectFolder'),result.cwd)}
   <p>${codex?t('session.codexSame'):target==='claude-code'?t('session.claudeOpen'):target==='zcode'?t('session.zcodeOpen'):t('session.workbuddyOpen')}</p>
   ${codex?'<button class="primary" id="openCodex">'+icon('external')+t('session.openCodex')+'</button>':''}
   ${terminal?describePath(t('session.terminalCommand'),result.command):''}
   <details><summary>${t('session.showFile')}</summary><div class="file-path">${esc(result.file)}</div></details>
   <div id="transferStatus" role="status"></div>
   <footer>${terminal?`<button class="secondary" id="copyResume">${icon('copy')}${t('session.copyCommand')}</button>
    <button class="${codex?'secondary':'primary'}" id="launchSession">${icon('external')}${t('session.continueTerminal')}</button>`:`<button class="primary" data-do="close">${t('done')}</button>`}</footer>
  </div>`)
  if(codex)$('#openCodex').onclick=()=>openCodex(result.id)
  if(!terminal)return
  $('#copyResume').onclick=()=>transfer('',async()=>{
   await navigator.clipboard.writeText(result.command)
   $('#transferStatus').textContent=t('session.commandCopied')
  })
  $('#launchSession').onclick=()=>transfer(t('session.openingTerminal'),async()=>{
   await request('launchSession',{id:result.id})
   $('#transferStatus').textContent=t('session.terminalOpened',{name:codex?'Codex':targets[target]})
  })
 })
}
function migration(){
 const c=state.counts
 panel(t('migration.title'),`<div class="transfer">
  <h3>${t('migration.exportTitle')}</h3>
  <p>${t('migration.exportBody',{stored:c.stored,stars:c.stars,projects:state.projects.length})}</p>
  <button class="primary" id="makeBackup">${icon('export')}${t('migration.export')}</button>
  <h3>${t('migration.restoreTitle')}</h3>
  <p>${t('migration.restoreBody')}</p>
  <button class="secondary" id="loadBackup">${icon('folder')}${t('migration.chooseBackup')}</button>
  <div id="transferStatus" role="status"></div>
 </div>`)
 $('#makeBackup').onclick=()=>transfer(t('migration.packing'),async()=>{
  const data=await request('backup')
  download(data,t('file.backup')+new Date().toLocaleDateString('sv-SE')+'.shiye')
  $('#transferStatus').textContent=t('migration.backupReady')
 })
 $('#loadBackup').onclick=()=>$('#backupPicker').click()
}
async function transfer(message,task){
 if(switching)return
 switching=true
 const status=$('#transferStatus')
 status.className=''
 status.textContent=message
 const controls=modal.querySelectorAll('button')
 controls.forEach(b=>b.disabled=true)
 try{await task()}
 catch(e){status.className='warning';status.textContent=e.message}
 finally{switching=false;controls.forEach(b=>b.disabled=false)}
}
$('#backupPicker').onchange=e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(!file||!modal.open||!$('#transferStatus'))return
 transfer(t('migration.checking'),async()=>{
  const data=await request('inspect',{},file)
  const current=state.counts.stored
  panel(t('migration.confirmTitle'),`<div class="transfer">
   <h3>${esc(file.name)}</h3>
   <p>${t('migration.backupTime',{date:date(data.created,true)})}</p>
   <dl><dt>${t('migration.conversations')}</dt><dd>${t('unit.records',{n:data.stored-data.aux})}</dd><dt>${t('migration.aux')}</dt><dd>${t('unit.records',{n:data.aux})}</dd>
   <dt>${t('migration.favorites')}</dt><dd>${t('unit.records',{n:data.stars})}</dd><dt>${t('migration.projects')}</dt><dd>${t('unit.projects',{n:data.projects})}</dd>
   <dt>${t('migration.autoSync')}</dt><dd>${data.auto?t('migration.on'):t('migration.off')}</dd></dl>
   <p>${current?t('migration.replaceBody',{n:current}):t('migration.freshBody')}${data.auto?t('migration.autoNote'):''}</p>
   <div id="transferStatus" role="status"></div>
   <footer><button class="secondary" data-do="migration">${t('cancel')}</button><button class="primary" id="restoreBackup">${current?t('migration.replace'):t('migration.confirm')}</button></footer>
  </div>`)
  $('#restoreBackup').onclick=()=>transfer(t('migration.restoring'),async()=>{
   const result=await request('restore',{digest:data.digest},file)
   clearTimeout(timer);source=bucket=project=query=input.value=active='';star=order=false
   currentViewReset()
   panel(t('migration.doneTitle'),'<div class="transfer"><p>'+t('migration.doneBody',{stored:result.stored,stars:result.stars,projects:result.projects})+'</p>'+
    (result.previous?describePath(t('migration.previous'),result.previous):'')+
    '<footer><button class="primary" data-do="close">'+t('migration.view')+'</button></footer></div>')
   try{await refresh()}catch{window.location.reload()}
  })
 })
}
function currentViewReset(){
 version++;readVersion++;current=null;rows=[];reader.replaceChildren();list.replaceChildren()
 document.body.classList.remove('reading','menu')
}
function describePath(label,path){
 return '<div class="place-label">'+label+'</div><div class="file-path" dir="ltr">'+esc(path)+'</div>'
}
let switching=false
async function settings(success=''){
 const place=await request('storage')
 const available=place.available&&!!state
 const location=describePath(t('settings.location'),place.file)+
  (available?'<div class="place-actions"><button class="secondary" id="reveal">'+icon('folder')+t(windows?'settings.openFolder':'settings.reveal')+'</button><button class="link" id="change">'+t('settings.change')+'</button></div>':
  '<button class="secondary" id="retry">'+t('settings.reconnect')+'</button>')+
  '<div id="storage-note" role="status"></div>'
 const controls=available?`<label class="setting"><div>${t('settings.auto')}<span>${t('settings.autoHint')}</span></div><input type="checkbox" id="auto" ${state.auto?'checked':''}></label>
  <div class="setting"><div>${t('settings.existing')}<span>${t('settings.existingHint')}</span></div><button class="secondary" data-do="existing">${t('settings.import')}</button></div>
  <button class="link" data-do="migration">${t('nav.migration')}</button><button class="link" data-do="help">${t('welcome.guide')}</button>`:''
 panel(t('settings.title'),'<div class="location">'+location+'</div>'+controls)
 const note=$('#storage-note')
 if(!available){
  note.textContent=t('settings.unavailable')
  note.className='warning'
  $('#retry').onclick=()=>window.location.reload()
  return
 }
 const info=t('settings.info',{n:state.counts.stored})
 note.textContent=success||info
 const change=$('#change')
 $('#reveal').onclick=async()=>{
  try{await request('reveal')}catch(e){note.textContent=e.message;note.className='warning'}
 }
 change.onclick=async()=>{
  change.disabled=true
  note.textContent=t('settings.pickFolder')
  note.className=''
  try{
   const choice=await request('pick')
   if(!modal.open||!note.isConnected)return
   if(choice)confirmLocation(choice)
   else note.textContent=info
  }catch(e){note.className='warning';note.textContent=e.message}
  finally{change.disabled=false}
 }
 $('#auto').onchange=async e=>{
  try{await request('auto',{value:e.target.checked});state.auto=e.target.checked;nav();modal.close();toast(state.auto?t('settings.autoOn'):t('settings.autoOff'))}
  catch(err){e.target.checked=!e.target.checked;modal.close();fail(err)}
 }
}
function confirmLocation(choice){
 panel(t('settings.changeTitle'),describePath(t('settings.current'),choice.from)+describePath(t('settings.new'),choice.file)+
 '<p class="hint">'+t('settings.moveBody')+'</p>'+
 '<p class="hint">'+t('settings.moveHint')+'</p>'+
 '<div id="storage-note" role="status"></div><footer><button class="secondary" data-do="settings">'+t('cancel')+'</button><button class="primary" id="move">'+t('settings.confirmChange')+'</button></footer>')
 $('#move').onclick=async()=>{
  const note=$('#storage-note')
  switching=true
  modal.querySelectorAll('button').forEach(b=>b.disabled=true)
  note.textContent=t('settings.moving')
  try{
   const {n}=await request('move',{id:choice.id})
   await settings(t('settings.moved',{n}))
  }catch(e){
   note.className='warning';note.textContent=e.message
   modal.querySelectorAll('button:not(#move)').forEach(b=>b.disabled=false)
   $('#move').hidden=true
   $('dialog footer button').textContent=t('settings.back')
  }finally{switching=false}
 }
}
modal.oncancel=e=>{if(switching)e.preventDefault()}
async function processData(action,src,files=[]){
 if(busy)return
 modal.close();busy=true;document.body.classList.add('busy')
 document.querySelectorAll('[data-do=sync],[data-do=geminiImport],[data-do=choose],[data-do=add],[data-do=migration],[data-do=settings],[data-do=location]').forEach(b=>b.disabled=true)
 try{
  const summary={updated:0,added:0,failed:0,same:0}
  let error
  for(const [i,file] of (files.length?files:[null]).entries()){
   toast(action==='sync'?t('process.syncing'):file?t('process.importing',{name:names[src],i:i+1,n:files.length}):t('process.importingLibrary'),'loading')
   try{const s=await request(action,{source:src},file);for(const k in summary)summary[k]+=s[k]}
   catch(e){error=e;summary.failed++}
  }
  if(!summary.updated&&!summary.added&&!summary.same&&error){
   if(action==='import'||action==='sync'){importNotice(src,error.message);return}
   throw error
  }
  // The sidebar sync leaves any local tool in view; a sync started from a tool's own entry opens that tool.
  if(action!=='sync'||!(local.includes(source)&&(src==='codex'||src===source))){
   query=input.value='';source=src||'';star=false;bucket=project='';active='';document.body.classList.remove('reading')
  }
  await refresh()
  if(action==='sync'){
   if(summary.failed||state.syncReport?.report?.warning){$('#toast').hidden=true;syncReport();return}
   toast(summary.added||summary.updated?t('process.syncDone',{added:summary.added,updated:summary.updated}):t('process.syncLatest'))
   return
  }
  if(action==='import'&&summary.failed){
   importNotice(src,t('process.importPartial',{added:summary.added,updated:summary.updated,failed:summary.failed}));return
  }
  toast((summary.added||summary.updated?t('sync.changed',{added:summary.added,updated:summary.updated}):t('process.latest'))+(summary.failed?t('process.failedSuffix',{n:summary.failed}):''),summary.failed?'error':'')
 }finally{
  busy=false;document.body.classList.remove('busy')
  if(modal.open&&modal.querySelector('.guide [data-do=bulk]'))modal.querySelector('.guide [data-do=bulk]').disabled=!total
  document.querySelectorAll('[data-do=sync],[data-do=geminiImport],[data-do=choose],[data-do=add],[data-do=migration],[data-do=settings],[data-do=location]').forEach(b=>b.disabled=false)
 }
}
let fileSource
$('#picker').onchange=e=>{const files=[...e.target.files];e.target.value='';if(files.length)processData('import',fileSource,files).catch(fail)}
// No dialog can be open while the sidebar button is reachable, so the chrome, list and reader cover everything.
async function switchLanguage(){
 const next=getLanguage()==='zh'?'en':'zh'
 await request('lang',{lang:next})
 setLanguage(next)
 applyStatic()
 panels.redraw()
 await refresh()
}
async function action(b){
 const task=b.dataset.do
 if(!state&&!['menu','close','settings','location','lang'].includes(task)){toast(t('process.opening'));return}
 if(task!=='menu')document.body.classList.remove('menu')
 switch(task){
 case 'menu':document.body.classList.toggle('menu');break
 case 'close':modal.close();break
 case 'back':document.body.classList.remove('reading');break
 case 'open':await openThread(b.dataset.id);break
 case 'scope':{
  panels.reveal('list')
  clearTimeout(timer)
  const scope=b.dataset.scope||''
  project=scope.startsWith('p-')?scope.slice(2):''
  bucket=project?'project':Object.hasOwn(labels(),scope)?scope:''
  star=scope==='stars';source=bucket||star?'':scope
  active='';query=input.value='';current=null;readVersion++;reader.replaceChildren()
  document.body.classList.remove('reading');await refresh();break
 }
 case 'report':syncReport();break
 case 'sort':order=!order;active='';await refresh();break
 case 'more':await refresh(true);break
 case 'clear':query=input.value='';await refresh();input.focus();break
 case 'add':panel(t('add.title'),'<p class="hint">'+t('add.hint')+'</p>'+choices());break
 case 'sync':await processData('sync',b.dataset.src||'codex');break
 case 'existing':await processData('existing');break
 case 'migration':migration();break
 case 'location':case 'settings':await settings();break
 case 'help':showGuide(b.dataset.guide||source,b.closest('.guideTopics'));break
 case 'geminiImport':geminiImport();break
 case 'gravityExport':gravityExport();break
 case 'geminiExport':geminiExport();break
 case 'choose':fileSource=b.dataset.src;$('#picker').accept=fileSource==='antigravity'?'.zip,.jsonl':'.zip,.json';$('#picker').click();break
 case 'lang':await switchLanguage();break
 case 'favorite':{
  const id=current.id,was=current.star,scroll=$('#body').scrollTop
  await request('star',{id});await refresh()
  if(current?.id===id)$('#body').scrollTop=scroll
  toast(was?t('reader.unfavorited'):t('reader.favorited'));break
 }
 case 'continueIn':continueIn(current);break
 case 'copyPath':await navigator.clipboard.writeText(b.dataset.path);toast(t('copy.pathCopied'));break
 case 'copy':case 'copyAll':
  await navigator.clipboard.writeText(task==='copy'?current.notes[Number(b.dataset.idx)].text:current.title+'\n\n'+current.notes.map(m=>(m.role==='user'?t('me'):names[current.source])+'\n'+m.text).join('\n\n'))
  toast(t('copied'));break
 case 'batch':await batchImport();break
 case 'bulk':panel(t('header.bulk'),'<button class="primary" data-do="batch">'+t('batch.title')+'</button><h3>'+t('bulk.title',{n:total})+'</h3>'+'<p class="hint">'+t('bulk.body',{migration:t('nav.migration')})+'</p><button class="link" data-do="help" data-guide="export">'+t('bulk.guide')+'</button><button class="secondary" data-do="gravityExport">'+t('gravity.title')+'</button><button class="secondary" data-do="geminiExport">'+t('bulk.toGemini')+'</button><footer><button class="secondary" data-do="close">'+t('cancel')+'</button><button class="primary" data-do="download">'+t('bulk.download')+'</button></footer>');break
 case 'download':case 'single':{
  modal.close();toast(t('download.preparing'),'loading')
  const single=task==='single'
  const name=single?current.title.slice(0,50).replace(/[\\/:*?"<>|]/g,'-')+'.md':t('file.conversations')
  download(await request('export',single?{id:current.id}:opt()),name)
  toast(t('download.ready'));break
 }
 }
}
window.addEventListener('unhandledrejection',e=>fail(e.reason))
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b)action(b).catch(fail)})
modal.onclick=e=>{if(!switching&&e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}}
input.oninput=e=>{if(e.isComposing)return;clearTimeout(timer);timer=setTimeout(()=>{query=input.value.trim();panels.reveal('list');active='';document.body.classList.remove('reading');refresh().catch(fail)},220)}
input.oncompositionend=()=>input.oninput({})
document.onkeydown=e=>{
 if(modal.open)return
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();input.focus();input.select()}
 if(e.key==='Escape')document.body.classList.remove('menu','reading')
}
setInterval(async()=>{
 if(!busy&&!modal.open&&state?.auto&&!document.hidden){
  try{const latest=await request('status')
   if(latest.last!==state.synced){
    const scroll=$('#body')?.scrollTop, previous=current?.id
    await refresh()
    if(previous && current?.id===previous && scroll!=null)$('#body').scrollTop=scroll
   }}catch{}
 }
},60000)
refresh().catch(e=>{list.innerHTML='<div class="nohit">'+esc(e.message)+'<br><button class="secondary" data-do="location">'+t('nav.location')+'</button></div>';fail(e)})
