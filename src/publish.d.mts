type EventLog = {type:string,toolName?:string,toolCallId?:string,isError?:boolean,message?:{role:string,content:any}}
export type Trial={before:Record<string,string>,files:Record<string,string>,answer:string,round:number,blocked:number,issue:string,writes:Array<{id:string,path:string,text:string}>,diagnoses:string[],events:EventLog[],requests:unknown[][],history:unknown[]}
export function runCase(experiment:number,variant:number):Promise<Trial[]>
