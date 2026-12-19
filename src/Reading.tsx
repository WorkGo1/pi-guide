import {useEffect,useState,useRef} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,Bookmark,Check,Clock3,WrapText,Copy,ExternalLink,FileCode2,FlaskConical,Maximize2,NotebookPen,Search,SquareTerminal,Route} from 'lucide-react'
import hljs from 'highlight.js/lib/core'
import ts from 'highlight.js/lib/languages/typescript'
import {useBook,chapter,toggle,Modal} from './main'
import {parts,partOf,source,lessons,num,timing,routes,labNames,link,type Ref,type FileKey} from './book'
import {terms} from './terms'
import {pairings,original} from './pairings'
import {Leaf,Outline,BookNote} from './Page'
import {experiments} from './tasks'
hljs.registerLanguage('ts',ts)
declare global {interface Window{piOffline?:Record<string,string>}}
const cache=new Map<FileKey,Promise<string[]>>()
export function sourceLines(file:FileKey){
 if(!cache.has(file)){
  const embedded=window.piOffline?.[file]
  const data=embedded?Promise.resolve(embedded):fetch('./source/'+file+'.txt').then(r=>{if(!r.ok)throw Error();return r.text()})
  cache.set(file,data.then(s=>s.trimEnd().split(/\r?\n/)))
 }
 return cache.get(file)!
}
function useLines(file:FileKey){
 const [data,set]=useState<{key:FileKey,lines:string[]}>()
 useEffect(()=>{
 let alive=true
 sourceLines(file).then(lines=>{if(alive)set({key:file,lines})}).catch(()=>{cache.delete(file);if(alive)set({key:file,lines:[]})})
 return ()=>{alive=false}
 },[file])
 return data?.key===file?data.lines:undefined
}
export function Code({range,full=false}:{range:Ref,full?:boolean}){
 const [file,start,end]=range
 const lines=useLines(file)
 const {open}=useBook()
 const [copied,set]=useState(false)
 const [wrap,setWrap]=useState(()=>window.innerWidth<760||!full)
 const [pos,jump]=useState(start)
 const [q,search]=useState('')
 const matches=q?lines?.flatMap((v,i)=>v.toLowerCase().includes(q.toLowerCase())?[i+1]:[])||[]:[]
 const next=()=>jump(matches.find(n=>n>pos)||matches[0]||pos)
 const prev=()=>jump(matches.findLast(n=>n<pos)||matches.at(-1)||pos)
 const from=full?Math.max(1,pos-55):start
 const to=full?Math.min(lines?.length||0,pos+95):end
 const snippet=lines?.slice(from-1,to)||[]
 const block=useRef<HTMLPreElement>(null)
 const common=Math.min(...snippet.filter(x=>x.trim()).map(s=>s.length-s.trimStart().length))
 useEffect(()=>{
   const el=block.current
   const row=el?.querySelector<HTMLElement>('[data-current="true"]')
   if(full&&el&&row){el.scrollTop=row.offsetTop-60;el.scrollLeft=0}
 },[pos,lines,full,wrap])
 async function copy(){
   try {await navigator.clipboard.writeText(snippet.join('\n'));set(true);setTimeout(()=>set(false),1500)}
   catch {const r=document.createRange();r.selectNodeContents(block.current!);window.getSelection()?.removeAllRanges();window.getSelection()?.addRange(r)}
 }
 return <div className="code">
 <div className="code-header"><FileCode2/><b title={source.files[file]}>{full?source.files[file]:source.files[file].split('/').pop()}</b><span>L{start}–{end}</span>
 <button className="icon" title="自动换行" aria-pressed={wrap} onClick={()=>setWrap(!wrap)}><WrapText/></button>
 <button className="icon" title={copied?'已复制':'复制代码'} onClick={copy}>{copied?<Check/>:<Copy/>}</button>
 {!full&&<button className="icon" title="展开源码上下文" onClick={()=>open(range)}><Maximize2/></button>}
 <a className="icon" href={link(range)} title="在 GitHub 打开" target="_blank" rel="noreferrer"><ExternalLink/></a></div>
 {full&&<div className="code-control"><input type="search" placeholder="文件内查找" value={q} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')next()}}/>
 <small>{q?matches.length+' 处':''}</small><button className="icon" disabled={!matches.length} onClick={prev} title="上一处"><ArrowLeft/></button><button className="icon" disabled={!matches.length} onClick={next} title="下一处"><ArrowRight/></button>
 <form onSubmit={e=>{e.preventDefault();jump(Number(new FormData(e.currentTarget).get('line')))}}><label>行号 <input type="number" name="line" required min={1} max={lines?.length||1} placeholder={String(pos)}/></label><button>跳转</button></form></div>}
 {!lines?<div className="loading">正在读取本地源码…</div>:!lines.length?<div className="loading">读取失败，可通过右上角链接查看 GitHub 原文。</div>:
 <pre ref={block} className={wrap?'wrapped':''} tabIndex={0}>{snippet.map((line,i)=><div key={from+i} data-line={i+from} data-current={i+from===pos} className={full&&((i+from>=start&&i+from<=end)||matches.includes(i+from))?'focus-line':''}><code dangerouslySetInnerHTML={{__html:hljs.highlight(line.slice(full?0:common),{language:'ts'}).value||' '}}/></div>)}</pre>}
 {full&&<div className="code-bottom"><button disabled={from<=1} onClick={()=>jump(Math.max(1,from-50))}>前一段</button><span>{from} – {to} / {lines?.length||0} 行</span><button disabled={to>=(lines?.length||0)} onClick={()=>jump(to+1)}>后一段</button></div>}
 </div>
}
export function CodeDialog({range}:{range:Ref}){return <Modal wide><Code range={range} full/></Modal>}
function Prose({text}:{text:string}){
 const pieces=text.split(/(\^[^^]+\^)/g)
 return <>{pieces.map((s,i)=>s.startsWith('^')?<code key={i}>{s.slice(1,-1)}</code>:s)}</>
}
export function Reader({id}:{id:number}){
 const {prefs,update,open,persisted}=useBook()
 const l=lessons[id-1],p=partOf(id),saved=prefs.saved.includes(id),finished=prefs.done.includes(id)
 const route=routes[prefs.route],index=route.list.indexOf(id),inside=index>=0
 const before=inside?route.list[index-1]:id-1,after=inside?route.list[index+1]:id===24?0:id+1
 const [question,options,answer,reason]=l.quiz
 const picked=prefs.answers[id]
 const note=prefs.notes[id]
 const [notes,setNotes]=useState(Boolean(note))
 const related=terms.filter(t=>t[3]===id)
 const [ch,line,refTitle,caption,essay,example]=pairings[id-1]
 const titles=[...l.steps.map(s=>s[0]),caption,'练习与笔记']
 return <Leaf outline={<Outline titles={titles}><BookNote ch={ch} line={line} title={refTitle}/>
  <a className="margin-link" href={'#/practice/'+example}><FlaskConical/>实验 {example}　{experiments[example-1].title}</a>
  {related.length>0&&<div className="related"><strong>相关术语</strong>{related.map(t=><a key={t[0]} href={'#/terms/'+terms.indexOf(t)}>{t[0]}<ArrowUpRight/></a>)}</div>}
 </Outline>}>
 <div className="folio"><a href="#/">第{'一二三四五六'[p]}章　{parts[p][0]}</a><em/>{num(id)} 节</div>
 <div className="article-head"><h1>{l.title}</h1><button className="icon" title={saved?'取消收藏':'收藏章节'} aria-pressed={saved} onClick={()=>update({saved:toggle(prefs.saved,id)})}><Bookmark fill={saved?'currentColor':'none'}/></button></div>
 <div className="byline"><Clock3/>{timing(id)} 分钟<i/><a href={source.repo+'/tree/'+source.commit} target="_blank" rel="noreferrer">Pi · {source.commit.slice(0,8)} <ArrowUpRight/></a><i/><button onClick={()=>open('routes')}><Route/>{inside?route.name:'切换路线'}</button></div>
 <p className="lead"><Prose text={l.lead}/></p>
 {(id<=2||prefs.route===0)&&<details className="primer"><summary>第一次读 TypeScript？展开语法速查</summary>
 <p><code>interface</code> 描述一个对象需要哪些字段。<code>id: string</code> 表示编号是字符串，<code>items: Message[]</code> 表示消息数组，<code>label?</code> 表示字段可省略。</p>
 <p><code>A | B</code> 表示两种类型均可接受。检查 <code>message.role</code> 后，就能确定接下来适用哪组字段。</p>
 <p><code>async</code> 函数返回 Promise。<code>await</code> 暂停当前函数，等结果准备好再继续。<code>for await</code> 按顺序等待并处理一串异步到达的数据。</p>
 <p><code>hook?.()</code> 只在钩子存在时调用。<code>a ?? b</code> 表示 a 为 null 或 undefined 时使用 b。<code>[...a, ...b]</code> 把两个数组的元素依次放入一个新数组。</p>
 <p>试着先圈出函数的参数和返回值，再找第一个 await 和提前 return 的条件。读完一次正常执行后，再跟进失败分支。</p>
 </details>}
 
 {l.steps.map(([title,intro,range,analysis],i)=><section key={title}>
 <h2 className="anchor" id={'sec'+i}>{title}</h2><p><Prose text={intro}/></p><Code range={range}/><p><Prose text={analysis}/></p>
 </section>)}
 {id===24&&<a className="primary" href={window.piOffline?'data:text/plain;charset=utf-8,'+encodeURIComponent(window.piOffline.mini):'./examples/mini-agent.mjs'} download="mini-agent.mjs"><SquareTerminal/>下载示例 · mini-agent.mjs</a>}
 <p><Prose text={l.deep}/></p>
 <h2 className="anchor" id={'sec'+(titles.length-2)}>{caption}</h2>
 <p>{essay}</p>
 <div className="further">
 <a href={original(ch,line)} target="_blank" rel="noreferrer"><ExternalLink/>原书第 {ch} 章　{refTitle}</a>
 <a href={'#/practice/'+example}><FlaskConical/>实践 {example}　{experiments[example-1].title}<ArrowRight/></a>
 {l.lab!==undefined&&<a href={'#/lab/'+l.lab}><FileCode2/>演示　{labNames[l.lab]}<ArrowRight/></a>}
 </div>
 <h2 className="anchor" id={'sec'+(titles.length-1)}>练习与笔记</h2><p><Prose text={l.task}/></p>
 <details><summary>参考解法</summary><p><Prose text={l.solution}/></p></details>
 <h3>自测</h3>
 <p>{question}</p>
 <div className="answers">{options.map((name,n)=><button key={n} onClick={()=>update({answers:{...prefs.answers,[id]:n}})} className={picked===n?(n===answer?'right':'wrong'):''}><b>{'ABC'[n]}</b>{name}</button>)}</div>
 {picked!==undefined&&<p role="status" className="feedback">{picked===answer?'正确。':'这项不符合源码。'}<Prose text={reason}/></p>}
 <div className="note"><button onClick={()=>setNotes(!notes)}><NotebookPen/>读书笔记{note&&<small>{persisted?'已保存到本机':'仅当前页面有效'}</small>}</button>
 {notes&&<textarea aria-label="读书笔记" rows={4} placeholder="写下你的理解或待验证的问题…" value={note||''} onChange={e=>{const data={...prefs.notes};if(e.target.value)data[id]=e.target.value;else delete data[id];update({notes:data})}}/>}</div>
 <div className="chapter-foot"><button className={finished?'secondary':'primary'} aria-pressed={finished} onClick={()=>update({done:toggle(prefs.done,id)})}><Check/>{finished?'已完成 · 撤销':'标记为已学完'}</button></div>
 <div className="turn-page"><a href={before?chapter(before):'#/'}><small><ArrowLeft/>{before?'上一节':'返回'}</small>{before?lessons[before-1].title:'导读'}</a><a href={after?chapter(after):'#/progress'}><small>{after?'下一节':'读完本路线'}<ArrowRight/></small>{after?lessons[after-1].title:'查看进度'}</a></div>
 </Leaf>
}
const packages=[
 ['coding-agent','应用层','命令行、运行模式、会话和扩展，把通用 Agent 组合成编码助手。'],
 ['agent','执行层','驱动多轮请求、工具调度、消息队列和状态更新。在 test 中可找到可复现的例子。'],
 ['ai','模型层','定义消息、模型接口和异步流，为各服务商提供统一入口。'],
 ['tui','界面层','把组件输出转换为终端上的变化行。'],
 ['durable','持久化运行时','独立的持久化会话和任务运行时。可与 CLI 的 SessionManager 对照阅读。']
]
export function SourceMap({file}:{file:string}){
 const {open}=useBook()
 const keys=Object.keys(source.files) as FileKey[]
 const chosen=keys.includes(file as FileKey)?file as FileKey:'loop'
 const [range,set]=useState<Ref|null>(null)
 const hits=lessons.flatMap((l,i)=>l.steps.filter(s=>s[2][0]===chosen).map(s=>({ref:s[2],title:s[0],id:i+1})))
 const selected=range?.[0]===chosen?range:hits[0]?.ref||[chosen,1,1] as Ref
 return <div className="inner"><h1>源码索引</h1>
 <p>从包到文件，再定位到章节引用。已收录 {keys.length} 个原始文件，基于 <a className="blue" href={source.repo+'/tree/'+source.commit} target="_blank" rel="noreferrer">{source.commit.slice(0,8)} ↗</a>。</p>
 <div className="map-layout"><div className="packages">
 {packages.map(([key,title,desc])=>{
 const group=keys.filter(k=>source.files[k].startsWith(key+'/'))
 return <details key={key+chosen} open={group.includes(chosen)}><summary>{key} <small>{title}</small></summary><p>{desc}</p>
 {group.map(k=><a className={k===chosen?'selected':''} key={k} href={'#/map/'+k} title={source.files[k]} onClick={()=>set(null)}><FileCode2/>{source.files[k].split('/').pop()}</a>)}</details>
 })}</div>
 <div className="map-display"><div className="source-jumps">{hits.map(({ref,title,id})=><button key={title+id} aria-pressed={ref===selected} onClick={()=>set(ref)}>L{ref[1]} · {title}</button>)}</div>
 <Code key={selected.join()} range={selected} full/>
 <div className="source-summary"><button onClick={()=>open(selected)}><Maximize2/>放大阅读</button>{hits.filter(hit=>hit.ref===selected).map(({id})=><a key={id} href={chapter(id)}>回到 {num(id)} {lessons[id-1].title} <ArrowRight/></a>)}</div></div></div>
 <details className="extras"><summary>继续探索仓库里的其他模块</summary><p>本书聚焦 Coding Agent 的运行路径。以下是可以继续对照的独立目录。</p>{['chord','telemetry','codemode','env','evals','mcp','schema'].map(p=><a className="blue" key={p} href={source.repo+'/tree/'+source.commit+'/packages/'+p} target="_blank" rel="noreferrer">{p} ↗　</a>)}</details></div>
}
export function Dictionary({term}:{term:string}){
 const [q,set]=useState('')
 const list=terms.filter(t=>t.join(' ').toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>a[0].localeCompare(b[0]))
 if(term&&terms[+term])list.unshift(...list.splice(list.indexOf(terms[+term]),list.includes(terms[+term])?1:0))
 return <div className="inner"><h1>术语表</h1><p>共 {terms.length} 个词条。点击节号可回到相关代码。</p>
 <div className="filter"><Search/><input aria-label="筛选术语" placeholder="按中文或英文筛选…" value={q} onChange={e=>set(e.target.value)}/></div>
 <div className="definitions">{list.map(([en,zh,desc,id])=><section key={en} className={term&&en===terms[+term]?.[0]?'highlight':''}><h3>{en} <span>{zh}</span></h3><p>{desc}</p><a href={chapter(id)}>{num(id)} {lessons[id-1].title}<ArrowRight/></a></section>)}{!list.length&&<p>没有找到匹配的术语。</p>}</div></div>
}
