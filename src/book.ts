import source from './source.json' with {type:'json'}
import { lessons } from './lessons.ts'
export {lessons,source}
export type FileKey=keyof typeof source.files
export type Ref=[FileKey,number,number]
export type Section=[string,string,Ref,string]
export type Lesson={
  title:string, lead:string, flow:string[], steps:Section[], deep:string, task:string, solution:string,
  quiz:[string,string[],number,string], lab?:number
}
export const parts=[
 ['Agent 与环境','一次模型请求和一次任务之间的距离'],
 ['运行循环','状态、事件和轮末决策'],
 ['模型与上下文','模型实际看到了什么'],
 ['工具与约束','从参数校验到工具返回'],
 ['会话与记忆','哪些记录可以跨轮、跨会话恢复'],
 ['扩展与验证','在循环外检查任务结果']
]
export const routes=[
 {name:'零基础入门',desc:'先认清角色，再跟一次文件读取。遇到陌生术语可随时查表。',list:[1,2,4,9,6,14,17,24]},
 {name:'开发者精读',desc:'按源码依赖和执行顺序，从命令行一路追到测试。',list:Array.from({length:24},(_,i)=>i+1)},
 {name:'架构进阶',desc:'集中研究状态、并发、一致性和长会话的设计取舍。',list:[5,6,8,10,12,15,16,18,19,20,23,24]}
]
export const no=(i:number)=>String(i).padStart(2,'0')
export const partOf=(i:number)=>Math.floor((i-1)/4)
export const num=(i:number)=>(partOf(i)+1)+'.'+((i-1)%4+1)
export const timing=(i:number)=>[6,7,9,8,9,12,9,10,8,10,10,9,10,10,12,9,8,10,12,10,10,9,10,15][i-1]
export const minutes=(list:number[])=>list.reduce((a,b)=>a+timing(b),0)
export const unit=(i:number)=>Array.from({length:4},(_,j)=>i*4+j+1)
export const link=([key,start,end]:Ref)=>source.repo+'/blob/'+source.commit+'/packages/'+source.files[key]+'#L'+start+'-L'+end
export const labNames=['一次 Agent 运行','插话与追问','流式消息拼接','工具并发调度','会话树与分支','上下文压缩']
export const labLinks=[4,8,11,15,17,19]
