import {useState} from 'react'
import {Play,Download,ArrowRight,FlaskConical} from 'lucide-react'
import {runCase,type Trial} from './publish.mjs'
import program from './publish.mjs?raw'
import engine from './engine.mjs?raw'
import {experiments} from './tasks'
import {chapter} from './main'
import {lessons,num,labNames} from './book'
import {Leaf,Outline,Next,BookNote} from './Page'
import {Code} from './Reading'
import hljs from 'highlight.js/lib/core'

function saveExample(n:number,choice:number){
 const line=n===1?'[await publish(1, '+choice+', "1.4.1")]':'await runCase('+n+', '+choice+')'
 const script=['// node pi-experiment-'+n+'.mjs','// 模型和文件在内存中，Pi 运行循环在文件末尾。',program.substring(program.indexOf('\n')), engine,'\nconst report = '+line,'console.log(JSON.stringify(report, null, 2))'].join('\n')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([script],{type:'text/javascript;charset=utf-8'}))
 link.download='pi-experiment-'+n+'.mjs'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}

function Log({trial:t}:{trial:Trial}){
 const [tab,select]=useState(0)
 return <>
 <div className="log-header" role="status"><strong className={t.issue?'bad':'good'}>{t.issue||'检查通过'}</strong><span>{t.round} 次请求 · {t.writes.length} 次写入 · {t.blocked} 次拦截</span></div>
 <p>助手的最后答复是“{t.answer}”。</p>
 <div className="log-tabs">{['文件前后','各轮请求','原始历史','事件顺序'].map((name,i)=><button key={i} aria-pressed={tab===i} onClick={()=>select(i)}>{name}</button>)}</div>
 <div className="run-data">
 {tab===0?<>{Object.keys(t.before).map(file=><div key={file}><b>{file}</b><pre>{t.before[file]}</pre>
 {t.writes.filter(w=>w.path===file).map(w=><div key={w.id}><small>写入 {w.id}</small><pre>{w.text}</pre></div>)}
 {!t.writes.length&&t.before[file]!==t.files[file]&&<><small>交接时的版本</small><pre>{t.files[file]}</pre></>}<small>{t.before[file]===t.files[file]?'最终内容未变':'最终内容已变化'}</small></div>)}</>:tab===1?t.requests.map((messages,i)=><details open={i===t.round-1} key={i}><summary>第 {i+1} 次请求 · {messages.length} 条消息</summary><pre>{JSON.stringify(messages,null,2)}</pre></details>):tab===2?<pre>{JSON.stringify(t.history,null,2)}</pre>:
 <ol>{t.events.map((e,i)=><li key={i}>{e.type}　{e.message?.role||e.toolName}　{e.toolCallId}{e.isError?'　失败':''}</li>)}</ol>}
 </div></>
}

export function Practice({id}:{id:number}){
 const task=experiments[id-1]
 const [choice,select]=useState(0)
 const [results,show]=useState<Trial[]>([])
 const [sample,pick]=useState(0)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function run(){
  setBusy(true);setError('')
  try{show(await runCase(id,choice));pick(0)}catch(e){setError(String(e))}finally{setBusy(false)}
 }
 const body=program.slice(program.indexOf('// A.'),program.indexOf('function makeLookup'))
 const fragment=body.split(/\n(?= *(?:\/\/ [A-F]\.|function streamFn))/).find(s=>s.trim().startsWith('// '+task.section+'.'))!
 return <Leaf outline={<Outline titles={['改变一个条件','实现与源码','留一道改动题','其他实验']}><BookNote ch={task.chapter} line={task.line} title={task.book}/><a className="margin-link" href={chapter(task.lesson)}>{num(task.lesson)}　{lessons[task.lesson-1].title}</a></Outline>}>
 <div className="folio"><span>实践</span><em/>实验{'一二三四五六'[id-1]}</div><h1>{task.title}</h1>
 <div className="exp-nav">{experiments.map((x,i)=><a key={i} href={'#/practice/'+(i+1)} aria-current={id===i+1?'page':undefined}>{i+1}　{x.title}</a>)}</div>
 <p><strong>{task.question}</strong>{task.explain}</p>
 <p className="bibliography">本例运行 Pi 的 <code>runAgentLoop</code>。模型响应由脚本生成，文件只存在于内存。每次运行都从同一份初始数据开始。<a href="#/lab/0">另有六个原理演示</a>。</p>
 <h2 id="sec0" className="anchor">改变一个条件</h2>
 <div className="trial"><div className="trial-options">{task.options.map((name,i)=><label key={i}><input type="radio" name="variant" checked={choice===i} disabled={busy} onChange={()=>{show([]);select(i);pick(0)}}/>{name}</label>)}</div>
 <div className="trial-tools"><button className="primary run-case" disabled={busy} onClick={run}><Play/>{busy?'运行中':results.length?'再运行一次':'运行实验'}</button><button onClick={()=>saveExample(id,choice)}><Download/>下载当前示例</button></div>
 {error&&<p role="alert">{error}</p>}
 {results.length>0&&<>
 {id===4&&<div className="matrix"><b>通过 {results.filter(r=>!r.issue).length} / 3</b>{results.map((r,i)=><button key={i} aria-pressed={sample===i} onClick={()=>pick(i)}>{i+1}　{['正常升级','不同版本','已经同步'][i]}<span className={r.issue?'bad':'good'}>{r.issue?'未通过':'通过'}</span></button>)}</div>}
 <Log trial={results[sample]} key={sample}/><p>{task.expect[choice]}</p>
 </>}</div>
 <h2 id="sec1" className="anchor">实现与源码</h2>
 <p>对照<a href={chapter(task.lesson)}>{num(task.lesson)}　{lessons[task.lesson-1].title}</a>。先看 Pi 在什么地方把控制权交给调用者。</p>
 <Code range={task.ref}/>
 <p>下面是本站示例中相应的一段。下载的文件包含完整的模型脚本、工具、检查器和 Pi 循环，使用 Node.js 22 运行 <code>node pi-experiment-{id}.mjs</code> 即可查看记录。</p>
 <pre className="script-sample"><code dangerouslySetInnerHTML={{__html:hljs.highlight(fragment.trimEnd(),{language:'ts'}).value}}/></pre>
 <h2 id="sec2" className="anchor">留一道改动题</h2><p>{task.change}</p>
 <h2 id="sec3" className="anchor">其他实验</h2>
 <div className="cross-links">{labNames.map((l,i)=><a key={i} href={'#/lab/'+i}><FlaskConical/>原理演示　{l}<ArrowRight/></a>)}</div>
 <Next href={id<6?'#/practice/'+(id+1):'#/read/24'} label={id<6?experiments[id].title:'给循环写一个测试'}/>
 </Leaf>
}
