// Bundle the same loop as the one in the reader, selecting only its transitive runtime imports.
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import source from '../src/source.json' with {type:'json'}
const git=(...args)=>execFileSync('git',['-C','../pi',...args],{encoding:'utf8'})
if (git('rev-parse','HEAD').trim()!==source.commit) throw Error('Rebuild from the pinned Pi checkout')
const pkg=resolve('../pi/packages')
const result=await build({
 stdin:{contents:`export {runAgentLoop} from "./agent/src/agent-loop.ts"
 export {createAssistantMessageEventStream} from "./ai/src/utils/event-stream.ts"`,resolveDir:pkg},
 format:'esm',target:'es2022',bundle:true,write:false,metafile:true,treeShaking:true,
 plugins:[{name:'pi-exports',setup(b){
   b.onResolve({filter:/^@earendil-works\/pi-ai$/},()=>({path:'ai',namespace:'facade'}))
   b.onLoad({filter:/.*/,namespace:'facade'},()=>({resolveDir:pkg,contents:
     ['identity','event-stream','transcript','validation'].map(u=>'export * from "./ai/src/utils/'+u+'.ts"').join('\n')}))
   b.onResolve({filter:/^@earendil-works\/pi-schema(\/formats)?$/},({path})=>({
     path:resolve(pkg,'schema/src',path.endsWith('formats')?'formats/index.ts':'index.ts')
   }))
 }}]
})
const inputs=Object.keys(result.metafile.inputs).filter(k=>k.startsWith('../pi/')).map(k=>k.slice(6))
git('diff','--exit-code',source.commit,'--',...inputs)
const licenses=readFileSync('public/source/LICENSE.txt','utf8')+'\n'+git('show',source.commit+':packages/schema/THIRD_PARTY_NOTICES/typebox-LICENSE')
const code='/*! Pi '+source.commit+'\n'+licenses+'*/\n'+result.outputFiles[0].text
writeFileSync('src/engine.mjs',code)
console.log('Built Pi loop using',inputs.length,'modules at',source.commit)
