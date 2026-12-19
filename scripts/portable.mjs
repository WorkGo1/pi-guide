// Standalone edition with the same source snapshot. No network or localhost required.
import {readFileSync,writeFileSync} from 'node:fs'
import source from '../src/source.json' with {type:'json'}
const read=file=>readFileSync('dist/'+file,'utf8')
const inline=Object.fromEntries([...Object.keys(source.files),'LICENSE'].map(k=>[k,read('source/'+k+'.txt')]))
inline.mini=read('examples/mini-agent.mjs')
const icon='data:image/svg+xml;base64,'+Buffer.from(read('pi.svg')).toString('base64')
const illustration='data:image/png;base64,'+Buffer.from(readFileSync('dist/valley.png')).toString('base64')
const html=read('index.html')
const js=html.match(/<script[^>]*src="(.+?\.js)"[^>]*><\/script>/)
const css=html.match(/<link[^>]*href="(.+?\.css)"[^>]*>/)
if(!js||!css) throw Error('Missing Vite bundle')
const data=JSON.stringify(inline).replaceAll('<','\\u003c')
const bundle=read(js[1]).replaceAll('./pi.svg',icon).replaceAll('./valley.png',illustration).replace(/<\/script/gi,'<\\/script')
const standalone=html.replace('./pi.svg',icon).replace(js[0],()=>'<script>window.piOffline='+data+'</script>\n<script type="module">'+bundle+'</script>').replace(css[0],()=>'<style>'+read(css[1])+'</style>')
writeFileSync('Pi源码研读.html',standalone)
console.log('Standalone HTML · '+Math.round(Buffer.byteLength(standalone)/1024)+' KiB')
