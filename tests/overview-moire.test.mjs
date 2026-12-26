import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'
import {pixelBudget} from '../src/rig/frames.js'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true}
})

test('exteriorFinish band-limits metal cladding, adds specular AA, and keeps apron clean',async()=>{
  const {exteriorFinish}=await server.ssrLoadModule('/src/rig/finishes.js')
  const metal=exteriorFinish(new T.MeshStandardMaterial(),'metal')
  const metalShader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <normal_fragment_maps>\n#include <opaque_fragment>'}
  metal.onBeforeCompile(metalShader)
  for(const token of ['rainLod1','rainLod2','roofSeamLod','wallRibLod','panelLod','fwidth(p.x)','fwidth(p.z)','dFdx(normal)','dFdy(normal)']){
    assert.ok(metalShader.fragmentShader.includes(token),'missing '+token)
  }
  assert.doesNotMatch(metalShader.fragmentShader,/smoothstep\(\.07,\.85,fwidth\(rainCoord\)\)/)

  const apron=exteriorFinish(new T.MeshStandardMaterial(),'apron')
  const apronShader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <roughnessmap_fragment>\n#include <opaque_fragment>'}
  apron.onBeforeCompile(apronShader)
  assert.doesNotMatch(apronShader.fragmentShader,/outgoingLight\s*\+=|\b(?:cos|sin|mod)\(/)
})

test('Installed concrete walls keep their own shader when cladding gains metal seams',async()=>{
  const {structures}=await server.ssrLoadModule('/src/rig/siteKit.js')
  const kit=structures(new T.Group(),'Facade')
  kit.box(0xffffff,0,0,0,1,1,1)
  kit.slab(0xffffff,2,0,0,1,1,1,0)
  const [metal,wall]=kit.finish().children.map(o=>o.material)
  const fragment=material=>{
    const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <normal_fragment_maps>\n#include <opaque_fragment>'}
    material.onBeforeCompile(shader)
    return shader.fragmentShader
  }
  assert.notEqual(metal.customProgramCacheKey(),wall.customProgramCacheKey())
  assert.match(fragment(metal),/wallRibLod/)
  assert.doesNotMatch(fragment(wall),/wallRibLod|roofSeamLod/)
})

test('workshopOptics uses 4x MSAA without post-blur FXAA on overview frames',async()=>{
  const {workshopOptics}=await server.ssrLoadModule('/src/rig/weldOptics.js')
  const mockRenderer={
    isWebGLRenderer:true,
    extensions:{has:()=>true},
    capabilities:{maxSamples:8},
    domElement:{width:1280,height:720},
    setRenderTarget(){},clear(){},render(){},
    getRenderTarget:()=>null
  }
  const effect=workshopOptics(mockRenderer)
  assert.ok(effect)
  const fs=(await import('node:fs/promises')).readFile
  const src=await fs(new URL('../src/rig/weldOptics.js',import.meta.url),'utf8')
  assert.match(src,/const samples=Math\.min\(4,renderer\.capabilities\?\.maxSamples\?\?4\)/)
  assert.doesNotMatch(src,/smoothOverview/)
  effect.dispose()
})

test('Main plant shell removes dense sub-pixel cladding ribs',async()=>{
  const {buildings}=await server.ssrLoadModule('/src/rig/buildings.js')
  const prevDoc=globalThis.document
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})}
  try{
    const root=new T.Group()
    buildings(root)
    const shell=root.getObjectByName('Main plant shell')
    assert.ok(shell)
    const pos=new T.Vector3(),quat=new T.Quaternion(),scale=new T.Vector3(),mat=new T.Matrix4()
    let thinStandingRibs=0
    shell.traverse(o=>{
      if(!o.isInstancedMesh||o.geometry.type!=='BoxGeometry')return
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,mat)
        mat.decompose(pos,quat,scale)
        const minHorizontal=Math.min(scale.x,scale.z)
        const maxSpan=Math.max(scale.x,scale.y,scale.z)
        if(minHorizontal<=0.08&&maxSpan>=10)thinStandingRibs++
      }
    })
    assert.equal(thinStandingRibs,0,'found '+thinStandingRibs+' long sub-pixel cladding ribs on Main plant shell')
  }finally{
    globalThis.document=prevDoc
  }
})

test('Ground markings avoid hairlines and perimeter uses a solid low wall without thin fence rails',async()=>{
  const {grounds}=await server.ssrLoadModule('/src/rig/grounds.js')
  try{
    const root=new T.Group()
    grounds(root,{floor:{map:new T.Texture()}})
    const estate=root.getObjectByName('Industrial estate')
    const surfaces=estate.children.filter(o=>o.material?.isMeshStandardMaterial)
    assert.equal(surfaces.length,2)
    const paint=surfaces[1]
    const p=paint.geometry.attributes.position
    let thinCount=0
    for(let i=0;i<p.count;i+=6){
      const a=new T.Vector2(p.getX(i),p.getZ(i))
      const b=new T.Vector2(p.getX(i+1),p.getZ(i+1))
      const c=new T.Vector2(p.getX(i+2),p.getZ(i+2))
      const minEdge=Math.min(a.distanceTo(b),b.distanceTo(c))
      if(minEdge>0.01&&minEdge<0.18)thinCount++
    }
    assert.equal(thinCount,0,'found '+thinCount+' hairline road/parking markings')

    const yards=estate.getObjectByName('Yards and streets')
    assert.ok(yards)
    const pos=new T.Vector3(),quat=new T.Quaternion(),scale=new T.Vector3(),mat=new T.Matrix4()
    let thinFenceRails=0
    yards.traverse(o=>{
      if(!o.isInstancedMesh||o.geometry.type!=='BoxGeometry')return
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,mat)
        mat.decompose(pos,quat,scale)
        const minCross=Math.min(scale.y,Math.min(scale.x,scale.z))
        const maxLen=Math.max(scale.x,scale.z)
        if(maxLen>=3&&maxLen<=6&&minCross<=0.12)thinFenceRails++
      }
    })
    assert.equal(thinFenceRails,0,'found '+thinFenceRails+' thin floating perimeter fence rails')
  }finally{
    await server.close()
  }
})

test('pixelBudget keeps HiDPI overview crisp and recovers under the 39ms aerial throttle',()=>{
  const b=pixelBudget()
  assert.ok(b.ratio(1.5,2505,1337)>=1.25,'expected crisp HiDPI ratio at level 0, got '+b.ratio(1.5,2505,1337))
  // Simulate startup slowdown dropping level to 1 then 2 (10 FPS -> <11 FPS threshold)
  for(let n=0;n<=60;n++)b.draw('aerial',n*100)
  assert.equal(b.reduced(),true)
  // Simulate sustained idle aerial frames at 50 ms (20 FPS under the 39ms throttle)
  for(let n=0;n<=400;n++)b.draw('aerial',7000+n*50)
  assert.equal(b.reduced(),false,'aerial overview stayed trapped at reduced resolution under idle throttle')
})
