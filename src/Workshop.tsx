import {useState} from 'react'
import {run} from './starter.mjs'
import code from './starter.mjs?raw'
import {Download, ArrowRight} from 'lucide-react'
import hljs from 'highlight.js/lib/core'
const steps=[
 ['提出动作','先只写 decide。输入一条用户消息，输出一个动作对象。此时没有执行读取，文件一字未变。把函数的返回值写在纸上，就能核对第一条记录。','模型适配','agent-loop.ts · 251 行','loop',251,254],
 ['执行与回传','把动作名交给环境中的同名函数。每次执行后追记工具结果，再把整个数组交给 decide。第三次模型调用给出了完成答复。翻到第二行，升级说明也被动过了。','执行循环','agent-loop.ts · 279 行','loop',279,286],
 ['另做验收','让 verify 直接读回环境的内容。目标行取自版本要求，保留行取自原件。先不做修正，保留一条验收失败的记录，检查它能否告诉调用方错在哪儿。','轮末判断','agent-loop.ts · 295 行','loop',295,301],
 ['送回诊断','把失败记录当成新的输入，允许再写一次。注意最后一段 for 的上限。五步耗尽后，即使模型尚未给出回答，程序也要结束并如实报告验收结果。','准备下一轮','agent-loop.ts · 195 行','loop',195,203]
] as const
import {useBook} from './main'
export function Workshop(){
 const {open}=useBook()
 const [index,select]=useState(0)
 const [,detail,area,label,key,start,end]=steps[index]
 const result=run(index+1)
 const source=code.split(/(?=\/\/ 第[一二三四]段)/)
 const download=code+'\nconsole.log(JSON.stringify(run(Number(process.argv[2] || 4)), null, 2))'
 return <>
 <p>这段教学程序可以单独运行。模型由几条固定规则代替，环境里只有一份两行的说明。每轮最多执行一个动作，因此省去了并发调用所需的编号。选择下面四步中的任一步，程序都会从原件重新开始。</p>
 <div className="workshop">
 <div className="trace-tabs">{steps.map(([name],i)=><button key={name} aria-pressed={i===index} onClick={()=>select(i)}>{i+1}　{name}</button>)}</div>
 <p>{detail}</p>
 <pre className="script-sample"><code dangerouslySetInnerHTML={{__html:hljs.highlight((index===0?source[0]:'')+source[index+1],{language:'ts'}).value}}/></pre>
 <p className="margin-label">运行到第 {index+1} 步</p>
 <ol>{result.history.map((m,i)=><li key={i}><span>{m.role}</span>{m.role==='feedback'?'保留原句“'+m.expectedLine+'”':m.role==='toolResult'?m.value:m.answer||m.tool||m.text}</li>)}</ol>
 <p>读回 README　<strong className={result.passed?'good':'bad'}>{result.passed?'符合要求':'尚未符合要求'}</strong></p>
 <pre className="script-sample">{result.actual}</pre>
 <div className="read-again"><button onClick={()=>open([key,start,end])}>{area}　{label}<ArrowRight/></button>
 <a href={'data:text/javascript;charset=utf-8,'+encodeURIComponent(download)} download="harness.mjs"><Download/>下载完整程序</a></div></div>
 <p>在下载目录执行 <code>node harness.mjs 2</code>，再把末尾数字改成 <code>4</code>。两次的助手都说“已完成”。只看最后一句话，分辨不出哪次保留了升级说明。上面的红绿判断来自一个独立的检查，四步都会显示。</p>
 <p>这个小程序给每个角色留了一个位置，还没有接入 Pi。把 <code>decide</code> 换成接收消息的 <code>streamFn</code>，把环境里的函数装进 <code>AgentTool</code>，把验收结果交给 <code>finishTurn</code>，就得到<a href="#/practice/3">实验三</a>用的结构。实验三还要读一次发布清单，调用可以成批出现，每个结果都要带回原来的 ID。</p>
 </>
}
