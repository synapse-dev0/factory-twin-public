import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true}
})

const {grounds}=await server.ssrLoadModule('/src/rig/grounds.js')
const {buildFactory}=await server.ssrLoadModule('/src/factory.js')
const {palette}=await server.ssrLoadModule('/src/workshop.js')

const prevLoad=T.TextureLoader.prototype.load
T.TextureLoader.prototype.load=()=>new T.Texture()
const m=palette()
T.TextureLoader.prototype.load=prevLoad

test('outdoor material routes animate via shared tick uniform and stay hidden on overview',()=>{
  const root=new T.Group()
  const update=grounds(root,{floor:{map:new T.Texture()}})
  const route=root.getObjectByName('Outdoor material routes')
  assert.ok(route)
  assert.equal(route.children.length,2)
  const [glow,core]=route.children
  assert.ok(glow.material.isShaderMaterial&&core.material.isShaderMaterial)
  assert.equal(glow.material.uniforms.tick,core.material.uniforms.tick)

  for(const mesh of [glow,core]){
    const {position,uv,color}=mesh.geometry.attributes
    assert.ok(position.count>0&&uv.count===position.count&&color.count===position.count)
    let maxU=0
    for(let i=0;i<uv.count;i++)maxU=Math.max(maxU,uv.getX(i))
    assert.ok(maxU>30,'expected arc-length UVs in metres along outdoor routes')
  }

  update({page:0,layer:0,top:false,flow:false},180,0.5)
  assert.equal(route.visible,false)

  update({page:0,layer:2,top:false,flow:false},180,0.5)
  assert.equal(route.visible,true)
  assert.equal(glow.material.uniforms.tick.value,0.5)

  update({page:0,layer:2,top:false,flow:false},180,2.25)
  assert.equal(route.visible,true)
  assert.equal(glow.material.uniforms.tick.value,2.25)
  assert.equal(core.material.uniforms.tick.value,2.25)
})

test('indoor handoff arcs keep flowing when shift clock is frozen',()=>{
  const prevDoc=globalThis.document
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({clearRect(){},fillRect(){},fillText(){},beginPath(){},arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},save(){},restore(){},translate(){},rotate(){},fillStyle:'',strokeStyle:'',font:'',textAlign:'',textBaseline:'',globalAlpha:1,createLinearGradient:()=>({addColorStop(){}})})})}
  try{
    const root=new T.Group()
    const floors=buildFactory(root,m,true)
    const handoffs=root.getObjectByName('Handoffs')
    assert.ok(handoffs&&handoffs.children.length>0)
    const cam=new T.PerspectiveCamera()

    floors.flow(true)
    floors(14400,cam,1,null,0.5)
    assert.equal(handoffs.visible,true)
    assert.equal(handoffs.children[0].material.uniforms.tick.value,0.5)

    floors(14400,cam,1,null,2.0)
    assert.equal(handoffs.children[0].material.uniforms.tick.value,2.0)
  }finally{
    globalThis.document=prevDoc
    server.close()
  }
})
