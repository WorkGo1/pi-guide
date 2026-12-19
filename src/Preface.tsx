import {useState} from 'react'
import {ArrowRight, ArrowUpRight, FlaskConical, Route} from 'lucide-react'
import {useBook,chapter,Walkthrough} from './main'
import {source,lessons,num,type Ref,routes} from './book'
import {original,bookTitle,pages,readings,edition,upstream} from './pairings'
import {Code} from './Reading'
import {Outline,BookNote,Leaf,Next} from './Page'
import {experiments} from './tasks'
import {Workshop} from './Workshop'

export const introduction=['一处过期的版本号','模型看到了什么','Harness 做了哪些事','从哪里开始读']
export function Preface(){
 const {prefs,open}=useBook()
 const route=routes[prefs.route]
 const resume=route.list.includes(prefs.last)&&!prefs.done.includes(prefs.last)?prefs.last:route.list.find(n=>!prefs.done.includes(n))
 return <Leaf outline={<Outline titles={introduction}><BookNote ch={1} line={322} title="Harness 工程"/><a className="margin-link" href="#/practice/1"><FlaskConical/>实验一　读到的版本号</a></Outline>}>
 <div className="folio"><span>导读</span><em/>写在前面</div>
 <h1>从 Pi 读懂 <i>Agent Harness</i></h1>
 <img className="valley" alt="" src="./valley.png"/>
 <p className="first">项目刚发了 1.4.1 版，README 里写的还是 1.4.0。请 Pi 把版本号更新一下，它读了两个文件，改了其中一个，回答说已经改好了。</p>
 <p>打开文件，第一行果然写着 1.4.1。再往下读，才发现它多改了一处。</p>
 <h2 className="anchor" id="sec0">一处过期的版本号</h2>
 <p>README 的第二行原本写着“从 1.4.0 升级时请先备份”。一次全文替换，把这句话里的版本也改成了 1.4.1。这样一来，真正需要备份的老用户反倒读不到这条提醒了。</p>
 <p>如果事先写一条测试，该检查什么？<strong>README 首行应与 package.json 里的版本一致，余下的文字应与修改前相同。</strong>还得留一份原来的 package.json。否则，把清单里的版本改回 1.4.0，居然也能通过测试。</p>
 <figure className="paper-example"><div className="sample-title">README.md <span>修改前后</span></div><pre><del>−　当前版本 1.4.0</del><ins>＋　当前版本 1.4.1</ins><span>　　从 1.4.0 升级时请先备份。</span></pre><figcaption>例 1　同样的数字，出现在两种不同的语境里。</figcaption></figure>
 <h2 className="anchor" id="sec1">模型看到了什么</h2>
 <p>李博杰在<a href={original(1,7)} target="_blank" rel="noreferrer">《深入理解 AI Agent》第 1 章</a>里，从模型、上下文和工具讲起。三者放到这个例子里，分工十分具体。模型能判断应该读哪个文件，工具能把文件打开，下一轮输入则要带上刚读到的内容。</p>
 <p>把版本号换成模型从未见过的 7.3.9。第一次请求里只有问题和工具说明。等到第二次请求，消息序列中多了一对记录，一条是助手提出的读取请求，另一条是工具返回的原文。去掉后者的内容，再看答案会发生什么变化。<a href="#/practice/1">实验一</a>只改这一项。</p>
 <h2 className="anchor" id="sec2">Harness 做了哪些事</h2>
 <p>沿着代码往下追，模型与文件之间还有一整段程序。谁来把这次读到的内容送回去？两次调用同时结束，结果怎样配对？如果用户只同意修改说明文件，谁能拦住对发布清单的写入？这部分程序就是本书要研究的 <strong>Agent Harness</strong>。</p>
 <p>原书用 <em>Agent = Model + Harness</em> 说明实现上的分工。文件属于环境。模型可以提议改写文件，Harness 选择开放哪些操作，校验请求并组织执行。文件到底变成了什么样，还得向环境取证。</p>
 <p>Pi 已经实现了消息转换、工具调度和轮末决策。哪一行可以改，怎样才算改对，这些规则来自具体任务。下一节把原书归纳的五项职责逐一放回代码里。后面的实验用同一对文件比较几种做法，另有图书检索和校样交接两个例子。</p>
 <Walkthrough/>
 <h2 className="anchor" id="sec3">从哪里开始读</h2>
 <p>第一次接触 Agent，可以先读<a href="#/read/1">第一章</a>，再去跑一遍<a href="#/practice/1">读取与回传</a>。已经写过工具调用的读者，可以从<a href="#/harness">搭建一个 Harness</a>开始。若正在读原书，<a href="#/book">原书对读</a>按原书的章序列出了对应的代码和实验。</p>
 <p className="bibliography">本文与原书各自独立。对读采用李博杰《{bookTitle}》中文 3.0 版，引用固定到 <a href={upstream+'/tree/'+edition} target="_blank" rel="noreferrer">{edition.slice(0,8)}</a>。Pi 源码取自 <a href={source.repo+'/tree/'+source.commit} target="_blank" rel="noreferrer">{source.commit.slice(0,8)}</a>。<a href={window.piOffline?'data:text/plain;charset=utf-8,'+encodeURIComponent(window.piOffline.LICENSE):'./source/LICENSE.txt'} download="Pi-LICENSE.txt">MIT 许可</a></p>
 <div className="read-again"><button onClick={()=>open('routes')}><Route/>选择阅读顺序</button>{resume&&<a href={chapter(resume)}>{prefs.last?'接着读':'从正文开始'}　{num(resume)} {lessons[resume-1].title} <ArrowRight/></a>}</div>
 <Next href="#/harness" label="搭建一个 Harness"/>
 </Leaf>
}

type Layer={name:string,task:string,boundary:string,detail:string,ref:Ref,lesson:number,example:number}
export const layers:Layer[]=[
 {name:'上下文管理',task:'下一次请求带上什么',boundary:'历史 → 本轮输入',ref:['loop',397,406],lesson:9,example:1,
 detail:'第一轮的输入只含任务和可用工具。第二轮若能读到版本号，要靠上一轮的 toolResult。transformContext 可以筛选应用消息，convertToLlm 再转换角色。这里剪掉版本号，工具虽然执行成功，模型得到的证据却消失了。'},
 {name:'工具接口',task:'模型能提出哪些动作',boundary:'调用 → 观测',ref:['types',498,507],lesson:13,example:1,
 detail:'先做一个只读工具，输入是文件名，输出是文件内容。工具声明交给模型，execute 留在本地。调用编号随结果返回。同一轮读两份文件，即便后发的先完成，也能靠 ID 把结果放回对应请求。'},
 {name:'约束',task:'这一次请求允许执行吗',boundary:'参数 → 放行或拒绝',ref:['loop',734,764],lesson:13,example:2,
 detail:'先用 Schema 检查文件名与内容的类型，再对照任务允许的范围。例子里的 write 只能修改 README.md。beforeToolCall 可以提前返回拒绝原因，真实系统还应在工具和执行环境中限制实际权限。'},
 {name:'验证',task:'实际改动是否满足目标',boundary:'环境 → 验收结果',ref:['loop',289,301],lesson:6,example:3,
 detail:'等这一轮的工具结果全部到齐，再独立读回文件。把发布清单同原件比较，把说明同预期全文比较。这样，即使 write 返回成功、助手也说完成，误改历史版本号的结果仍然过不了检查。下方源码展示宿主接手判断的地方，检查规则写在本站示例里。'},
 {name:'纠正',task:'下一轮还缺什么信息',boundary:'诊断 → 再试或停止',ref:['loop',303,323],lesson:16,example:3,
 detail:'把“第二行应保留 1.4.0”连同实际内容传回下一轮。Pi 的 finishTurn 可以要求继续，prepareNextTurn 可以补充新消息。工具结果已经触发下一轮时，continue 不会再白白增加一轮。重试次数由宿主控制，预算用完时保留失败结果。'}
]
export const contents=['模型、程序与环境','五项职责如何落到代码','从内到外搭建','写一个最小循环','从一次失败读懂反馈','会话之外的工作']
export function Harness(){
 const [chosen,select]=useState(0)
 const layer=layers[chosen]
 return <Leaf outline={<Outline titles={contents}><BookNote ch={5} line={115} title="Coding Agent 中的 Harness"/><a className="margin-link" href="#/practice/3"><FlaskConical/>实验三　写后验收</a></Outline>}>
 <div className="folio"><span>方法</span><em/>从源码到实现</div>
 <h1>搭建一个 <i>Harness</i></h1>
 <p>要写一个维护版本号的助手，最先确定的其实是它不能动什么。比如，升级说明必须原样保留，发布清单只许读。这样，即使还没接入模型，也能准备两份文件，写出第一条验收测试。</p>
 <h2 className="anchor" id="sec0">模型、程序与环境</h2>
 <p>以下图为例。记号 <code>M</code> 表示模型，<code>H</code> 表示运行它的程序。H 调用 M，把 M 提出的动作交给工具。工具改变环境，返回的观测经由程序进入下一次请求。上下文穿过模型接口，文件留在环境里。</p>
 <figure className="boundary-figure">
 <div className="agent-border"><b>Agent</b><div className="boundary-row"><span>模型 M<small>选择下一步</small></span><div>← 本轮输入<br/>行动请求 →</div><span>Harness H<small>组织、执行与检查</small></span></div></div>
 <div className="connection">工具调用 ↓　　　 ↑ 观测与回执</div><div className="environment">环境　·　文件、进程、外部服务</div>
 <figcaption>图 1　程序有权调用哪些工具，与模型知道哪些工具，是两个不同的集合。</figcaption>
 </figure>
 <h2 className="anchor" id="sec1">五项职责如何落到代码</h2>
 <p>下面按<a href={original(1,322)} target="_blank" rel="noreferrer">原书第 1 章</a>的五项职责查看同一个例子。它们会在一轮中交错出现。比如参数校验在工具运行前，结果验收在工具运行后，两处都涉及检查。</p>
 <div className="layer-index">{layers.map((l,i)=><button key={i} aria-pressed={chosen===i} onClick={()=>select(i)}><span>0{i+1}</span><b>{l.name}</b><span>{l.task}</span><span>{l.boundary}</span></button>)}</div>
 <div className="margin-label">对照 Pi · {layer.name}</div><p>{layer.detail}</p>
 <Code key={chosen} range={layer.ref}/>
 <div className="read-again"><a href={chapter(layer.lesson)}>{num(layer.lesson)}　{lessons[layer.lesson-1].title}<ArrowRight/></a><a href={'#/practice/'+layer.example}>运行对应实验 <ArrowRight/></a></div>
 <h2 className="anchor" id="sec2">从内到外搭建</h2>
 <p>职责告诉我们有哪些事情要做。落实到工程里，还要决定模块之间的依赖。下表是这份读本建议的搭建顺序。每次增加一层，都有一个可以独立运行的检查。</p>
 <div className="table-scroll"><table><thead><tr><th>实现顺序</th><th>新增的接口</th><th>检查方法</th></tr></thead><tbody>
 {[
 ['① 模型适配','streamFn、消息类型','固定输出一条文本，确认能收到结束事件。',10],
 ['② 运行循环','runAgentLoop、事件接收器','脚本先调用 read，再输出文本，核对两轮记录。',6],
 ['③ 工具边界','execute、beforeToolCall','把写入目标换成发布清单，检查实际写入次数。',13],
 ['④ 任务验收','finishTurn、prepareNextTurn','故意把两处版本都改掉，检查能否定位第二行。',16],
 ['⑤ 会话恢复','SessionManager、分支与压缩','从旧分支恢复后，再读文件确认外部版本。',18],
 ['⑥ 应用与评估','SDK、RPC、独立检查器','用多份样本跑同一程序，比较漏改和误改次数。',24]
 ].map(([name,api,rule,id])=><tr key={name}><td><a href={chapter(Number(id))}>{name}</a></td><td>{api}</td><td>{rule}</td></tr>)}
 </tbody></table></div>
 <p>前两层只依赖消息和一个能返回响应的函数。因此可以先用合成响应测循环，等到参数、错误和退出条件都稳定了，再接真实模型。这个顺序也解释了为什么 Pi 的循环测试不需要打开终端，甚至不需要网络。</p>
 <h2 className="anchor" id="sec3">写一个最小循环</h2>
 <Workshop/>
 <h2 className="anchor" id="sec4">从一次失败读懂反馈</h2>
 <p>沿用导读的两行 README。先故意把 1.4.0 全部替换成 1.4.1。写入工具会报告成功。验收程序再拿原件逐行比较，发现第二行也动了。此时记录一条具体诊断，下一轮便能只修复误改的那一行。</p>
 <p>如果只返回“检查失败”，模型还要花一次调用寻找原因。如果只给继续信号，没有把实际值与期望值放进下一轮，重复旧动作就很容易。<a href="#/practice/3">实验三</a>可以关掉这条诊断，单独观察多给一次机会有什么用。</p>
 <p>Pi 的应用层在已有的轮末钩子外还可以接入扩展。下面这段代码会先征集扩展的意见，再合并原有决定。即使扩展要求继续，先前钩子明确给出的 end 仍然优先。</p>
 <Code range={['session',1002,1012]}/>
 <h2 className="anchor" id="sec5">会话之外的工作</h2>
 <p>现在把任务改成“每次发版都检查一次”。轮末决定只能管眼前这次运行。何时发现新版本、同一次发布能否重复处理、谁来保存上次检查的结果，这些问题属于外层调度。</p>
 <p>再加入人工审阅。读取和比较可以自动完成，发布前须有人签字。此时用一张执行图表达依赖更自然。把批准的对象绑定到文件版本，若等待期间内容变了，就重新验收。原书第 10 章讨论的交接和恢复，正从这里开始。</p>
 <Next href="#/practice/1" label="实验一　让模型读到版本号"/>
 </Leaf>
}

export function Companion(){
 return <Leaf outline={<Outline titles={pages}><BookNote ch={1} line={7} title="原书正文"/></Outline>}>
 <div className="folio"><span>索引</span><em/>按原书章序</div><h1>原书对读</h1>
 <p>李博杰的<a href={upstream+'/tree/'+edition} target="_blank" rel="noreferrer">《{bookTitle}》</a>从模型的输入讲到多个 Agent 之间的交接。下面沿用中文 3.0 版的章序，每章选一个问题，回到 Pi 查一段代码。</p>
 <p>各节标注的是固定版 Markdown 的行号。涉及后训练、跨会话记忆与多 Agent 的部分，另列出了 Pi 这一条调用路径能说明的范围。</p>
 {readings.map(([line,label,summary,ids,example],i)=><section key={i}>
 <h2 className="anchor" id={'sec'+i}>{i+1}　{pages[i]}</h2>
 <p><strong>{label}。</strong>{summary}</p>
 <p className="reference-line"><a href={original(i+1,line)} target="_blank" rel="noreferrer">原书第 {i+1} 章 · L{line} <ArrowUpRight/></a>　<a href={upstream+'/blob/'+edition+'/chapter'+(i+1)+'/README.md'} target="_blank" rel="noreferrer">原书实验说明 <ArrowUpRight/></a></p>
 <div className="cross-links">{ids.map(id=><a key={id} href={chapter(id)}><span>{num(id)}</span>{lessons[id-1].title}<ArrowRight/></a>)}<a href={'#/practice/'+example}><FlaskConical/>{experiments[example-1].title}<ArrowRight/></a></div>
 </section>)}
 </Leaf>
}
