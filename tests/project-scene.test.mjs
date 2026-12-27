import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {programInfo} from '../src/rig/projectPlan.js'

// Exercise real meshes, controls and transforms without requiring a GPU in CI.
test('Pilot geometry, focus guides and idle frame reuse survive repeated scene changes',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},plugins:[{
    name:'test-project-scene',enforce:'pre',transform(source,id){
      if(id.endsWith('/rig/projectStudio.js'))return source.replace('new T.WebGLRenderer(', 'new globalThis.RecordProject(')
    }
  }]})
  let frame,disposed=0,draws=0,marks
  const mocks={
    ResizeObserver:class{observe(){} disconnect(){}},
    devicePixelRatio:1,window:{devicePixelRatio:1},
    requestAnimationFrame:fn=>{frame=fn;return 1},cancelAnimationFrame:()=>{frame=null},
    document:{hidden:false,createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})},
    RecordProject:class{
      shadowMap={}
      domElement=Object.assign(new EventTarget(),{style:{},ownerDocument:new EventTarget(),getRootNode(){return this.ownerDocument},remove(){}})
      dispose(){disposed++}
      setPixelRatio(){} setSize(){}
      render(scene,camera){
        scene.updateMatrixWorld(true)
        assert.ok(camera.position.toArray().every(Number.isFinite))
        marks=0
        scene.traverse(o=>{
          assert.ok(o.matrixWorld.elements.every(Number.isFinite))
          if(o.visible&&o.isLine&&o.renderOrder===16)marks++
        })
        draws++
      }
    }
  }
  Object.assign(globalThis,mocks)
  t.after(()=>{for(const k of Object.keys(mocks))delete globalThis[k];return server.close()})
  const {mountProject}=await server.ssrLoadModule('/src/rig/projectStudio.js')
  const host={clientWidth:960,clientHeight:640,appendChild(){}}
  for(const [model,shop] of [[2,false],[1,false],[2,true],[2,false]]){
    const tag={style:{},dataset:{}}
    const scene=mountProject(host,tag,programInfo(model,{}),shop,null,()=>{},true)
    for(const row of [0,1,2,3,4]){
      scene.update({mode:shop?'whole':'focus',row,progress:row/4,risk:row===3})
      frame()
      if(model===2&&!shop)assert.equal(marks,[0,2,1,6,0][row])
      assert.ok(Number.isFinite(parseFloat(tag.style.left)))
    }
    frame()
    const count=draws
    frame()
    assert.equal(draws,count)
    scene.dispose()
    assert.equal(frame,null)
  }
  assert.equal(disposed,4)
})
