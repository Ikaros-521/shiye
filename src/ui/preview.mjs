import markdownIt from './markdown-it.mjs'
import {t} from './i18n.mjs'

// Archive messages are untrusted. Keep HTML disabled, including inside tables.
const md=markdownIt({html:false,breaks:true,linkify:true})
md.linkify.set({fuzzyLink:false,fuzzyEmail:false})
function isWeb(url){
 if(!/^https?:\/\//i.test(url))return false
 try{return !!new URL(url).hostname}catch{return false}
}
// Local references in Codex/Gemini transcripts are never navigation targets.
md.validateLink=url=>isWeb(url)||/^(?:file:\/|sandbox:\/|[a-z]:(?:\/|%5c))/i.test(url)||!(/^[a-z][\w+.-]*:/i.test(url))

// Let standard Markdown handle balanced destinations, titles and references first.
// Some exports escape the outer parentheses or leave spaces in a file name.
md.inline.ruler.after('link','archive_link',(state,silent)=>{
 const {src,pos,posMax}=state
 if(src[pos]!=='['||state.linkLevel)return false
 const end=md.helpers.parseLinkLabel(state,pos,true)
 if(end<0||end>=posMax-1)return false
 let start=end+1
 while(start<posMax&&/[ \t]/.test(src[start]))start++
 const wrapped=src[start]==='\\'
 if(wrapped)start++
 if(start>=posMax||src[start]!=='(')return false
 start++
 let stop=start,depth=1
 for(;stop<posMax&&stop-start<8192;stop++){
  const c=src[stop]
  if(c==='\n')return false
  if(!wrapped&&c==='\\'&&/[()]/.test(src[stop+1])){stop++;continue}
  if(c==='(')depth++
  if(c===')'&&--depth===0)break
 }
 if(depth)return false
 let dest=src.slice(start,stop).trim()
 if(wrapped&&dest.endsWith('\\'))dest=dest.slice(0,-1)
 if(dest.startsWith('<')&&dest.endsWith('>'))dest=dest.slice(1,-1)
 dest=dest.replace(/[ \t]+(?:"[^"]*"|'[^']*')$/,'').replace(/\\([()])/g,'$1')
 if(!dest||/[<>\u0000-\u001f]/.test(dest))return false
 const href=md.normalizeLink(dest)
 if(!md.validateLink(href))return false
 if(!silent){
  state.pos=pos+1
  state.posMax=end
  state.push('link_open','a',1).attrSet('href',href)
  state.linkLevel++
  md.inline.tokenize(state)
  state.linkLevel--
  state.push('link_close','a',-1)
  state.posMax=posMax
 }
 state.pos=stop+1
 return true
})

md.core.ruler.after('linkify','archive_destinations',({tokens,Token})=>{
 for(const block of tokens){
  if(block.type!=='inline')continue
  const parts=block.children
  for(let i=0;i<parts.length;i++){
   const open=parts[i]
   if(open.type!=='link_open')continue
   let end=i+1
   while(end<parts.length&&parts[end].type!=='link_close')end++
   if(end===parts.length)break
   let href=open.attrGet('href')||''
   if(/^www\.[\w.-]+\./i.test(href))href='https://'+href
   if(href.startsWith('//'))href='https:'+href
   const display=md.normalizeLinkText(href)
   if(isWeb(href))open.attrSet('href',href)
   else{
    open.type='path_open'
    open.content=display
    parts[end].type='path_close'
    parts[end].content=display
   }
   if(end===i+1){
    const label=new Token('text','',0)
    label.content=display||'[]()'
    parts.splice(end++,0,label)
   }
   i=end
  }
 }
})
const rules=md.renderer.rules
const escape=md.utils.escapeHtml

// Search only rendered text, never markup, URLs or other HTML attributes.
export function highlighter(query){
 if(!query)return escape
 const rx=new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi')
 return text=>{
  let html='',offset=0
  for(const m of text.matchAll(rx)){
   html+=escape(text.slice(offset,m.index))+'<mark>'+escape(m[0])+'</mark>'
   offset=m.index+m[0].length
  }
  return html+escape(text.slice(offset))
 }
}
rules.text=(tokens,i,options,env)=>env.mark(tokens[i].content)
rules.code_inline=(tokens,i,options,env)=>'<code>'+env.mark(tokens[i].content)+'</code>'
rules.fence=rules.code_block=(tokens,i,options,env)=>{
 const {info,content}=tokens[i]
 const lang=info.trim().split(/\s+/,1)[0]
 const label=/^[\w.+#-]{1,32}$/.test(lang)?'<span class="language">'+escape(lang)+'</span>':''
 return '<pre>'+label+'<code>'+env.mark(content)+'</code></pre>\n'
}
rules.path_open=(tokens,i)=>{
 const path=escape(tokens[i].content)
 return path?'<button type="button" class="path-ref" data-do="copyPath" data-path="'+path+'" title="'+t('preview.copyPath')+' · '+path+'">':''
}
rules.path_close=(tokens,i)=>tokens[i].content?'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v13h2"/></svg></button>':''
rules.link_open=(tokens,i,options,env,self)=>{
 tokens[i].attrSet('target','_blank')
 tokens[i].attrSet('rel','noopener noreferrer')
 return self.renderToken(tokens,i,options)
}
// Do not request remote images when opening or searching a saved conversation.
rules.image=(tokens,i,options,env,self)=>{
 const alt=self.renderInlineAsText(tokens[i].children,options,env)
 return '<span class="image-alt">'+t('image')+(alt?' · '+env.mark(alt):'')+'</span>'
}
md.inline.ruler.before('html_inline','line_break',(state,silent)=>{
 if(state.src[state.pos]!=='<')return false
 const br=/^<br[ \t]*(?:\/[ \t]*)?>/i.exec(state.src.slice(state.pos,state.posMax))
 if(!br)return false
 if(!silent)state.push('hardbreak','br',0)
 state.pos+=br[0].length
 return true
})

// Allow Chinese punctuation beside bold delimiters, as in **注意：**请保存.
md.inline.ruler.before('emphasis','cjk_bold',(state,silent)=>{
 if(silent||!state.src.startsWith('**',state.pos)||state.src[state.pos+2]==='*')return false
 const before=state.src[state.pos-1]||'',after=state.src[state.pos+2]||''
 const open=/\p{Script=Han}/u.test(before)&&/[“‘《【（「『]/.test(after)
 const close=/[”’》】）」』，。！？：；、:!?]/.test(before)&&/\p{Script=Han}/u.test(after)
 if(!open&&!close)return false
 for(let i=0;i<2;i++){
  state.push('text','',0).content='*'
  state.delimiters.push({marker:42,length:2,token:state.tokens.length-1,end:-1,open,close})
 }
 state.pos+=2
 return true
})

// A literal pipe in inline code (e.g. `a | b`) can shift columns and drop
// the last value. Recover only when the new row exactly fits the header.
md.core.ruler.before('inline','code_pipes',({src,tokens})=>{
 if(!src.includes('`'))return
 let lines
 for(let i=0;i<tokens.length;i++){
  if(tokens[i].type!=='tr_open'||tokens[i+1]?.type!=='td_open')continue
  lines??=src.split('\n')
  const line=lines[tokens[i].map[0]].trim().replace(/^(?:>\s*)+/,'')
  if(!line.includes('`'))continue
  const cells=[]
  let codePipe=false,ticks=0,start=line.startsWith('|')?1:0
  for(const {0:part,index} of line.matchAll(/`+|\\\||\|/g)){
   if(part[0]==='`')ticks=ticks===part.length?0:ticks||part.length
   if(part==='|'&&ticks)codePipe=true
   if(part!=='|'||ticks||index<start)continue
   cells.push(line.slice(start,index))
   start=index+1
  }
  if(start<line.length)cells.push(line.slice(start))
  if(!codePipe||ticks)continue
  const columns=[]
  for(let k=i+1;tokens[k].type!=='tr_close';k++){
   if(tokens[k].type==='inline')columns.push(tokens[k])
  }
  if(cells.length!==columns.length)continue
  for(let j=0;j<cells.length;j++)columns[j].content=cells[j].trim().replaceAll('\\|','|')
 }
})

rules.table_open=()=>'<div class="table-scroll" tabindex="0" role="region" aria-label="'+t('preview.table')+'"><table>\n'
rules.table_close=()=>'</table></div>\n'
// The local service blocks inline styles. Translate alignment into CSS classes.
rules.th_open=rules.td_open=(tokens,i)=>{
 const token=tokens[i],align=token.attrGet('style')?.split(':')[1]
 const cls=['left','center','right'].includes(align)?' class="align-'+align+'"':''
 return token.tag==='th'?'<th scope="col"'+cls+'>':'<td'+cls+'>'
}

md.core.ruler.after('inline','task_boxes',({tokens,Token})=>{
 for(let i=2;i<tokens.length;i++){
  if(tokens[i].type!=='inline'||tokens[i-1].type!=='paragraph_open'||tokens[i-2].type!=='list_item_open')continue
  const parts=tokens[i].children,first=parts[0]
  const match=first?.type==='text'&&/^\[([ xX])\][ \t]+/.exec(first.content)
  if(!match)continue
  first.content=first.content.slice(match[0].length)
  const box=new Token('task_box','input',0)
  box.checked=match[1]!==' '
  parts.unshift(box)
  tokens[i-2].attrSet('class','task')
 }
})
rules.task_box=(tokens,i)=>'<input type="checkbox" disabled aria-label="'+t('preview.task')+'"'+(tokens[i].checked?' checked':'')+'> '

export function preview(text,mark=escape){
 try{return md.render(text,{mark})}
 catch{return '<p class="plain">'+mark(text)+'</p>'}
}

// List rows get a short slice of source, never a fragment of rendered HTML.
export function excerpt(source,query=''){
 const raw=source.replace(/\s+/g,' ').trim()
 try{
  const parts=[]
  for(const token of md.parse(source,{})){
   if(token.type==='inline')parts.push(md.renderer.renderInlineAsText(token.children,md.options,{}))
   else if(token.type==='fence'||token.type==='code_block')parts.push(token.content)
  }
  const text=parts.join(' ').replace(/\s+/g,' ').trim()
  if(query&&!text.toLowerCase().includes(query.toLowerCase()))return raw
  return text||raw
 }catch{return raw}
}
