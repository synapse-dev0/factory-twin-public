import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {drawBatches,stagedPrograms,warmPrograms,paceUploads} from '../src/rig/programWarmup.js'
import {workshopOptics} from '../src/rig/weldOptics.js'
import {createServer} from 'vite'

test('Idle shader discovery is resumable, never probes unrelated or released programs and respects its deadline',()=>{
  const calls=[]
  let linked=false
  const program=(id,ready=()=>true)=>({program:{},isReady:ready,getUniforms:()=>calls.push(id)})
  const renderer={info:{programs:[program('factory')]}}
  const lost=program('released')
  const advance=stagedPrograms(renderer,()=>renderer.info.programs.push(
    program('display',()=>linked),lost,program('weld'),program('fixture')))
  lost.program=undefined
  assert.equal(advance(Infinity),false)
  assert.deepEqual(calls,[])
  linked=true
  assert.equal(advance(-1),false)
  assert.deepEqual(calls,['display'])
  assert.equal(advance(Infinity),true)
  assert.equal(advance(Infinity),true)
  assert.deepEqual(calls,['display','weld','fixture'])
  assert.equal(stagedPrograms({},()=>{})(0),true)
})

test('Parallel compilation retains shader diagnostics and does not touch a disposed scene',async()=>{
  const renderer={info:{programs:[]},debug:{checkShaderErrors:true}}
  let count=0
  const item={program:{},isReady:()=>true,getUniforms:()=>count++}
  const task=warmPrograms(renderer,()=>{renderer.info.programs.push(item)})
  item.program=undefined
  await task
  assert.equal(count,0)
  await warmPrograms(renderer,()=>{renderer.info.programs.push({...item,program:{}})})
  assert.equal(count,1)
  assert.equal(renderer.debug.checkShaderErrors,true)
})

test('The plant precompile uses visible objects and the real lighting without changing parents or render targets',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),hidden=new T.Group()
  const mesh=new T.Mesh(),other=new T.Mesh(),lamp=new T.PointLight()
  hidden.visible=false
  hidden.add(other)
  scene.add(mesh,hidden,lamp)
  const prior={}
  let target=prior,seen
  const renderer={isWebGLRenderer:true,extensions:{has:()=>true},getRenderTarget:()=>target,setRenderTarget:v=>{target=v},
    compileAsync(root,c,lighting){
      seen=[]
      root.traverse(o=>seen.push(o))
      assert.equal(c,camera)
      assert.equal(lighting,scene)
      assert.notEqual(target,prior)
      return Promise.resolve()
    }}
  const optics=workshopOptics(renderer)
  const ready=optics.preparePlant(camera,scene)
  assert.equal(target,prior)
  await ready
  assert.ok(seen.includes(mesh))
  assert.ok(!seen.includes(other))
  assert.equal(mesh.parent,scene)
  assert.equal(other.parent,hidden)
  renderer.extensions.has=()=>false
  assert.equal(optics.preparePlant(camera,scene),undefined)
  assert.equal(optics.prepareCell(mesh,camera,scene),undefined)
  optics.dispose()
})

test('An interrupted R&D display precompile restores the previous shadow setting and draw target',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {simulationScreens}=await server.ssrLoadModule('/src/rig/simulationScreens.js')
  const monitors=[new T.Mesh(),new T.Mesh()]
  const root=new T.Group(),sample=new T.Mesh()
  root.add(sample)
  const studies=simulationScreens(monitors,{root,map:new T.Texture()},new T.Group(),null,()=>new T.Texture())
  const prior={}
  let current=prior
  const names=[]
  const renderer={shadowMap:{enabled:true},getRenderTarget:()=>current,setRenderTarget:v=>{current=v},
    compile(scene){
      assert.equal(renderer.shadowMap.enabled,false)
      assert.notEqual(current,prior)
      names.push(scene.name)
      if(names.length===2)throw Error('interrupted')
    }}
  assert.throws(()=>studies.prepareLighting(renderer,{compileEquirectangularShader(){
    assert.notEqual(current,prior)
    throw Error('interrupted lighting')
  }}),/interrupted lighting/)
  assert.equal(current,prior)
  assert.equal(renderer.shadowMap.enabled,true)
  assert.throws(()=>studies.compile(renderer),/interrupted/)
  assert.equal(renderer.shadowMap.enabled,true)
  assert.equal(current,prior)
  assert.deepEqual(names,['Tooling CAD model','Offline welding simulation'])
  let buffer
  renderer.render=()=>{
    buffer=current
    assert.ok(buffer.scissorTest)
    assert.deepEqual(buffer.scissor.toArray(),[0,0,1,1])
    assert.notEqual(current,prior)
    assert.equal(renderer.shadowMap.enabled,false)
    throw Error('interrupted draw')
  }
  assert.throws(()=>studies.prime(renderer,0).next(),/interrupted draw/)
  assert.equal(renderer.shadowMap.enabled,true)
  assert.equal(current,prior)
  assert.equal(sample.layers.mask,1)
  assert.equal(buffer.scissorTest,false)
  assert.deepEqual(buffer.scissor.toArray(),[0,0,1920,1080])
  studies.dispose(new Set())
})

test('A linked material waits for its entire submission before querying uniforms',()=>{
  const renderer={info:{programs:[]}}
  let ready=false
  const calls=[]
  const next=stagedPrograms(renderer,()=>renderer.info.programs.push(
    {program:{},isReady:()=>true,getUniforms:()=>calls.push(1)},
    {program:{},isReady:()=>ready,getUniforms:()=>calls.push(2)}))
  assert.equal(next(Infinity),false)
  assert.deepEqual(calls,[])
  ready=true
  assert.equal(next(Infinity),true)
  assert.deepEqual(calls,[1,2])
})

test('Warm-up batches preserve the full visible set and restore masks on pause, skip and error',()=>{
  const scene=new T.Scene(),hidden=new T.Group()
  hidden.visible=false
  hidden.add(new T.Mesh())
  const meshes=[new T.Mesh(),new T.Mesh(),new T.Mesh(),new T.Mesh(undefined,new T.MeshStandardMaterial())]
  meshes[1].layers.enable(4)
  scene.add(hidden,...meshes)
  const masks=()=>meshes.map(m=>m.layers.mask)
  const before=masks(),counts=[],seen=new Set()
  const check=()=>{
    const active=meshes.filter(m=>m.layers.mask)
    counts.push(active.length)
    for(const m of active)seen.add(m)
    assert.equal(hidden.children[0].layers.mask,1)
  }
  for(const _ of drawBatches(scene,check,2))assert.deepEqual(masks(),before)
  assert.deepEqual(counts,[2,1,1])
  assert.equal(seen.size,4)
  const skip=drawBatches(scene,check,1)
  skip.next()
  skip.return()
  assert.deepEqual(masks(),before)
  assert.throws(()=>drawBatches(scene,()=>{throw Error('stop')}).next(),/stop/)
  assert.deepEqual(masks(),before)
})

test('Paint and bare steel share a program but retain their own grain response',async()=>{
  const {industrialFinish}=await import('../src/rig/photometry.js')
  const m={rough:new T.Texture()}
  for(const name of ['shell','base','paint','amber','orange','iron','alloy','graphite','caution','lathe']){
    m[name]=new T.MeshStandardMaterial()
  }
  industrialFinish(m)
  const source=material=>{
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <roughnessmap_fragment>'}
    material.onBeforeCompile(shader)
    return shader
  }
  const metal=source(m.iron),paint=source(m.amber)
  assert.equal(m.iron.customProgramCacheKey(),m.amber.customProgramCacheKey())
  assert.equal(metal.fragmentShader,paint.fragmentShader)
  assert.equal(metal.uniforms.grainScale.value,.36)
  assert.equal(paint.uniforms.grainScale.value,.085)
})

test('Offscreen draws poll without blocking, release fences and cancel before the next upload',()=>{
  const render={frame:0}
  let allocated=0,freed=0,flushed=0,polls=0,closed=0
  const gl={
    SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,
    fenceSync:()=>++allocated,
    flush:()=>flushed++,
    clientWaitSync(sync,flags,timeout){
      assert.equal(flags,0)
      assert.equal(timeout,0)
      return ++polls===1?this.TIMEOUT_EXPIRED:3
    },
    deleteSync:()=>freed++
  }
  function* build(){
    try{
      yield 'prepare'
      render.frame++
      yield 'first'
      render.frame++
      yield 'second'
    }finally{closed++}
  }
  const work=paceUploads({getContext:()=>gl,info:{render}},build())
  assert.equal(work.next().value,'prepare')
  assert.equal(allocated,0)
  assert.equal(work.next().value,'first')
  assert.equal(work.next().done,false)
  assert.equal(render.frame,1)
  assert.equal(work.next().value,'second')
  assert.equal(freed,1)
  work.return()
  assert.deepEqual([allocated,flushed,freed,closed],[2,2,2,1])
})

test('Missing GPU synchronization and failed waits preserve every upload',()=>{
  const render={frame:0}
  let deleted=0
  function* draws(){for(let i=1;i<=3;i++){render.frame++;yield i}}
  const gl={fenceSync:()=>({}),flush(){},clientWaitSync:()=>-1,TIMEOUT_EXPIRED:1,deleteSync(){deleted++}}
  for(const context of [null,gl]){
    assert.deepEqual([...paceUploads({getContext:()=>context,info:{render}},draws())],[1,2,3])
  }
  assert.equal(deleted,3)
})
