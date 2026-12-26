// CPU benchmark only: real GLB parse, scene construction and first scene-graph
// update. No network, image decode, GLSL compilation or rasterization.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
const report=process.argv.includes('--profile')
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true},
  plugins:report?[{name:'measure',enforce:'pre',transform(code,id){
    if(!/\/(view|campus|engineeringOffice|cells|factory)\.js$/.test(id))return
    for(const f of ['buildFactory','lineBuilding','extension','rigModel','liveFleet','campus','engineeringOffice','wholeRig','revealScene','grounds','buildings','yardTraffic','industrialFinish','productGeometry','rigHardware']){
      code=code.replace(new RegExp('([=,])('+f+'\\([^()\\n]*\\))','g'),(m,a,b)=>a+"globalThis.timeRig('"+f+"',()=>"+b+")")
    }
    return code
  }}]:[]})
try{
  const {createWorld}=await server.ssrLoadModule('/src/rig/view.js')
  const {defaults,run}=await server.ssrLoadModule('/src/rig/simulation.js')
  const {evaluateWeek,options}=await server.ssrLoadModule('/src/rig/horizon.js')
  const timings={}
  globalThis.timeRig=(name,fn)=>{const start=performance.now();const val=fn();timings[name]=+(performance.now()-start).toFixed(1);return val}
  const bytes=readFileSync('public/rig/mast.glb')
  const model=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  GLTFLoader.prototype.loadAsync=async function(){
    const a=performance.now(),file=await this.parseAsync(model,'')
    timings.parse=+(performance.now()-a).toFixed(1);return file
  }
  T.TextureLoader.prototype.load=HDRLoader.prototype.load=()=>new T.Texture()
  const elem=(w=1440)=>Object.assign(new EventTarget(),{style:{setProperty(){}},ownerDocument:new EventTarget(),parentElement:{classList:{toggle(){}}},
    offsetWidth:w,clientWidth:w,clientHeight:744,appendChild(){},remove(){},getBoundingClientRect:()=>({width:w,left:0,top:0,height:744})})
  let frame,scene,cam,draws=0,shadows=0
  Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})},devicePixelRatio:1,matchMedia:()=>({matches:false}),
    requestAnimationFrame:fn=>{frame=fn},cancelAnimationFrame(){},ResizeObserver:class{observe(){}disconnect(){}}})
  class SceneProbe{
    shadowMap={};domElement=elem()
    setSize(){} setPixelRatio(){} setViewport(){} setClearColor(){} clear(){} clearDepth(){} dispose(){}
    render(sc,c){
      scene=sc;cam=c;sc.updateMatrixWorld();c.updateMatrixWorld();draws++
      if(this.shadowMap.needsUpdate){shadows++;this.shadowMap.needsUpdate=false}
    }
  }
  const s={page:0,stage:-1,p:defaults,sim:run(defaults),unit:1,week:evaluateWeek(defaults,options),hours:4,selected:4,focus:-1,hover:-1,explode:0,u:0,autoMotion:true,walk:-1}
  const pins=Array.from({length:21},()=>elem(0))
  const start=performance.now()
  const world=await createWorld(elem(),elem(490),elem(0),pins,()=>s,{},SceneProbe)
  const created=performance.now()
  frame(created+15)
  const first=performance.now()
  const figures=()=>{
    const counts=[];let meshes=0,nodes=0,visible=0,triangles=0
    const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    scene.traverse(()=>nodes++)
    scene.traverseVisible(o=>{
      if(!o.isMesh)return
      meshes++
      if(o.frustumCulled&&!fr.intersectsObject(o))return
      visible++
      const n=(o.geometry.index||o.geometry.attributes.position).count*(o.isInstancedMesh?o.count:1)/3
      triangles+=n
      if(report){
        const path=[]
        for(let item=o;item.parent;item=item.parent)path.unshift(item.name||item.parent.children.indexOf(item))
        counts.push([n,path.join('/')])
      }
    })
    if(report)console.error(counts.sort(([x],[y])=>y-x).slice(0,13))
    return {nodes,meshes,visible,triangles:Math.round(triangles)}
  }
  const home=figures()
  const init=+(first-start).toFixed(1)
  const result={init,build:+(created-start).toFixed(1),first:+(first-created).toFixed(1),home}
  if(report)result.timings=timings
  if(process.argv.includes('--warm')){
    const costs=[]
    let done=false
    while(!done){
      const t=performance.now()
      done=world.prepareModel()
      costs.push(performance.now()-t)
    }
    result.warm={steps:costs.length,total:Math.round(costs.reduce((a,b)=>a+b)),longest:costs.sort((a,b)=>b-a).slice(0,6).map(Math.round)}
  }
  if(process.argv.includes('--office')){
    const now=performance.now()
    Object.assign(s,{page:2,office:true,panel:true,tab:2,flow:true})
    world.redraw()
    for(let f=0;f<70;f++)frame(now+f*50)
    const capture=()=>[...cam.matrixWorld.elements,...cam.projectionMatrix.elements]
    const pose=capture()
    const pins0=pins.slice(16,19).map(p=>[p.style.left,p.style.top]).flat()
    const office=figures()
    shadows=draws=0
    let drift=0,tagDrift=0
    const moving=performance.now()
    for(let f=70;f<150;f++){
      frame(now+f*50)
      capture().forEach((n,i)=>drift=Math.max(drift,Math.abs(n-pose[i])))
      pins.slice(16,19).map(p=>[p.style.left,p.style.top]).flat().forEach((v,i)=>tagDrift=Math.max(tagDrift,Math.abs(parseFloat(v)-parseFloat(pins0[i]))))
    }
    Object.assign(result,{office,drift,tagDrift,draws,shadows,near:cam.near,msPerUpdate:+((performance.now()-moving)/draws).toFixed(2)})
  }
  console.log(JSON.stringify(result))
  world.dispose()
}finally{await server.close()}
