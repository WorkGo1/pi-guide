export type Prefs={
  done:number[]
  saved:number[]
  notes:Record<number,string>
  answers:Record<number,number>
  route:number
  last:number
  dark:boolean
  list:boolean
  size:number
  sans?:boolean
  leading?:number
  white?:boolean
}
export const defaults:Prefs={done:[],saved:[],notes:{},answers:{},route:1,last:0,dark:false,list:false,size:0}
export const storageKey='pi-guide-v1'
const validChapter=(n:number)=>Number.isInteger(n)&&n>0&&n<=24

export function mergeBackup(current:Prefs,raw:string):Partial<Prefs>{
 const file=JSON.parse(raw)
 const incoming=file?.records
 if(file?.format!==storageKey || !incoming || ![incoming.saved,incoming.done].every(
   list=>Array.isArray(list)&&list.every(validChapter)
 ))throw Error('格式不正确')
 const notes={...current.notes}
 const answers={...current.answers}
 for(const [key,note] of Object.entries(incoming.notes)){
   const n=Number(key)
   if(!validChapter(n)||typeof note!=='string')throw Error('笔记无效')
   if(!notes[n])notes[n]=note
   else if(!notes[n].includes(note))notes[n]+='\n\n【导入笔记】\n'+note
 }
 for(const [key,pick] of Object.entries(incoming.answers)){
   const n=Number(key)
   if(!validChapter(n)||typeof pick!=='number'||![0,1,2].includes(pick))throw Error('答题记录无效')
   answers[n]??=pick
 }
 return {saved:[...new Set<number>([...current.saved,...incoming.saved])],
  done:[...new Set<number>([...current.done,...incoming.done])],notes,answers}
}
export function backup(prefs:Prefs){
 const {done,saved,answers,notes}=prefs
 return JSON.stringify({format:storageKey,records:{done,saved,answers,notes}},null,2)
}
