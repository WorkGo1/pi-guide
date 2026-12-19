import {useEffect,useState,type ReactNode} from 'react'
import {ArrowRight,ArrowUpRight, ChevronUp, List, Minus, Plus, X, PanelLeftClose, PanelLeftOpen} from 'lucide-react'
import {original,bookTitle} from './pairings'
import {useBook,Modal} from './main'

export function Leaf({children,outline}:{children:ReactNode,outline:ReactNode}){
 const {prefs}=useBook()
 const [percent,update]=useState(0)
 useEffect(()=>{
 const scroll=()=>update(Math.min(1,Math.max(0,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))))
 const observer=new ResizeObserver(scroll)
 observer.observe(document.body)
 window.addEventListener('scroll',scroll,{passive:true});scroll()
 return ()=>{observer.disconnect();window.removeEventListener('scroll',scroll)}
 },[])
 return <div className="reading">
 <div className="page-meter"><div style={{width:percent*100+'%'}}/></div>
 <div className="article-grid">
 <article className={prefs.sans?'sans':''} style={{fontSize:(18+prefs.size)+'px',lineHeight:prefs.leading||1.96}}>{children}</article>{outline}
 </div>
 {percent>0.12&&<button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})} className="icon go-up" title="回到页首"><ChevronUp/></button>}
 </div>
}
export function Outline({titles,children}:{titles:string[],children?:ReactNode}){
 const [active,select]=useState(0)
 const [visible,show]=useState(false)
 useEffect(()=>{
 const update=()=>{
  const entries=Array.from(document.querySelectorAll('article .anchor'))
  select(window.innerHeight+scrollY>=document.documentElement.scrollHeight-4?entries.length-1:Math.max(entries.findLastIndex(n=>n.getBoundingClientRect().top<147),0))
 }
 window.addEventListener('scroll',update,{passive:true});update()
 return ()=>window.removeEventListener('scroll',update)
 },[])
 const links=titles.map((t,i)=><button key={i} className={active===i?'current':''} onClick={()=>{show(false);document.getElementById('sec'+i)?.scrollIntoView({behavior:'smooth'})}}>{t}</button>)
 return <>
 <aside className="page-links"><strong>本页目录</strong><div className="outline-links">{links}</div>{children}</aside>
 <button className="outline-trigger icon" title="本页目录" onClick={()=>show(!visible)}><List/></button>
 {visible&&<><div className="outline-shade" onClick={()=>show(false)}/><div className="outline-mobile"><button title="关闭本页目录" className="icon" onClick={()=>show(false)}><X/></button><strong>本页目录</strong><div className="outline-links">{links}</div>{children}</div></>}
 </>
}
export function BookNote({ch,line,title}:{ch:number,line:number,title:string}){
 return <div className="book-note"><strong>对照阅读</strong><a className="book-citation" title={'查看李博杰《'+bookTitle+'》原文'} target="_blank" rel="noreferrer" href={original(ch,line)}>
 <div className="book-cover" aria-hidden="true"><b>深入理解<br/>AI Agent</b></div>
 <div><b>深入理解 AI Agent</b><small>李博杰　著</small></div></a>
 <a className="cite-title" href={original(ch,line)} target="_blank" rel="noreferrer">第 {ch} 章　{title} <ArrowUpRight/></a></div>
}
export function Next({href,label}:{href:string,label:string}){
 return <a className="next-leaf" href={href}><small>下一节</small><b>{label}</b><ArrowRight/></a>
}
export function StyleDialog({hide,hidden}:{hide:(v:boolean)=>void,hidden:boolean}){
 const {prefs,update}=useBook()
 return <Modal><div className="typeset"><h2>阅读设置</h2>
 <section><b>正文字体</b><div>{['宋体','黑体'].map((name,i)=><button key={i} aria-pressed={!!prefs.sans===!!i} onClick={()=>update({sans:!!i})}>{name}</button>)}</div></section>
 <section><b>字号</b><div><button title="缩小字号" disabled={prefs.size<=-3} onClick={()=>update({size:prefs.size-1})}><Minus/></button><span>{18+prefs.size}</span><button title="增大字号" disabled={prefs.size>=6} onClick={()=>update({size:prefs.size+1})}><Plus/></button></div></section>
 <section><b>行距</b><div>{[1.7,1.96,2.25].map((v,i)=><button key={i} aria-pressed={(prefs.leading||1.96)===v} onClick={()=>update({leading:v})}>{['紧凑','标准','宽松'][i]}</button>)}</div></section>
 <section><b>纸张</b><div>{['原色','纯白','夜间'].map((name,i)=><button key={i} aria-pressed={(prefs.dark?2:prefs.white?1:0)===i} onClick={()=>update({dark:i===2,white:i===1})}>{name}</button>)}</div></section>
 <section className="visibility"><b>专注阅读</b><div><button onClick={()=>hide(!hidden)} aria-pressed={hidden}>{hidden?<PanelLeftOpen/>:<PanelLeftClose/>}{hidden?'显示侧栏':'隐藏侧栏'}</button></div></section>
 <p style={{fontFamily:prefs.sans?'var(--sans)':'var(--serif)',fontSize:(18+prefs.size)+'px',lineHeight:prefs.leading||1.96}}>模型只收到眼前这一轮的消息。上一轮读到的那行文字，需要有人保存下来。</p>
 <button onClick={()=>{update({size:0,sans:false,white:false,leading:1.96,dark:false});hide(false)}}>恢复默认</button>
 </div></Modal>
}
