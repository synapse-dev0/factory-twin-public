import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import {pixelBudget} from '../src/rig/frames.js'
import {programInfo} from '../src/rig/projectPlan.js'

test('projectStudio renders strictly on demand with zero idle rAF scheduling',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},plugins:[{
    name:'test-project-ondemand',enforce:'pre',transform(source,id){
      if(id.endsWith('/rig/projectStudio.js'))return source.replace('new T.WebGLRenderer(','new globalThis.RecordProject(')
    }
  }]})
  let frame=null,rafCalls=0,draws=0
  const mocks={
    ResizeObserver:class{observe(){} disconnect(){}},
    devicePixelRatio:1,window:{devicePixelRatio:1},
    requestAnimationFrame:fn=>{rafCalls++;frame=fn;return rafCalls},
    cancelAnimationFrame:()=>{frame=null},
    document:{hidden:false,createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})},
    RecordProject:class{
      shadowMap={}
      domElement=Object.assign(new EventTarget(),{style:{},ownerDocument:new EventTarget(),getRootNode(){return this.ownerDocument},remove(){}})
      dispose(){} forceContextLoss(){}
      setPixelRatio(){} setSize(){}
      render(){draws++}
    }
  }
  Object.assign(globalThis,mocks)
  t.after(()=>{for(const k of Object.keys(mocks))delete globalThis[k];return server.close()})
  const {mountProject}=await server.ssrLoadModule('/src/rig/projectStudio.js')
  const host={clientWidth:960,clientHeight:640,appendChild(){}}
  const tag={style:{},dataset:{}}
  const tick=()=>{const cb=frame;frame=null;cb()}
  const scene=mountProject(host,tag,programInfo(2,{}),false,null,()=>{},true)
  scene.update({mode:'whole',row:0,progress:0,risk:false})
  assert.ok(frame,'expected a frame scheduled after update')
  let guard=0
  while(frame&&guard++<5)tick()
  assert.ok(draws>=1,'expected at least one draw after update')
  assert.equal(frame,null,'idle settled state must not schedule another rAF')
  assert.ok(guard<=2,'should settle within 2 frames (camera sync + idle), got '+guard)
  const settledCalls=rafCalls
  const settledDraws=draws
  scene.reset()
  assert.equal(rafCalls,settledCalls+1,'reset must schedule a frame')
  guard=0
  while(frame&&guard++<5)tick()
  assert.equal(frame,null,'reset must settle with zero idle rAF')
  assert.ok(draws>=settledDraws+1)
  scene.dispose()
})

test('weldStudio and projectStudio implement visibility-aware on-demand scheduling',()=>{
  for(const file of ['weldStudio.js','projectStudio.js']){
    const src=readFileSync(new URL(`../src/rig/${file}`,import.meta.url),'utf8')
    assert.match(src,/function schedule\(\)/,file+' missing schedule()')
    assert.match(src,/document\.addEventListener\?\.\('visibilitychange'/,file+' missing visibility listener')
    assert.match(src,/document\.removeEventListener\?\.\('visibilitychange'/,file+' missing visibility cleanup')
    assert.doesNotMatch(src,/function draw\(\)\{\s*(?:if\([^)]+\)return\s+)?frame=requestAnimationFrame\(draw\)/,file+' still loops rAF unconditionally')
  }
})

test('pixelBudget shop thresholds keep steady 22 FPS crisp and recover at 26 FPS',()=>{
  const b=pixelBudget()
  const ratio=()=>b.ratio(1,1280,800)
  // 22 FPS (~45ms/frame) must NOT downshift under the calibrated 18 FPS floor.
  for(let n=0;n<=120;n++)b.draw('weld',n*45)
  assert.equal(ratio(),1)
  // Sustained <18 FPS (100ms/frame -> 10 FPS) should step down cleanly.
  for(let n=0;n<=30;n++)b.draw('weld',6000+n*100)
  assert.equal(ratio(),.85)
  // Sustained 26 FPS (~38ms/frame) should recover after 3 windows.
  b.draw(null,12000)
  for(let n=0;n<=220;n++)b.draw('weld',13000+n*38)
  assert.equal(ratio(),1)
})
