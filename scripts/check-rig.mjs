import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {ids} from '../src/rig/simulation.js'
import {latestRelease} from './offline-versions.mjs'
const release=latestRelease()
assert.ok(release,'Build the offline release first')
const html=readFileSync(release.path,'utf8')
console.log('Checking',release.path)
assert.ok(html.includes('<style>')&&html.includes('旋挖钻机'))
assert.ok(html.includes('<title>工程装备制造数字孪生</title>'))
// Inspect readable release content after removing encoded assets.
const readable=html.replace(/\\\n/g,'').replace(/[a-zA-Z0-9+/]{120,}={0,2}/g,'')
if(release.version>=53){
  assert.ok(readable.includes('Engineering office staff')&&readable.includes('Turntables and staff motion'))
}
assert.ok(readable.includes('twinMark')&&readable.includes('MAIN SHOP')&&readable.includes('ENGINEERING'))
assert.ok(!html.includes('旋挖钻机制造数字孪生'))
assert.ok(!/<(?:link|script)[^>]* (?:href|src)=/.test(html))
const moduleSource=html.match(/<script type="module">([\s\S]+?)<\/script>/)[1]
const code=moduleSource.replace(/\\\n/g,'')
const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:moduleSource,encoding:'utf8',maxBuffer:2**24})
assert.equal(check.status,0,check.stderr?.slice(-300))
for(const file of [...readdirSync('public/pbr').map(name=>'pbr/'+name),'rig/mast.glb','rig/weld.glb']){
  const buf=readFileSync('public/'+file)
  assert.ok(!code.includes('/'+file)&&code.includes(buf.toString('base64')),file)
}
// Three FileLoader dispatches this browser event while reading data URIs in Node.
globalThis.ProgressEvent ??= class extends Event{constructor(type,data){super(type);Object.assign(this,data)}}
const models=[...code.matchAll(/data:model\/gltf-binary;base64,[a-zA-Z0-9+\/=]+/g)].map(m=>m[0])
const assemblies=await Promise.all(models.map(async model=>(await new GLTFLoader().loadAsync(model)).scene))
const scene=assemblies.find(group=>group.getObjectByName("RotaryRig"))
for(const part of ["WeldBed","Shuttle"])assert.ok(assemblies.some(group=>group.getObjectByName(part)),part)
for(const weight of ["Regular","Medium","Bold"])assert.ok(code.includes(readFileSync("src/rig/fonts/SC-"+weight+".otf").toString("base64")),weight)
for(const id of [...ids,'Operator','Fixture'])assert.ok(scene.getObjectByName(id),id)
if(release.version>=30){
  assert.equal(scene.getObjectByName('Operator').userData.kind,'humanoid')
  assert.ok(scene.getObjectByName('Optical_pod')&&scene.getObjectByName('Chassis'))
  assert.ok(readable.includes('人形机器人')&&readable.includes('Humanoid robot'))
  assert.doesNotMatch(readable,/人工组对|人工补焊|人工焊接|人工分拣|人工\|Manual|Manual repair/)
}
const hdr=code.match(/data:application\/octet-stream;base64,[a-zA-Z0-9+/=]+/)[0]
const env=await new HDRLoader().loadAsync(hdr)
assert.ok(env.image.width>0&&env.image.height>0)
console.log('Verified inline module, mesh hierarchy, HDR and surface textures.',html.length,'characters.')
