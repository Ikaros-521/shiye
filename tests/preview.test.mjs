import {test} from 'node:test'
import assert from 'node:assert/strict'
import {preview,excerpt,highlighter} from '../src/ui/preview.mjs'
import {setLanguage} from '../src/ui/i18n.mjs'

// These assertions check rendered markup, not localization; pin the English labels.
setLanguage('en')

test('Pipe tables keep columns, alignment, empty cells, breaks and inline markup',()=>{
 const html=preview([
  '| 品名 | 规格 | 数量 |','|:---|:---:|---:|',
  '| **餐椅** | 木材 \\| 金属<br/>软垫 | 8 |',
  '| `a | b` | | 21 |'
 ].join('\n'))
 assert.match(html,/<table>/)
 assert.equal(html.match(/<th /g).length,3)
 assert.equal(html.match(/<td /g).length,6)
 assert.match(html,/<td class="align-left"><strong>餐椅<\/strong>/)
 assert.match(html,/<td class="align-center">木材 \| 金属<br>\n软垫/)
 assert.match(html,/<code>a \| b<\/code>/)
 assert.match(html,/<td class="align-right">21<\/td>/)
 assert.doesNotMatch(html,/style=/)
 assert.match(preview('名称 | 数量\n--- | ---\n甲 | 12'),/<td>12<\/td>/)
})

test('Chinese emphasis, nested lists, tasks, quotes and literal code stay distinct',()=>{
 const html=preview('## 清单\n\n**注意：**请确认**“包装”**后再发货\n\n3. 项目\n   - [x] 核对\n   - [ ] 预约\n\n> ~~暂缓~~ *恢复*\n\n---\n\n~~~html\n<b>**内容**</b>\n~~~')
 for(const part of ['<h2>清单</h2>','<strong>注意：</strong>请确认<strong>“包装”</strong>','<ol start="3">','<ul>','disabled aria-label="Task state" checked','<blockquote>','<s>暂缓</s>','<em>恢复</em>','<hr>','<code>&lt;b&gt;**内容**&lt;/b&gt;'])assert.ok(html.includes(part),part)
 assert.match(preview('`<br>` 和 `**内容**`'),/<code>&lt;br&gt;<\/code> 和 <code>\*\*内容\*\*<\/code>/)
})

test('Highlights touch text and code without changing tags, links or HTML escapes',()=>{
 const html=preview('[a+b](https://example.com/a+b) **a+b** `a+b`\n\n~~~\na+b\n~~~',highlighter('a+b'))
 assert.equal(html.match(/<mark>a\+b<\/mark>/g).length,4)
 assert.match(html,/href="https:\/\/example.com\/a\+b"/)
 assert.match(html,/rel="noopener noreferrer"/)
 assert.match(preview('a < 2 & 3',highlighter('<')),/<mark>&lt;<\/mark>/)
})

test('No active HTML or automatic external image requests from archived messages',()=>{
 const html=preview('<img src="x"> <br onclick="x"> <script>invalid</script>\n\n![样图](https://example.com/image) [打开](javascript:invalid) [本地](file:///private/test)')
 assert.doesNotMatch(html,/<(?:img|script|br|a)\b/)
 assert.match(html,/\[Image\] · 样图/)
 assert.match(html,/&lt;script&gt;/)
})

test('List excerpts show plain text and preserve searches for hidden destinations',()=>{
 assert.equal(excerpt('### 标题\n\n**结论**\n\n产品|数量\n---|---\n甲|30'),'标题 结论 产品 数量 甲 30')
 assert.equal(excerpt('[详情](https://example.com)'),'详情')
 assert.match(excerpt('[详情](https://example.com)','example'),/example/)
})

test('Archive links handle omitted labels, whitespace, escaped delimiters and titles',()=>{
 const data=[
  ['[参考]\\(https://example.org/abc\\)','https://example.org/abc','参考'],
  ['[详情]\\(https://example.org/path)','https://example.org/path','详情'],
  ['[**链接**] (https://example.org/a b(1))','https://example.org/a%20b(1)','<strong>链接</strong>'],
  ['[](https://example.org/page)','https://example.org/page','https://example.org/page'],
  ['[链接](https://example.org/a_(b) "来源")','https://example.org/a_(b)','链接'],
  ['[网站](www.example.org)','https://www.example.org','网站']
 ]
 for(const [source,url,label] of data){
  const html=preview(source)
  assert.ok(html.includes('href="'+url+'"'),html)
  assert.ok(html.includes('>'+label+'</a>'),html)
 }
 const code=preview('`[原样](https://example.org)`')
 assert.doesNotMatch(code,/<a /)
})

test('Archive file links become copy controls, without local file access',()=>{
 for(const dest of ['/Users/a/项目 资料/清单(1).md:42','./test/readme.md#L2','C:\\docs\\文档 资料.txt','sandbox:/mnt/data/演示.pdf','file:///tmp/a.txt']){
  const html=preview('[文档]('+dest+')',highlighter('文档'))
  assert.match(html,/data-do="copyPath"/)
  assert.ok(html.includes('data-path="'+dest+'"'),html)
  assert.match(html,/<mark>文档<\/mark>/)
  assert.doesNotMatch(html,/href=/)
 }
 assert.doesNotMatch(preview('[坏链接]\\(javascript:invalid\\) [不执行](data:text/plain,123)'),/<a |<button /)
 assert.doesNotMatch(preview('[文件](<./abc%22%20id%3D%22test>)'),/ id="test/)
 assert.equal(excerpt('[文件](/tmp/示例 1.md)'),'文件')
})
