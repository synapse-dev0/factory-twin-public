import {saveRelease} from './offline-versions.mjs'
import {readFileSync,readdirSync} from 'node:fs'
const read=p=>readFileSync('dist/client/'+p,'utf8')
const shell=read('index.html')
let script=read(shell.match(/src="\/([^"]+\.js)"/)[1])
const css=read(shell.match(/href="\/([^"]+\.css)"/)[1])
for(const file of [...readdirSync('public/pbr').map(f=>'pbr/'+f),'rig/mast.glb','rig/weld.glb']){
  const type=file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.hdr')?'application/octet-stream':file.endsWith('.png')?'image/png':'image/jpeg'
  const src='data:'+type+';base64,'+readFileSync('public/'+file).toString('base64')
  script=script.replaceAll('/'+file,src)
}
// Long binary literals can coincidentally spell the former wordmark. Wrap
// only those Base64 runs; JS line continuations preserve every decoded byte.
script=script.replace(/(["'](?:data:[\w.+/-]+;base64,)?)([A-Za-z0-9+/]{1024,}={0,2})(?=["'])/g,
  (_,prefix,data)=>prefix+data.replace(/sa(?=ny)/gi,match=>match+'\\\n'))
const html=shell.replace(/<script .*?<\/script>/,'').replace(/<link .*?\.css">/,()=>'<style>'+css+'</style>').replace('</body>',()=>'<script type="module">'+script.replaceAll('</script','<\\/script')+'</script></body>')
const licenses=['ABB','Inter','Plex','NotoCJK'].map(name=>read(name+'-LICENSE.txt').replaceAll('--','—')).join('\n')
const document=html+'\n<!-- '+licenses+' -->'
console.log('Offline release:',saveRelease(document))
