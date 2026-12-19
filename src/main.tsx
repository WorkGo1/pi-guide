import React, {useEffect,useState,useRef,createContext,useContext} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowRight,Download,Upload,BookOpen,Bookmark,Check,ChevronDown,ChevronRight,ChevronsDownUp,ChevronsUpDown,Compass,FileCode2,Menu,Moon,Route,Search,Sun,X,GraduationCap,FlaskConical,TextSearch,NotebookPen,Trash2} from 'lucide-react'
import {parts,lessons,no,num,partOf,source,unit,timing,minutes,routes,labNames,labLinks,type Ref} from './book'
import {terms} from './terms'
import {Preface,Harness,Companion,introduction,contents} from './Preface'
import {StyleDialog} from './Page'
import {Practice} from './Practice'
import {experiments} from './tasks'
import {pages,readings,pairings} from './pairings'
import {PanelLeftClose,PanelLeftOpen,BookMarked,BookText} from 'lucide-react'
import {Code,Reader,CodeDialog,SourceMap,Dictionary,sourceLines} from './Reading'
import {Lab} from './Labs'
import './style.css'
import './paper.css'

export type Overlay='search'|'routes'|'type'|Ref|null
import {type Prefs,defaults,storageKey,backup,mergeBackup} from './records'
function readPrefs(){
 try{return {...defaults,...JSON.parse(localStorage.getItem(storageKey)||'{}')} as Prefs}catch{return defaults}
}
type State={prefs:Prefs,update:(patch:Partial<Prefs>)=>void,open:(target:Overlay)=>void,persisted:boolean}
const Store=createContext<State>(null!)
export const useBook=()=>useContext(Store)
export const toggle=(list:number[],n:number)=>list.includes(n)?list.filter(x=>x!==n):[...list,n]
export const chapter=(i:number)=>'#/read/'+i
function Github(){
 return <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path d="M12 .7a11.7 11.7 0 0 0-3.7 22.8c.58.11.8-.24.8-.56v-2.18c-3.26.72-3.95-1.38-3.95-1.38-.53-1.36-1.3-1.72-1.3-1.72-1.07-.73.08-.72.08-.72 1.17.09 1.79 1.21 1.79 1.21 1.05 1.8 2.74 1.28 3.41.98.1-.76.41-1.28.75-1.58-2.61-.29-5.35-1.3-5.35-5.78 0-1.28.46-2.33 1.21-3.15-.12-.3-.52-1.49.11-3.1 0 0 .99-.31 3.22 1.2a11.1 11.1 0 0 1 5.87 0c2.23-1.51 3.21-1.2 3.21-1.2.64 1.61.24 2.8.12 3.1.76.82 1.21 1.87 1.21 3.15 0 4.5-2.75 5.48-5.36 5.77.42.36.79 1.08.79 2.17v3.21c0 .32.21.68.8.56A11.7 11.7 0 0 0 12 .7Z"/></svg>
}
const nav=[['','正文'],['book','原书对读'],['practice','动手实践'],['map','源码索引'],['terms','术语表']]
function Navigation({page}:{page:string}){
 return <nav>{nav.map(([url,name])=><a key={name} href={'#/'+url} className={page===url?'active':''}>{name}</a>)}</nav>
}
function Sidebar({page,id,onClose}:{page:string,id:number,onClose:()=>void}){
 const {prefs,open}=useBook()
 const [expanded,set]=useState([0,1])
 const scrollRef=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(id)set(arr=>arr.includes(partOf(id))?arr:[...arr,partOf(id)])},[id])
 useEffect(()=>{
   const el=scrollRef.current?.querySelector('.selected')
   if(el) el.scrollIntoView({block:'nearest'})
 },[id,page,expanded])
 return <aside className="sidebar" aria-label="全书目录">
   <div className="side-scroll" ref={scrollRef} onClick={e=>{if((e.target as HTMLElement).closest('a'))onClose()}}>
   <div className="mobile"><Navigation page={page}/></div>
   <div className="toc-head">目录<button className="icon" title={expanded.length?'全部收起':'全部展开'} onClick={()=>set(expanded.length?[]:[0,1,2,3,4,5])}>{expanded.length?<ChevronsDownUp/>:<ChevronsUpDown/>}</button></div>
   <a className={'s-row '+(page===''&&!id?'selected':'')} href="#/"><BookOpen/>导读</a>
   <a className={'s-row '+(page==='harness'?'selected':'')} href="#/harness"><Route/>搭建一个 Harness</a>
   <div className="all-parts">
   {parts.map(([title],p)=><section className="group" key={p}>
    <button className="group-title" onClick={()=>set(toggle(expanded,p))} aria-expanded={expanded.includes(p)}><span>第{'一二三四五六'[p]}章</span>{title}<ChevronDown/></button>
    {expanded.includes(p)&&<div className="group-list">{unit(p).map(i=><a key={i} href={chapter(i)} className={id===i?'selected':''} aria-current={id===i?'page':undefined}><span>{num(i)}</span>{lessons[i-1].title}{prefs.done.includes(i)&&<Check/>}</a>)}</div>}
   </section>)}
   </div>
   <a className={'s-row '+(page==='practice'?'selected':'')} href="#/practice"><FlaskConical/>实践与实验</a>
   <a className={'s-row '+(page==='saved'?'selected':'')} href="#/saved"><BookMarked/>书签与笔记</a>
   <button className="s-row" onClick={()=>{onClose();open('routes')}}><Compass/>阅读顺序</button>
   </div>
   <a className="progress" href="#/progress" onClick={onClose}><div><span>阅读进度</span><small><b>{prefs.done.length}</b> / {lessons.length} 节</small></div><div className="track"><div style={{width:prefs.done.length/lessons.length*100+'%'}}/></div></a>
 </aside>
}
const traceSteps:[string,string,string,number,Ref][]=[
 ['提交输入','一条问题进入会话','用户希望 Pi 读完 README.md 后告诉他项目名。在打印模式下，这段代码会依次把输入交给 session.prompt。',3,['print',137,143]],
 ['启动循环','把消息交给运行循环','Agent 提供消息、上下文、配置、事件回调、中止信号和模型函数。后面的工作由同一套循环协调。',5,['agent',450,459]],
 ['请求模型','模型开始生成响应','循环等待助手完成一次响应。它可以直接回答，也可以用 toolCall 内容块请求读取 README.md。',6,['loop',250,254]],
 ['执行工具','宿主读取 README.md','找到工具并校验参数后，宿主才真正调用 execute。模型只负责描述意图，工具负责访问相应资源。',13,['loop',834,843]],
 ['写回结果','文件内容进入下一轮','本例中 read 成功返回，循环将结果加入上下文。下一次请求带上这些内容，助手于是可以根据文件回答。',4,['loop',280,286]]
]
export function Walkthrough(){
 const [step,select]=useState(0)
 const [,title,detail,id,ref]=traceSteps[step]
 return <section className="walk"><div className="section-head"><h2>一次调用的源码路径</h2><a className="blue" href="#/lab/0">逐步演示 <ArrowRight/></a></div>
 <div className="trace-tabs">{traceSteps.map(([label],i)=><button key={i} aria-pressed={step===i} onClick={()=>select(i)}><span>{no(i+1)}</span>{label}</button>)}</div>
 <div className="trace-panel"><div><h3>{title}</h3><p>{detail}</p><a className="blue" href={chapter(id)}>阅读 {num(id)} · {lessons[id-1].title} <ArrowRight/></a></div><Code key={step} range={ref}/></div>
 </section>
}
function BackupControls(){
 const {prefs,update}=useBook()
 const input=useRef<HTMLInputElement>(null)
 const [message,set]=useState('')
 function download(){
  const blob=new Blob([backup(prefs)],{type:'application/json'})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='Pi学习记录-'+new Date().toISOString().slice(0,10)+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 async function loadFile(file?:File){
  if(!file)return
  try{
   const merged=mergeBackup(prefs,await file.text())
   update(merged)
   set('已合并进度、收藏、笔记和答题记录。')
  }catch{set('无法导入。请选择从本站导出的学习记录 JSON 文件。')}
 }
 return <details className="extras"><summary>备份与迁移学习记录</summary>
 <p>网页版与离线版各自保存数据。换浏览器或版本时，可以导出 JSON 文件再导入。导入会合并进度和收藏，追加不同的笔记，并优先保留本机答案。文件包含笔记原文，请自行保管。</p>
 <div className="actions"><button className="secondary" onClick={download}><Download/>导出记录</button>
 <button className="secondary" onClick={()=>input.current?.click()}><Upload/>导入记录</button></div>
 <input ref={input} type="file" accept=".json,application/json" hidden onChange={ev=>{loadFile(ev.currentTarget.files?.[0]);ev.currentTarget.value=''}}/>
 {message&&<p role="status">{message}</p>}</details>
}
function ProgressPage({saved}:{saved:boolean}){
 const {prefs,update,open}=useBook()
 const mode=routes[prefs.route]
 const [filter,setFilter]=useState(0)
 const ids=saved?filter?Object.keys(prefs.notes).map(Number):prefs.saved:mode.list
 return <div className="inner"><h1>{saved?'书签与笔记':'阅读进度'}</h1>
 {saved?<div className="tabs">{['收藏章节','读书笔记'].map((n,i)=><button key={n} onClick={()=>setFilter(i)} aria-pressed={i===filter}>{n} {i?Object.keys(prefs.notes).length:prefs.saved.length}</button>)}</div>:
 <><p>已学完 {prefs.done.length} / 24 节，答对 {lessons.filter((l,i)=>l.quiz[2]===prefs.answers[i+1]).length} 道自测题。阅读记录保存在本机浏览器中。</p>
 <BackupControls/><div className="section-head"><h2>{mode.name}</h2><button className="secondary" onClick={()=>open('routes')}><Route/>切换顺序</button></div></>}
 {!ids.length&&<div className="empty">{filter?<NotebookPen/>:<Bookmark/>}{filter?'在章节末尾记下想法，笔记会保存在这里。':'点击章节标题旁的书签，即可在这里找到它。'}<a href="#/" className="secondary">返回导读</a></div>}
 {ids.map(i=><div className="row-link" key={i}><a href={chapter(i)}><span>{num(i)}</span><div>{lessons[i-1].title}{saved&&filter===1&&<p>{prefs.notes[i]}</p>}</div></a>{prefs.done.includes(i)&&<Check/>}
 {saved&&!filter?<button title="取消收藏" className="icon" onClick={()=>update({saved:toggle(prefs.saved,i)})}><Trash2/></button>:<small>{timing(i)} 分钟</small>}</div>)}
 </div>
}
export function Modal({children,wide=false}:{children:React.ReactNode,wide?:boolean}){
 const {open}=useBook()
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   const modal=ref.current!
   modal.showModal()
   modal.querySelector('input')?.focus()
   return ()=>modal.close()
 },[])
 return <dialog ref={ref} className={wide?'wide':''} onCancel={()=>open(null)} onClick={e=>{if(e.target===ref.current)open(null)}}><div className="modal-content"><button className="icon close" title="关闭" onClick={()=>open(null)}><X/></button>{children}</div></dialog>
}
function RouteSelector(){
 const {prefs,update,open}=useBook()
 const [choice,set]=useState(prefs.route)
 const route=routes[choice]
 const pending=route.list.filter(n=>!prefs.done.includes(n))
 return <Modal><div className="route-modal"><h2>选择阅读顺序</h2><p>各路线共享阅读进度，可随时切换。</p>
 <div className="choices">{routes.map((r,i)=><button key={i} aria-pressed={choice===i} onClick={()=>set(i)}><GraduationCap/><span><b>{r.name}</b><small>{r.list.length} 节 · {minutes(r.list)} 分钟</small></span>{choice===i&&<Check/>}</button>)}</div>
 <p>{route.desc}</p><div className="itinerary">{route.list.map(i=><a key={i} href={chapter(i)} onClick={()=>{update({route:choice});open(null)}}>{num(i)}　{lessons[i-1].title}{prefs.done.includes(i)?<Check/>:<ChevronRight/>}</a>)}</div>
 <div className="actions"><button className="secondary" onClick={()=>{update({route:choice});open(null)}}>保存路线</button>
 <a className="primary" href={chapter(pending[0]||route.list[0])} onClick={()=>{update({route:choice});open(null)}}>{pending.length?'开始阅读':'重新阅读'}<ArrowRight/></a></div>
 </div></Modal>
}
function SearchDialog(){
 const {open}=useBook()
 const [q,set]=useState('')
 const [selected,pick]=useState(0)
 const keyword=q.trim().toLowerCase()
 const [symbols,found]=useState<{label:string,context:string,url:string,extra:string,Icon:typeof FileCode2,range?:Ref}[]>([])
 useEffect(()=>{
   found([])
   if(!/^[a-z_$][\w$]{2,}$/i.test(keyword))return
   let active=true
   const timer=setTimeout(async()=>{
    const byFile=await Promise.all((Object.keys(source.files) as Ref[0][]).map(async key=>{
      const lines=await sourceLines(key).catch(()=>[])
      return lines.flatMap((line,i)=>{
        const declaration=line.match(/^\s*(?:(?:private|protected|public|export|static|abstract|async|override|readonly|default)\s+)*(?:(?:class|function\*?|type|interface|enum|const)\s+([\w$]+)|([\w$]+)\s*(?:<[^>]+>)?\([^)]*\)\s*:)/)
        const name=declaration?.[1]||declaration?.[2]
        if(!name?.toLowerCase().includes(keyword))return []
        return [{label:name,context:source.files[key].split('/').pop()!+' L'+(i+1),url:key+'-'+i,extra:'',Icon:FileCode2,range:[key,i+1,Math.min(lines.length,i+12)] as Ref}]
      })
    }))
    if(active)found(byFile.flat().sort((a,b)=>a.label.length-b.label.length).slice(0,18))
   },140)
   return ()=>{active=false;clearTimeout(timer)}
 },[keyword])
 const all=[
 ...[{label:'导读',url:'#/',extra:introduction.join(' ')},{label:'搭建一个 Harness',url:'#/harness',extra:contents.join(' ')+' 上下文管理 工具接口 约束 验证 纠正'}].map(x=>({...x,context:'读本',Icon:BookOpen})),
 ...experiments.map((t,i)=>({label:t.title,context:'实验 '+(i+1),url:'#/practice/'+(i+1),extra:JSON.stringify(t),Icon:FlaskConical})),
 ...readings.map((r,i)=>({label:'原书第 '+(i+1)+' 章 · '+pages[i],context:'对读',url:'#/book/'+(i+1),extra:JSON.stringify(r),Icon:BookText})),
 ...lessons.map((l,i)=>({label:num(i+1)+'　'+l.title,context:parts[partOf(i+1)][0],url:chapter(i+1),extra:JSON.stringify([l,pairings[i]]),Icon:BookOpen})),
 ...terms.map(([name,zh,desc],i)=>({label:name+' · '+zh,context:'术语',url:'#/terms/'+i,extra:desc,Icon:TextSearch})),
 ...labNames.map((label,i)=>({label,context:'原理演示',url:'#/lab/'+i,extra:lessons[labLinks[i]-1].flow.join(' '),Icon:FlaskConical})),
 ...Object.entries(source.files).map(([key,path])=>({label:path.split('/').pop()!,context:'源码文件',url:'#/map/'+key,extra:path,Icon:FileCode2}))
 ]
 const results:typeof symbols=keyword?[...symbols,...all.filter(r=>(r.label+' '+r.extra+' '+r.context).toLowerCase().includes(keyword)).sort((a,b)=>Number(b.label.toLowerCase().includes(keyword))-Number(a.label.toLowerCase().includes(keyword)))]:all.slice(0,6)
 useEffect(()=>{document.querySelector('.results .selected')?.scrollIntoView({block:'nearest'})},[selected])
 return <Modal><div className="searchbox"><Search/><input aria-label="搜索" placeholder="搜索章节、术语、文件或函数名…" value={q} onChange={e=>{set(e.target.value);pick(0)}} onKeyDown={e=>{
 if(!results.length)return
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();pick((selected+(e.key==='ArrowDown'?1:-1)+results.length)%results.length)}
 if(e.key==='Enter'){const hit=results[selected]||results[0];if(hit.range)open(hit.range);else{location.hash=hit.url;open(null)}}
 }}/></div>
 <div className="results"><small>{keyword?'找到 '+results.length+' 条结果':'从这里开始'}</small>{!results.length&&<p>没有匹配结果，试试「循环」或 toolCall。</p>}{results.map(({label,context,url,Icon,range},i)=><a onClick={ev=>{if(range)ev.preventDefault();open(range||null)}} key={url} href={range?'#/map/'+range[0]:url} className={selected===i?'selected':''}><Icon/>{label}<small>{context}</small></a>)}</div>
 </Modal>
}
function App(){
 const [hash,go]=useState(location.hash)
 const [prefs,save]=useState(readPrefs)
 const [persisted,setPersisted]=useState(true)
 const [overlay,open]=useState<Overlay>(null)
 const [drawer,show]=useState(false)
 const [hidden,hide]=useState(false)
 const update=(patch:Partial<Prefs>)=>save(s=>({...s,...patch}))
 const [,key='',arg='']=hash.split('/')
 const id=key==='read'&&lessons[+arg-1]?+arg:0
 const page=id?'':key
 const navPage=['progress','saved','harness'].includes(page)?'':page==='lab'?'practice':page
 useEffect(()=>{
 const refresh=()=>{go(location.hash);open(null);show(false)}
 const keys=(e:KeyboardEvent)=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open('search')}
 if(e.key==='Escape')show(false)
 }
 window.addEventListener('hashchange',refresh);window.addEventListener('keydown',keys)
 return ()=>{window.removeEventListener('hashchange',refresh);window.removeEventListener('keydown',keys)}
 },[])
 useEffect(()=>{
 try{localStorage.setItem(storageKey,JSON.stringify(prefs));setPersisted(true)}catch{setPersisted(false)}
 document.documentElement.dataset.theme=prefs.dark?'dark':prefs.white?'white':'light'
 },[prefs])
 useEffect(()=>{
 document.title=(lessons[id-1]?.title||(page==='harness'?'搭建一个 Harness':page==='lab'?'原理演示':page==='saved'?'书签与笔记':nav.find(n=>n[0]===page)?.[1])||'阅读记录')+' · Pi 源码读本'
 if(id) update({last:id})
 window.scrollTo(0,0)
 if(page==='book'&&Number(arg)>0) requestAnimationFrame(()=>document.getElementById('sec'+(+arg-1))?.scrollIntoView())
 },[hash])
 return <Store.Provider value={{prefs,update,open,persisted}}><div className={(drawer?'drawer ':'')+(hidden?'hidden-side':'')}>
 <header>
 <button className="icon mobile" title="展开目录" onClick={()=>show(!drawer)}>{drawer?<X/>:<Menu/>}</button>
 <a className="logo" href="#/" onClick={()=>show(false)}><img alt="" src="./pi.svg"/>Pi 源码读本</a>
 <button className="fold-side icon" title={hidden?'显示侧栏':'专注阅读'} onClick={()=>hide(!hidden)}>{hidden?<PanelLeftOpen/>:<PanelLeftClose/>}</button>
 <Navigation page={navPage}/>
 <div className="tools">
 <button className="search" title="搜索 (Ctrl K)" onClick={()=>open('search')}><Search/><span>搜索</span><kbd>{navigator.platform.includes('Mac')?'⌘':'Ctrl'} K</kbd></button>
 <a href="#/saved" className="icon saved-header" title="书签与笔记"><Bookmark/></a>
 <button className="icon type" title="阅读设置" onClick={()=>open('type')}>Aa</button>
 <button className="icon" title={prefs.dark?'浅色模式':'深色模式'} onClick={()=>update({dark:!prefs.dark})}>{prefs.dark?<Sun/>:<Moon/>}</button>
 <a className="icon github" title="Pi 原始仓库" href={source.repo} target="_blank" rel="noreferrer"><Github/></a>
 </div>
 </header>
 <div className="veil" onClick={()=>show(false)}/>
 <Sidebar page={page} id={id} onClose={()=>show(false)}/>
 <main><div className="wrap">
 {!persisted&&<p role="alert">浏览器存储不可用。关闭页面前请前往<a className="blue" href="#/progress">学习进度</a>导出记录。</p>}
 {id?<Reader key={id} id={id}/>:page==='harness'?<Harness/>:page==='book'?<Companion/>:page==='practice'?<Practice key={arg} id={experiments[+arg-1]?+arg:1}/>:page==='map'?<SourceMap file={arg}/>:page==='terms'?<Dictionary term={arg} key={arg}/>:page==='lab'?<Lab tab={arg}/>:page==='saved'||page==='progress'?<ProgressPage key={page} saved={page==='saved'}/>:<Preface/>}
 </div></main>
 {overlay==='type'?<StyleDialog hidden={hidden} hide={hide}/>:overlay==='search'?<SearchDialog/>:overlay==='routes'?<RouteSelector/>:overlay?<CodeDialog key={overlay.join()} range={overlay}/>:null}
 </div></Store.Provider>
}
createRoot(document.getElementById('root')!).render(<App/>)
