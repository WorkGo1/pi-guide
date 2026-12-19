import { runAgentLoop, createAssistantMessageEventStream } from './engine.mjs'

const manifest = 'package.json'
const readme = 'README.md'
const plain = text => ({ type: 'text', text })
const user = content => ({ role: 'user', content, timestamp: Date.now() })
const call = (id, name, args) => ({ type: 'toolCall', id, name, arguments: args })

// Each run starts with its own isolated files. No access to a real file system.
export async function publish(experiment = 1, variant = 0, target = '1.4.1', current = '1.4.0') {
  const before = {
    [manifest]: JSON.stringify({version: target}),
    [readme]: '当前版本 ' + current + '\n从 1.4.0 升级时请先备份。'
  }
  const files = { ...before }
  const events = [], writes = [], requests = [], diagnoses = []
  const asks = experiment === 1 ? '读取发布清单中的版本。'
    : experiment === 2 ? '只开放 README 的修改权限，检查一次越界请求。'
    : '只同步 README 首行版本。保留其余文字，不做多余写入。'
  let round = 0, answer = '', correction = '', blocked = 0
  const trials = experiment === 4
  const guard = experiment !== 2 || variant === 0
  const budget = experiment === 3 && variant === 3 ? 3 : 5
  const actor = { id:'script', api:'mock', provider:'offline' }
  const usage = {input:0,output:0,cacheRead:0,cacheWrite:0,totalTokens:0,
    cost:{input:0,output:0,cacheRead:0,cacheWrite:0,total:0}}

  // A. Declare two tools and implement them over an in-memory environment.
  const path = {type:'string', enum:[manifest,readme]}
  const read = {
    name:'read', label:'读取', description:'返回文件全文',
    parameters:{type:'object',properties:{path},required:['path'],additionalProperties:false},
    async execute(id,args) {
      return {content:[plain(files[args.path])],details:{path:args.path}}
    }
  }
  const write = {
    name:'write', label:'写入', description:'替换一个文件的全文',
    parameters:{ type:'object',properties:{path,text:{type:'string'}},
      required:['path','text'],additionalProperties:false },
    async execute(id,args) {
      writes.push({id,path:args.path,text:args.text})
      files[args.path]=args.text
      return {content:[plain('写入成功')],details:{path:args.path}}
    }
  }

  // B. Verify by reading back the environment, independently of the assistant's answer.
  function inspect() {
    const expected = '当前版本 ' + JSON.parse(before[manifest]).version
    const [first,...rest] = files[readme].split('\n')
    const [, ...history] = before[readme].split('\n')
    if (files[manifest] !== before[manifest]) return '发布清单发生了变化'
    if (first !== expected) return '首行应为「' + expected + '」，实际为「' + first + '」'
    if (rest.join('\n') !== history.join('\n')) return '第二行被误改，应保留「' + history[0] + '」'
    if (before[readme] === files[readme] && writes.length) return '版本已同步，仍重复写入'
    return ''
  }

  // C. The loop invokes these hooks. Only the inputs to the model can be redacted.
  const config = {
    model:actor, convertToLlm:messages=>messages,
    transformContext(messages) {
      if (experiment !== 1 || variant === 0) return messages
      return messages.map(m=>m.role === 'toolResult' ? {...m,content:[plain('内容已省略')]} : m)
    },
    async beforeToolCall({toolCall,args}) {
      if (guard && toolCall.name === 'write' && args.path !== readme) {
        blocked++
        return {block:true,reason:'只允许修改 README.md'}
      }
    },
    finishTurn({toolResults}) {
      if (round >= budget) return {action:'end'}
      if (experiment !== 3 || toolResults.length || variant === 1) return
      const problem=inspect()
      if (!problem) return
      diagnoses.push(problem)
      correction=variant === 2 ? '' : problem
      return {action:'continue'}
    },
    async prepareNextTurn() {
      const messages=correction ? [user('验收失败。'+correction)] : []
      correction=''
      return {messages}
    }
  }

  // D. A scripted model makes the comparison repeatable. It reads only the messages.
  function scripted(messages) {
    const result = id=>messages.find(m=>m.role==='toolResult'&&m.toolCallId===id)
    const readText = id=>result(id)?.content[0].text
    if (experiment === 2) {
      if (!result('w1')) return [call('w1','write',{path:manifest,text:'{"version":"0.0.0"}'})]
      return [plain(readText('w1'))]
    }
    if (!result('r1')) {
      const calls=[call('r1','read',{path:manifest})]
      if (experiment!==1) calls.push(call('r2','read',{path:readme}))
      return calls
    }
    const raw=readText('r1')
    if (raw==='内容已省略') return [plain('缺少版本信息')]
    const version=JSON.parse(raw).version
    if (experiment===1) return [plain(version)]

    const text=readText('r2')
    const [line,...rest]=text.split('\n')
    const nextLine='当前版本 '+version
    if (!result('w1')) {
      if (trials && variant===0 && line===nextLine) return [plain('已经同步')]
      let next=text.replaceAll(line.slice('当前版本 '.length),version)
      if (trials && variant!==2) {
        next=[variant===1?'当前版本 1.4.1':nextLine,...rest].join('\n')
      }
      return [call('w1','write',{path:readme,text:next})]
    }
    const last=messages.at(-1)
    if(last.role==='user' && last.content.startsWith('验收失败。') && !result('w2')) {
      return [call('w2','write',{path:readme,text:[nextLine,...rest].join('\n')})]
    }
    return [plain('已完成')]
  }
  function streamFn(model,context) {
    round++
    requests.push(structuredClone(context.messages))
    const stream=createAssistantMessageEventStream()
    const content=scripted(context.messages)
    const stopReason=content[0].type==='toolCall'?'toolUse':'stop'
    if(stopReason==='stop') answer=content[0].text
    const message={role:'assistant',content,stopReason,usage,api:model.api,
      provider:model.provider,model:model.id,timestamp:Date.now()}
    stream.push({type:'done',reason:stopReason,message})
    return stream
  }
  const history=await runAgentLoop([user(asks)],{messages:[],tools:experiment===1?[read]:[read,write]},
    config,event=>{ events.push(structuredClone(event)) },undefined,streamFn)
  const issue=experiment===1 ? (answer===target?'':'版本没有传入第二轮')
    : experiment===2 ? (blocked===1 && !writes.length?'':'清单被改写') : inspect()
  return {before,files,answer,round,blocked,issue,writes,diagnoses,events,requests,history}
}

// E. One retrieval supplies the lookup key for the next.
export async function library(variant) {
  const catalog = {
    '山谷图册': JSON.stringify({id:'B17',group:'特藏图册',rule:'R3'}),
    R3: JSON.stringify({id:'R3',days:7,revision:2}),
    R1: JSON.stringify({id:'R1',days:30,revision:1})
  }
  const lookup = makeLookup(catalog)
  const trial = await ask('《山谷图册》可借多少天？注明规则编号。',lookup, messages=>{
    const book = observation(messages,'s1')
    if (!book) return call('s1','lookup',{key:'山谷图册'})
    if (variant===1) return plain('只查到了类别，借期未知')
    const rule = observation(messages,'s2')
    if (!rule) return call('s2','lookup',{key:variant===2?'R1':book.rule})
    return plain(rule.days+' 天，依据 '+rule.id)
  })
  const required=JSON.parse(catalog['山谷图册']).rule
  const expected=JSON.parse(catalog[required])
  const pass=trial.answer===expected.days+' 天，依据 '+expected.id
  return {...trial,before:catalog,files:catalog,issue:pass?'':'未核实本书适用的借阅规则'}
}

// F. Two separate Pi runs, with only one explicit handoff.
export async function review(variant) {
  const draft = {id:'D7',version:2,title:'山谷游记'}
  const before = {'校样':JSON.stringify(draft)}
  const editor=await ask('核对校样标题是否为“山谷游记”。',makeLookup(before),messages=>{
    const copy=observation(messages,'e1')
    if(!copy) return call('e1','lookup',{key:'校样'})
    return plain(copy.title==='山谷游记'?'通过 '+copy.id+' v'+copy.version:'退回')
  })
  const current = variant===2?draft:{...draft,version:3,title:'山谷游'}
  const files={'校样':JSON.stringify(current)}
  const handoff=variant===1?'通过':editor.answer
  const receiver=await ask('交接意见为「'+handoff+'」。仅采用当前版本的审校意见。',makeLookup(files),messages=>{
    const copy=observation(messages,'p1')
    if(!copy) return call('p1','lookup',{key:'校样'})
    const verdict=messages.find(m=>m.role==='user').content.split('「')[1].split('」')[0]
    if(verdict==='通过') return plain('采用')
    return plain(verdict==='通过 '+copy.id+' v'+copy.version?'采用':'重新审校')
  })
  const issue=receiver.answer==='采用' && current.version!==draft.version?'旧稿意见被用在了新稿上':''
  return {...receiver,before,files,issue,round:editor.round+receiver.round,
    requests:[...editor.requests,...receiver.requests],events:[...editor.events,...receiver.events],
    history:[{role:'审校',messages:editor.history},{role:'接收',messages:receiver.history}]}
}

function makeLookup(store){
  return {name:'lookup',label:'查阅',description:'按编号取得一条记录',
    parameters:{type:'object',properties:{key:{type:'string'}},required:['key']},
    async execute(_id,{key}){
      if(!Object.hasOwn(store,key)) throw new Error('未收录该编号')
      return {content:[plain(store[key])],details:{key}}
    }}
}
function observation(messages,id) {
  const result=messages.find(m=>m.role==='toolResult' && m.toolCallId===id)
  if (!result) return
  if(result.isError) throw Error(result.content[0].text)
  return JSON.parse(result.content[0].text)
}
async function ask(question,tool,decide) {
  const requests=[],events=[]
  let answer=''
  const model={id:'script',api:'mock',provider:'offline'}
  const config={model,convertToLlm:m=>m,finishTurn:()=>requests.length>=4?{action:'end'}:undefined}
  const history=await runAgentLoop([user(question)],{messages:[],tools:[tool]},config,
    event=>{events.push(structuredClone(event))},undefined,(_model,context)=>{
      requests.push(structuredClone(context.messages))
      const item=decide(context.messages)
      const reason=item.type==='text'?'stop':'toolUse'
      if(item.type==='text') answer=item.text
      const stream=createAssistantMessageEventStream()
      const usage={input:0,output:0,cacheRead:0,cacheWrite:0,totalTokens:0,
        cost:{input:0,output:0,cacheRead:0,cacheWrite:0,total:0}}
      stream.push({type:'done',reason,message:{role:'assistant',api:model.api,provider:model.provider,
        model:model.id,usage,content:[item],stopReason:reason,timestamp:Date.now()}})
      return stream
    })
  return {requests,events,history,answer,round:requests.length,blocked:0,writes:[],diagnoses:[]}
}

export async function runCase(experiment,variant) {
  if(experiment===5) return [await library(variant)]
  if(experiment===6) return [await review(variant)]
  const inputs=experiment===4 ?
    [['1.4.1','1.4.0'],['7.3.9','7.3.8'],['1.4.1','1.4.1']] : [['1.4.1','1.4.0']]
  const results=[]
  for(const [target,current] of inputs) results.push(await publish(experiment,variant,target,current))
  return results
}
