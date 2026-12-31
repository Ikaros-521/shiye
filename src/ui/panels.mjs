// The navigation becomes a drawer on tablets. Phones keep the existing list/detail flow.
import {t} from './i18n.mjs'
const clamp=(n,min,max)=>Math.min(max,Math.max(min,Math.round(n)))
export function dimensions(width,prefs){
 const desktop=width>945,split=width>725
 const nav=desktop&&!prefs.hideNav
 const list=split&&!prefs.hideList
 const reader=split&&(!prefs.hideReader||!list)
 const navMax=Math.min(460,width-(list&&reader?600:520))
 const navWidth=nav?clamp(prefs.nav||(width<=1090?190:clamp(width*.172,220,260)),190,navMax):0
 const listMax=Math.min(800,width-navWidth-340)
 const listWidth=clamp(prefs.list||clamp(width*.27,300,420),260,listMax)
 return {desktop,split,nav,list,reader,navMax,navWidth,listMax,listWidth}
}

export function setupPanels(request,toast){
 const root=document.body
 const group=document.querySelector('.panels')
 const buttons=[...group.querySelectorAll('button')]
 const dividers=[...document.querySelectorAll('.divider')]
 let prefs={},drag=null,changed=false,empty=false,layout
 const fields={nav:'hideNav',list:'hideList',reader:'hideReader'}
 function draw(){
  layout=dimensions(window.innerWidth,prefs)
  const {desktop,split,nav,list,reader,navWidth,listWidth}=layout
  root.style.setProperty('--nav-width',navWidth+'px')
  root.style.setProperty('--list-width',listWidth+'px')
  root.classList.toggle('nav-off',desktop&&!nav)
  root.classList.toggle('list-off',split&&!list&&!empty)
  root.classList.toggle('reader-off',split&&!reader&&!empty)
  if(desktop)root.classList.remove('menu')
  group.hidden=!split||(!desktop&&empty)
  for(const b of buttons){
   const pane=b.dataset.pane
   b.hidden=pane==='nav'?!desktop:empty
   b.title=t(layout[pane]?'panels.collapse':'panels.expand',{label:t('panels.'+pane)})
   b.setAttribute('aria-label',b.title)
   b.setAttribute('aria-expanded',String(layout[pane]))
  }
  for(const bar of dividers){
   const key=bar.dataset.resize
   bar.hidden=key==='nav'?!nav:empty||!list||!reader
   if(bar.hidden)continue
   bar.setAttribute('aria-valuemax',layout[key+'Max'])
   bar.setAttribute('aria-valuenow',layout[key+'Width'])
   bar.setAttribute('aria-valuetext',t('panels.pixels',{n:layout[key+'Width']}))
  }
 }
 function save(){
  changed=true
  request('layout',{layout:prefs}).catch(()=>toast(t('panels.unsaved'),'error'))
 }
 function toggle(key){
  const field=fields[key]
  prefs[field]=!prefs[field]
  if(key==='reader'&&prefs.hideReader)prefs.hideList=false
  if(key==='list'&&prefs.hideList)prefs.hideReader=false
  draw()
  save()
 }
 for(const b of buttons)b.onclick=()=>toggle(b.dataset.pane)
 for(const bar of dividers){
  const key=bar.dataset.resize
  const resize=width=>{
   prefs[key]=clamp(width,Number(bar.getAttribute('aria-valuemin')),layout[key+'Max'])
   draw()
  }
  bar.onpointerdown=e=>{
   if(e.button!==0||drag)return
   e.preventDefault()
   bar.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,width:layout[key+'Width'],original:prefs[key]}
   root.classList.add('resizing')
   bar.classList.add('moving')
  }
  bar.onpointermove=e=>{
   if(drag?.id===e.pointerId)resize(drag.width+e.clientX-drag.x)
  }
  bar.onlostpointercapture=e=>{
   if(drag?.id!==e.pointerId)return
   if(drag.original!==prefs[key])save()
   drag=null
   root.classList.remove('resizing')
   bar.classList.remove('moving')
  }
  bar.ondblclick=()=>{delete prefs[key];draw();save()}
  bar.onkeydown=e=>{
   const step=e.shiftKey?48:12
   if(e.key==='Enter'){toggle(key);group.querySelector('[data-pane="'+key+'"]').focus();return}
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')resize(layout[key+'Width']+(e.key==='ArrowRight'?step:-step))
   else if(e.key==='Home')resize(0)
   else if(e.key==='End')resize(Infinity)
   else return
   e.preventDefault()
   save()
  }
 }
 window.addEventListener('resize',draw)
 draw()
 request('layout').then(data=>{
  if(!changed&&!drag&&data){prefs=data;draw()}
 }).catch(()=>{})
 return {
  setEmpty(value){empty=value;draw()},
  redraw:draw,
  reveal(key){if(layout.split&&prefs[fields[key]])toggle(key)}
 }
}
