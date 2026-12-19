// Render the same lesson data as private, GitHub-native reading pages.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { parts, unit, num, lessons, source, link, no, routes } from '../src/book.ts'
import { pairings, readings, pages, original, edition, upstream, bookTitle } from '../src/pairings.ts'
import { experiments } from '../src/tasks.ts'
import { terms } from '../src/terms.ts'
import { runCase } from '../src/publish.mjs'
import { run } from '../src/starter.mjs'

const file = n => 'section-'+no(n)+'.md'
const to = n => '['+num(n)+'　'+lessons[n-1].title+']('+file(n)+')'
const md = t => t.replace(/\^([^\^]+)\^/g,'`$1`')
const block = (lang,content) => '\n```'+lang+'\n'+content.trimEnd()+'\n```\n'
const code = ([key,a,b]) => {
 const path=source.files[key]
 const lines=readFileSync('public/source/'+key+'.txt','utf8').split(/\r?\n/).slice(a-1,b)
 const indent=Math.min(...lines.filter(x=>x.trim()).map(x=>x.length-x.trimStart().length))
 return '[`'+path+' · L'+a+'–'+b+'`]('+link([key,a,b])+')\n'+block('ts',lines.map(s=>s.slice(indent)).join('\n'))
}
const result = new Map()
const finish = (name,sections) => result.set(name,sections.filter(Boolean).join('\n\n')+'\n')
const toc = '[目录](README.md)'
const start = '[搭建一个 Harness](harness.md)'
const extras = '[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)'
const web = '[下载交互版](https://github.com/WorkGo1/pi-guide/releases/latest/download/pi-guide.html)'
finish('README.md',[
 '# 从 Pi 读懂 Agent Harness',
 '![山谷与松林](../public/valley.png)',
 '项目刚发了 1.4.1 版，README 里写的还是 1.4.0。请 Pi 更新版本号，它读了两份文件，改了其中一份，回答说已经改好了。',
 '打开文件，第一行果然写着 1.4.1。再往下读，才发现它多改了一处。原来的“从 1.4.0 升级时请先备份”也跟着变了。怎样让程序自己发现这次误改？',
 '**'+start+'**　·　'+extras,
 '这份读本可以直接在 GitHub 逐节翻阅。要切换实验条件、查找源码或做笔记，可'+web+'，用浏览器打开。',
 '## 正文',
 ...parts.map(([name,desc],i)=>'### 第'+'一二三四五六'[i]+'章　'+name+'\n\n'+desc+'\n\n'+unit(i).map(id=>'- '+to(id)).join('\n')),
 '## 选读',
 ...routes.filter((_,i)=>i!==1).map(r=>'**'+r.name+'**　'+r.list.map(i=>'['+num(i)+']('+file(i)+')').join(' → ')),
 '对读采用李博杰[《'+bookTitle+'》中文 3.0 版]('+upstream+'/tree/'+edition+')。Pi 源码固定于 ['+source.commit.slice(0,8)+']('+source.repo+'/tree/'+source.commit+')。[MIT 许可](../public/source/LICENSE.txt)'
])
const harness=[
 '# 搭建一个 Harness',toc+'　·　'+extras,
 '当前版本必须与发布清单相同，旧版本的升级说明必须保留，清单本身不能改动。有了这三条要求，即使还没有接入模型，也能先写一条验收测试。',
 '## 模型、程序与环境',
 '模型根据当前输入选择行动。Harness 组织模型能看到的消息，决定哪些调用可以执行，再把观测带回下一轮。文件留在环境里，任务完成与否可以通过独立读取文件来验证。',
 '原书[第 1 章]('+original(1,322)+')归纳了五项职责。下表列出它们在 Pi 循环里的接入点。具体的读写权限和验收规则由应用提供。',
 '| 职责 | 本例要解决的问题 | 源码 |\n|---|---|---|\n'+[
 ['上下文管理','第二轮能否看到清单里的版本？',397,406],
 ['工具接口','谁在宿主里执行读写？',834,843],
 ['约束','能否在写入前拒绝错误路径？',734,764],
 ['验证','助手说已完成，何时可以独立读回文件？',289,301],
 ['纠正','检查失败后，怎样安排下一轮？',303,323]
 ].map(([a,b,x,y])=>'| '+a+' | '+b+' | [L'+x+'–'+y+']('+link(['loop',x,y])+') |').join('\n'),
 '## 从内到外的实现顺序',
 ...[[10,'适配模型，先让脚本返回一段文本。'],[6,'接通循环，观察工具结果触发的下一轮请求。'],[13,'限制可写路径，统计真正运行的写入次数。'],[16,'独立验收，把实际值和预期值送回下一轮。'],[18,'恢复会话后重新核对外部文件。'],[24,'用多份输入回归测试，查出漏改与误改。']].map(([i,d])=>'- '+to(i)+'　'+d),
 '## 四步最小实现',
 '下面是完整的教学程序。前两步只提出和执行动作，第三步验收，第四步送回诊断。保存为 harness.mjs 后运行 node harness.mjs 4。将 4 改成 2，比较两次助手的答复和写入的结果。',
 block('js',readFileSync('src/starter.mjs','utf8')+'\nconsole.log(run(Number(process.argv[2] || 4)))'),
 '| 步骤 | 末条记录 | 验收 |\n|---|---|---|\n'+[1,2,3,4].map(i=>{const t=run(i);return '| '+i+' | '+t.history.at(-1).role+' | '+(t.passed?'通过':'未通过')+' |'}).join('\n'),
 '两次都回答“已完成”，只有最后一次保住了升级说明。把模型换成 streamFn，把工具装进 AgentTool，把验收接到 finishTurn 上，就得到[实验三](experiments.md#case-3)的结构。',
 code(['session',1002,1012]),
 '下一节　'+to(1)
]
finish('harness.md',harness)
for(const [i,l] of lessons.entries()){
 const n=i+1,[ch,line,topic,title,essay,example]=pairings[i]
 const prev=n===1?start:to(n-1)
 const next=n===lessons.length?'[实践记录](experiments.md)':to(n+1)
 finish(file(n),[toc+'　·　'+extras,'# '+num(n)+'　'+l.title,md(l.lead),
 ...l.steps.flatMap(([heading,para,range,explanation])=>['## '+heading,md(para),code(range),md(explanation)]),
 md(l.deep),'## '+title,essay,
 '[对读原书第 '+ch+' 章 · '+topic+']('+original(ch,line)+')　·　[实验 '+example+' · '+experiments[example-1].title+'](experiments.md#case-'+example+')',
 '## 练习',md(l.task),'<details>\n<summary>参考解法</summary>\n\n'+md(l.solution)+'\n\n</details>',
 '### 自测',l.quiz[0],l.quiz[1].map((x,j)=>'- '+'ABC'[j]+'. '+x).join('\n'),
 '<details>\n<summary>查看答案</summary>\n\n**'+'ABC'[l.quiz[2]]+'**　'+md(l.quiz[3])+'\n\n</details>',
 '---','← '+prev+'　·　'+toc+'　·　'+next+' →'])
}
finish('companion.md',['# 原书对读',toc+'　·　'+start,...readings.flatMap(([line,topic,note,ids],i)=>[
 '## '+(i+1)+'　'+pages[i], '**'+topic+'**。'+note,
 '[原书第 '+(i+1)+' 章]('+original(i+1,line)+')　·　'+ids.map(to).join('　·　')])])
finish('terms.md',['# 术语表',toc,...terms.slice().sort((a,b)=>a[0].localeCompare(b[0])).map(([en,zh,d,id])=>'### '+en+'　'+zh+'\n\n'+d+'　'+to(id))])
const labs=['# 实践记录',toc+'　·　'+web,'以下结果由 Pi 的 runAgentLoop 生成。脚本代替模型，文件存于内存。每份输入都在新环境中运行，预期失败的对照组保留在表中。']
for(const [k,t] of experiments.entries()){
 const n=k+1
 labs.push('<a name="case-'+n+'"></a>','## 实验 '+n+'　'+t.title,'**'+t.question+'**'+t.explain,code(t.ref))
 for(const [v,name] of t.options.entries()){
 const trials=await runCase(n,v)
 labs.push('### '+name,'| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |\n|---|---|---|---|---|\n'+trials.map((r,j)=>'| '+(j+1)+' | '+r.round+' | '+r.writes.length+' | '+r.answer+' | '+(r.issue||'通过')+' |').join('\n'),t.expect[v])
 }
 labs.push('**改动题**　'+t.change,'['+t.book+']('+original(t.chapter,t.line)+')　·　'+to(t.lesson)+'　·　[实验代码](../src/publish.mjs)')
}
finish('experiments.md',labs)
mkdirSync('reader',{recursive:true})
for(const [path,text] of result){
 for(const [,url] of text.replace(/```[\s\S]*?```/g,'').matchAll(/\]\(([^)]+)\)/g)){
 if(url.startsWith('https://'))continue
 const [f,anchor]=url.split('#')
 assert.ok(result.has(f)||existsSync('reader/'+f),path+' → '+f)
 if(anchor) assert.ok(result.get(f).includes('name="'+anchor+'"'))
 }
 writeFileSync('reader/'+path,text)
}
console.log('GitHub reading edition:',result.size,'pages with validated relative links')
