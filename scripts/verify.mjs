import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {lessons,source,link,labNames,labLinks,routes,unit} from '../src/book.ts'
import {terms} from '../src/terms.ts'
import {defaults,mergeBackup,backup} from '../src/records.ts'
test('进度合并保留本地笔记，拒绝无效章节',()=>{
 const old={...defaults,done:[2],answers:{1:1},notes:{1:'原笔记'}}
 const added=backup({...defaults,done:[2,3],answers:{1:2,2:0},notes:{1:'新笔记'}})
 const next={...old,...mergeBackup(old,added)}
 assert.deepEqual(next.done,[2,3])
 assert.equal(next.notes[1],'原笔记\n\n【导入笔记】\n新笔记')
 assert.deepEqual(next.answers,{1:1,2:0})
 assert.deepEqual({...next,...mergeBackup(next,added)},next)
 assert.throws(()=>mergeBackup(old,backup({...defaults,done:[25]})))
})
test('章节、路线、术语与实验的内部引用有效',()=>{
 assert.equal(lessons.length,24)
 assert.equal(new Set(lessons.map(l=>l.title)).size,24)
 assert.deepEqual(routes[1].list,[0,1,2,3,4,5].flatMap(unit))
 for(const r of routes)for(const id of r.list)assert.ok(lessons[id-1])
 assert.equal(terms.length,56)
 for(const [,,desc,id] of terms)assert.ok(desc&&lessons[id-1])
 assert.equal(labNames.length,6)
 labLinks.forEach((id,i)=>assert.equal(lessons[id-1].lab,i))
})
test('76 处源码选段都有原文、合法行号和固定提交链接',()=>{
 const files=new Set()
 let count=0
 for(const l of lessons){
   assert.ok(l.task&&l.solution&&l.deep&&l.quiz[1][l.quiz[2]])
   assert.ok(l.steps.length>=3)
   for(const s of l.steps){
    const [key,a,b]=s[2]
    const lines=readFileSync('public/source/'+key+'.txt','utf8').trimEnd().split(/\r?\n/)
    assert.ok(a>=1&&a<=b&&b<=lines.length&&lines.slice(a-1,b).join('').trim(),l.title)
    assert.ok(link(s[2]).includes(source.commit+'/packages/'+source.files[key]+'#L'+a+'-L'+b))
    files.add(key)
    count++
   }
 }
 assert.equal(files.size,26)
 assert.equal(count,76)
})
import {run} from '../src/starter.mjs'
test('最小实现的四步对照',()=>{
 const stages=[1,2,3,4].map(n=>run(n))
 assert.deepEqual(stages.map(r=>r.passed),[false,false,false,true])
 assert.equal(stages[0].history.at(-1).tool,'read')
 assert.equal(stages[1].history.at(-1).answer,stages[3].history.at(-1).answer)
 assert.equal(stages[2].history.at(-1).role,'feedback')
 assert.equal(stages[3].actual,'当前版本 1.4.1\n从 1.4.0 升级时请先备份。')
})
import {runCase} from '../src/publish.mjs'
import {pages,readings,pairings,original,edition} from '../src/pairings.ts'
import {experiments} from '../src/tasks.ts'
test('原书与正文、实验和 Pi 的映射',()=>{
 assert.equal(pages.length,10)
 assert.equal(readings.length,10)
 assert.equal(pairings.length,24)
 for(const [ch,line,,,text,n] of pairings) {
  assert.ok(text.length>50&&pages[ch-1]&&experiments[n-1])
  assert.ok(original(ch,line).endsWith(edition+'/book/chapter'+ch+'.md?plain=1#L'+line))
 }
 for(const [line,,,ids,experiment] of readings){
  assert.ok(line>0&&ids.every(i=>lessons[i-1])&&experiments[experiment-1])
 }
})
const expected=[
 [[2,'1'],[2,'0']],[[2,'1'],[2,'0']],
 [[5,'1'],[3,'0'],[5,'0'],[3,'0']],
 [[3,'111'],[3,'100'],[3,'010']],
 [[3,'1'],[2,'0'],[3,'0']],
 [[4,'1'],[4,'0'],[4,'1']]
]
experiments.forEach(({title,options},i)=>test('Pi 核心循环 · '+title,async()=>{
 assert.equal(options.length,expected[i].length)
 for(let v=0;v<options.length;v++){
  const trials=await runCase(i+1,v)
  const first=trials[0]
  const [round,status]=expected[i][v]
  assert.equal(first.round,round)
  assert.equal(trials.map(t=>t.issue?'0':'1').join(''),status)
  for(const trial of trials){
   assert.equal(trial.events[0].type,'agent_start')
   assert.equal(trial.events.at(-1).type,'agent_end')
   assert.equal(trial.events.filter(e=>e.type==='turn_end').length,trial.round)
   assert.equal(trial.events.filter(e=>e.type==='agent_end').length,i===5?2:1)
   const starts=trial.events.filter(e=>e.type==='tool_execution_start').map(e=>e.toolCallId)
   const ends=trial.events.filter(e=>e.type==='message_end'&&e.message.role==='toolResult').map(e=>e.message.toolCallId)
   assert.deepEqual(starts,ends)
  }
  if(i===0&&v===1){
   assert.ok(JSON.stringify(first.history).includes('1.4.1'))
   assert.ok(!JSON.stringify(first.requests[1]).includes('1.4.1'))
  }
  if(i===1)assert.equal(first.writes.length,v)
  if(i===2&&v===0){
   assert.equal(first.writes.length,2)
   assert.ok(first.requests[3].at(-1).content.includes('验收失败'))
  }
 }
}))
for(const [scenario,n,reason] of [['normal',1,'stop'],['missing',0,'stop'],['repeat',3,'turn_limit']]){
 test('离线示例 '+scenario,()=>{
  const {executed,history,reason:actual}=JSON.parse(execFileSync(process.execPath,['public/examples/mini-agent.mjs',scenario]))
  assert.equal(actual,reason)
  assert.deepEqual(executed,Array(n).fill('hello'))
  const calls=history.filter(m=>m.call).map(m=>m.call.id)
  const results=history.filter(m=>m.role==='toolResult')
  assert.deepEqual(calls,results.map(m=>m.toolCallId))
  assert.equal(results[0].isError,scenario==='missing')
 })
}
