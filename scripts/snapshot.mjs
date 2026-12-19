import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import source from '../src/source.json' with {type:'json'}

const git = (...args) => execFileSync('git',['-C','../pi',...args],{encoding:'utf8',maxBuffer:4*1024*1024})
const verify = process.argv.includes('--check')
if (!verify) mkdirSync('public/source',{recursive:true})
for(const [key,path] of [...Object.entries(source.files).map(([k,p])=>[k,'packages/'+p]),['LICENSE','LICENSE']]) {
  const raw = git('show',source.commit+':'+path).replaceAll('\r\n','\n')
  const out = 'public/source/'+key+'.txt'
  if (verify) {
    if (raw!==readFileSync(out,'utf8').replaceAll('\r\n','\n')) throw new Error('源码不匹配 '+path)
  } else writeFileSync(out,raw)
}
console.log('Pi '+source.commit.slice(0,8)+' · '+Object.keys(source.files).length+' files'+(verify?' verified':''))
