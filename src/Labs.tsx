import {useState} from 'react'
import {ArrowLeft,ArrowRight,RotateCcw,FlaskConical} from 'lucide-react'
import {labNames,labLinks,num,lessons} from './book'
import {chapter} from './main'
import './lab.css'
const story=[
 ['agent_start','开始一次运行','用户提交「读 README.md，告诉我项目名」。此处省略系统消息，工具已声明。'],
 ['turn_start','进入第 1 轮','先记录用户消息，模型获得问题和可用的工具说明。'],
 ['message_end','模型请求调用工具','助手消息包含 toolCall，参数是 path: README.md，编号 t1。'],
 ['tool_execution_start','准备读取文件','按名字找 read，校验参数并检查钩子。模型本身不会打开文件。'],
 ['tool_execution_end','执行结束','假设 read 读到第一行「# Pi」。这时工具已结束，结果消息还没有写入历史。'],
 ['message_end','把结果交还给模型','role 为 toolResult，toolCallId 为 t1。这个 ID 把结果与调用配对。'],
 ['turn_end','第 1 轮结束','本批次没有要求终止，循环将带着结果发起下一次请求。'],
 ['turn_start','进入第 2 轮','同一问题再次发给模型，这次上下文里包含了文件内容。'],
 ['message_end','模型给出答案','助手回复「项目名是 Pi」，没有新的工具调用。'],
 ['turn_end','第 2 轮结束','没有插话或追问，也没有显式续跑要求。'],
 ['agent_end','运行结束','两次模型响应，一次工具调用，组成一次运行。可返回上一帧复查历史。']
]
function Replay({stream=false}:{stream?:boolean}){
 const [step,set]=useState(0)
 const chunks=['Pi',' 是','一个','编码','助手','。']
 const assembled=chunks.slice(0,step).join('')
 const stages=stream?[['start','创建一条临时消息','先把空的 partial 放在上下文末尾。'],...chunks.map(c=>['text_delta','增量为「'+c+'」','将增量拼入当前文本。Agent 收到更新后的 partial，覆盖末尾槽位。']),['done','响应完成','取 result()，以完整消息替换临时消息。']]:story
 const messages=stream?[assembled]:['user · 读 README.md，告诉我项目名','assistant · read("README.md")','toolResult · # Pi','assistant · 项目名是 Pi'].filter((_,i)=>step>=[1,2,5,8][i])
 return <><div className="sim-line">{stages.map(([name],i)=><button key={i} title={name} aria-pressed={i===step} onClick={()=>set(i)}>{i+1}</button>)}</div>
 <div className="sim-state"><small>{stages[step][0]}</small><h3>{stages[step][1]}</h3><p>{stages[step][2]}</p></div>
 <div className="memory"><b>{stream?'当前消息 · '+(step===stages.length-1?'已提交':'临时状态'):'简化消息历史 · '+messages.length}</b>{messages.map((s,i)=><div key={i}>{s||'∅'}</div>)}</div>
 <div className="actions"><button className="icon" title="重置" onClick={()=>set(0)}><RotateCcw/></button><button className="secondary" disabled={!step} onClick={()=>set(step-1)}><ArrowLeft/>上一步</button><button className="primary" disabled={step===stages.length-1} onClick={()=>set(step+1)}>下一步<ArrowRight/></button></div></>
}
function Queue(){
 const [mode,set]=useState(0)
 const order=['第 1 轮 · 助手调用 read','工具返回文件内容','第 2 轮 · 助手总结文件']
 if(mode===0)order.splice(2,0,'steer · 改用中文')
 if(mode===1)order.push('followUp · 改用中文','第 3 轮 · 助手用中文复述')
 if(mode===2)order.splice(1,2,'abort · 通知底层停止','本例假定工具响应中止并回报失败')
 return <><p>工具执行中突然收到「改用中文」。选择处理策略，观察指令在哪一轮出现。</p><div className="tabs">{['steer','followUp','abort'].map((n,i)=><button key={n} aria-pressed={mode===i} onClick={()=>set(i)}>{n}</button>)}</div>
 <ol>{order.map(s=><li key={s}>{s}</li>)}</ol><p>{['当前批工具结束后，纠正信息随结果进入下一轮。','等到本次任务原本会结束时，再启动一轮处理。','中止是协作信号，不会把新指令加入队列，也无法撤销已产生的副作用。'][mode]}</p></>
}
function Schedule(){
 const [a,setA]=useState(700),[b,setB]=useState(200),[seq,change]=useState(false)
 const total=seq?a+b:Math.max(a,b)
 return <><p>两次读取按 A、B 的顺序发出。改变耗时，比较完成事件和写回消息的顺序。忽略准备和回调开销。</p>
 <div className="tabs">{['并行','串行'].map((name,i)=><button key={i} aria-pressed={seq===!!i} onClick={()=>change(!!i)}>{name}</button>)}</div>
 {[a,b].map((v,i)=><label key={i}>工具 {'AB'[i]} · {v} ms<input aria-label={'工具'+'AB'[i]} type="range" min="100" max="1000" step="100" value={v} onChange={e=>(i?setB:setA)(+e.target.value)}/><div className="timeline"><div style={{width:v/total*100+'%',marginLeft:seq&&i?a/total*100+'%':0}}/></div></label>)}
 <div className="memory">总耗时 {total} ms<div>执行结束事件　{seq||a<b?'A → B':a===b?'耗时相同，先后未定':'B → A'}</div><div>结果消息顺序　A → B</div></div></>
}
function Branch(){
 const [node,set]=useState(3)
 const nodes=['提出任务','读文件','方案甲','实现甲','方案乙','实现乙']
 const paths=[[0],[0,1],[0,1,2],[0,1,2,3],[0,1,4],[0,1,4,5]]
 return <><p>从「读文件」分出两条路径。选择当前叶节点，查看沿 parentId 回溯、再反转得到的分支。</p>
 <div className="tree">{nodes.map((n,i)=><button key={n} style={{gridColumn:1+[0,0,0,0,1,1][i]+' / '+(i<2?'3':'span 1'),gridRow:[1,2,3,4,3,4][i]}} aria-pressed={paths[node].includes(i)} onClick={()=>set(i)}>{i===node?'● ':''}{n}</button>)}</div>
 <div className="memory">当前分支 · {paths[node].length} / 6 个条目<div>{paths[node].map(i=>nodes[i]).join(' → ')}</div></div><p>切换叶节点只改变当前路径。这里所有节点都是普通消息，没有压缩或编辑条目。</p></>
}
function Budget(){
 const [reserve,r]=useState(2000),[used,u]=useState(6500),[enabled,e]=useState(true)
 const threshold=8000-reserve
 return <><p>窗口固定为 8,000 tokens。拖动滑块，找出 shouldCompact 恰好变为真的位置。</p>
 <label>已用 {used}<input type="range" min="0" max="8000" step="1" value={used} onChange={ev=>u(+ev.target.value)}/></label>
 <label>预留 {reserve}<input type="range" min="0" max="5000" step="100" value={reserve} onChange={ev=>r(+ev.target.value)}/></label>
 <div className="timeline"><div style={{width:used/80+'%'}}/><b style={{left:threshold/80+'%'}}/></div>
 <label><input type="checkbox" checked={enabled} onChange={ev=>e(ev.target.checked)}/> 启用自动压缩</label>
 <button className="secondary" onClick={()=>u(threshold)}>设为临界值</button> <button className="secondary" onClick={()=>u(threshold+1)}>超出 1 token</button>
 <div className="memory">{String(enabled)} &amp;&amp; {used} &gt; {threshold}<div>{enabled&&used>threshold?'触发压缩判断':'未触发'} · 实际执行还需要合适的切分点和可摘要的历史。</div></div></>
}
export function Lab({tab}:{tab:string}){
 const i=labNames[+tab]?+tab:0
 const id=labLinks[i]
 return <div className="inner lab"><a className="blue" href="#/practice">← 回到动手实践</a><h1>原理演示</h1>
 <p>根据源码规则制作的本地模拟。省略部分事件，不调用模型，也不访问你的文件。</p>
 <div className="tabs">{labNames.map((name,j)=><a key={name} href={'#/lab/'+j} aria-current={i===j?'page':undefined}>{name}</a>)}</div>
 <section key={i} className="lab-panel"><h2><FlaskConical/>{labNames[i]}</h2>
 {[<Replay/>,<Queue/>,<Replay stream/>,<Schedule/>,<Branch/>,<Budget/>][i]}
 </section><div className="lab-caption"><a href={chapter(id)}>阅读对应源码 · {num(id)} {lessons[id-1].title}<ArrowRight/></a></div></div>
}
