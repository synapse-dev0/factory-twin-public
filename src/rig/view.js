import {stagedPrograms,drawBatches} from './programWarmup.js'
import {buildTechnician} from './operators'
import {frameCellSteps} from './frameCell'
import {cuttingCellSteps} from './surfaceCells'
import {orderWeld,orderAssembly} from './orderCells'
import {workbenchBackdrop} from './workbenchBackdrop.js'
import {workshopView} from './workshopView'
import {excavatorView,excavatorLabels} from './excavatorView.js'
import {designSnapshot} from './engineeringFleet'
import {productContact} from './productContact.js'
import {studioEnvironment} from './productFinish.js'
import {revealScene,placeTags} from './revealScene'
import {easeAt} from './explosion'
import {plantActivity} from './floorState'
import {weldBuffers} from './shopDetails'
import {workshopFloor} from './finishes'
import {workshopOptics} from './weldOptics'
import {transportPose,transportCell} from './outbound'
import {ticketPoint} from './ledger'
import {routeCell,parallelCell,benchIndex} from './routeCell'
import {wholeRig,sceneShift} from './wholeRig'
import {assemblyFocus} from './assemblyFocus'
import {drawingFocus} from './drawingFocus.js'
import {detailMix,cursor} from './rigSequence'
import {azimuth,elevation,explodedShot,shotController} from './explodedShot'
import {partView} from './partView'
import {updateLabels,rigLabel,bayMarkers} from './anchorLayout'
import {idleMotion} from './idleMotion'
import {office,places,stores} from './sitePlan'
import {createFrameMeter,pixelBudget} from './frames'
import {campus,waypoints,officePoint} from './campus'
import {terminals} from './engineeringOffice'
import {dispatchSun} from './dispatchInterior'
import {history} from './horizon'
import {seamMotion} from './seam.js'
import {robot} from '../manipulator'
import * as T from 'three'
import {industrialFinish,localLighting} from './photometry'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {buildFactory,centers} from '../factory'
import {lineBuilding} from '../hallInterior'
import {vec,box,group,batch,palette,shaft,decal,ease} from '../workshop'
import {pathPose,distanceOf} from '../cameraPath'
import {cell,prepareRigModel,asset,weldPos} from './cells'
import {stationPart,ids,locations,mapIndex,activeStep,deliveries,WHOLE,fittingPart,operation} from './simulation'

// Cut, prep, weld, mill, coat, assembly. The large booths and assembly
// lane need a wider lit volume and more skylight than the welding bench.
const cellGrade=[.82,.91,1,.97,.67,.72]
const shadowSpan=[6.4,5.8,5.2,5.8,9.8,14]
const framePosition=[-31,-16.1]
const framePass=s=>!s.mxJob&&s.stage===2&&s.selected===6&&operation(2,6,s.u).op===1
export const showsProjection=page=>page===1

const tap=(el,click)=>{
  let start=null
  el.addEventListener('pointerdown',e=>{
    start=e.button===0&&e.isPrimary!==false?{x:e.clientX,y:e.clientY,id:e.pointerId}:null
  })
  el.addEventListener('pointercancel',()=>{start=null})
  el.addEventListener('pointermove',e=>{
    if(start&&(start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>5))start=null
  })
  el.addEventListener('pointerup',e=>{
    const down=start
    start=null
    if(e.button!==0||!down||e.pointerId!==down.id||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return
    const b=el.getBoundingClientRect()
    click(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height))
  })
}
function facility(s){
  if(s.viewed?.where==='STOCK')return [-66,8,-82]
  if(s.routing==='MM'&&s.branch===1)return [9,7,-82]
  if(s.route&&s.spot>=0){
    const [x,z]=s.spot===2&&s.selected===6?framePosition:locations[s.spot];return [x,1.3,z]
  }
  return waypoints[s.nodeKey]||officePoint
}
function extension(world,m,source){
  const annex=group(world),benches=[],rigs=group(annex),welders=[]
  const arcLight=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 st;void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;void main(){
      float d=length(st);
      vec3 c=vec3(.32,.66,1.)*exp(-9.*d)+vec3(1.,.95,.83)*exp(-38.*d);
      gl_FragColor=vec4(c,1.-smoothstep(.17,.49,d));}`
  })
  const arcPlane=new T.PlaneGeometry(1,1)
  function weldingPass(parent,drive,i){
    const arc=new T.Mesh(arcPlane,arcLight)
    arc.name='Arc '+i;parent.add(arc)
    const target=vec(0,0,0)
    welders.push((t,camera,enabled,work)=>{
      const on=i===6?work.frameOn:work.busy[2]>i/2
      t=on?work.clocks[2]:0
      const phase=(t*.105+i*.286)%1
      const working=on&&phase<.67
      const f=working?phase/.67:1-ease(phase,.67,1)
      const lift=working?0:.52*Math.sin((phase-.67)*Math.PI/.33)
      target.set((f-.5)*(i===6?1.3:3.12),(i===6?1.52:1.315)+lift,i===6?-.36:-.24)
      drive(target)
      arc.visible=enabled&&working
      arc.position.copy(target)
      arc.quaternion.copy(camera.quaternion)
      arc.scale.setScalar(5.7+.72*Math.sin(t*22+i*2))
    })
  }
  for(const [x,z,w,d] of stores){
    box(annex,m.base,x,.01,z,w,.18,d)
    box(annex,m.graphite,x,4,z-d/2,w,8,.23)
    for(const s of [-1,1])box(annex,m.iron,x+s*w/2,4,z,.25,8,d)
    for(let j=0;j<w-1;j+=4){
      if(x<0||x-w/2+j!==4)box(annex,m.alloy,x-w/2+j,4,z+d/2,.19,8,.19)
      box(annex,m.led,x-w/2+j+2,7.38,z+d/2,3.76,.09,.11)
    }
    for(let j=-2;j<=2;j++)box(annex,m.caution,x+j*1.5,.023,z+d/2+5,.069,.06,9.8)
  }
  for(let x=-91;x<-42;x+=6.3)for(let j=0;j<6;j++){
    box(annex,m.iron,x,.33+j*.79,-82,5.9,.58,9.25)
    box(annex,m.caution,x,.65+j*.79,-82,6.16,.11,9.36)
  }
  for(let i=0;i<10;i++){
    const [x,z]=weldPos[i],g=group(annex,x,.11,z);benches.push(g)
    g.add(asset(source,'Fixture'))
    box(g,m.iron,0,.998,0,4.8,.04,.49)
    for(let sign of [-1,1]){
      box(g,m.alloy,0,1.12,sign*.24,4.8,i===0?.11:.31,.047)
      if(i>5)for(let j=0;j<4;j++)box(g,m.graphite,-1.87+j*1.15,1.349,0,.057,.15,.59)
    }
    if(i>=3)box(g,m.paint,0,1.294,0,4.8,.051,.52)
    if([0,2,4].includes(i)){
      const drive=robot(g,m,0,-2.25,false,true,m.weldEnamel)
      weldingPass(g,drive,i)
      for(let k of [-1,1]){
        box(g,m.caution,3.69*k,1.01,-1.24,.08,2,.08)
        box(g,m.graphite,k*3.69,1.92,-1.24,.1,.08,4.87)
      }
    }else if(i!==8){
      const unit=asset(source,'Operator')
      unit.position.z=1.25;g.add(unit)
      const pod=unit.getObjectByName('Optical_pod')
      const probe=group(unit,0,1.12,-.481)
      probe.rotation.x=-.34
      box(probe,m.carbon,0,0,0,.251,.094,.051,.014)
      box(probe,m.green,0,.018,.026,.116,.009,.004)
      welders.push((t,camera,enabled,work)=>{
        if(!g.visible)return
        const phase=work.clocks[2]*1.3+i
        const active=work.busy[2]>0
        pod.rotation.y=active?.315*Math.sin(phase):0
        pod.rotation.x=active?-.32-.153*Math.cos(phase*1.5):-.32
      })
    }
    if(i===8){
      for(let k of [-1,1])box(g,m.base,k*3.32,1.45,0,.38,2.87,1.5)
      box(g,m.caution,0,2.96,0,6.97,.48,1.55)
      for(let k of [-1,1])shaft(g,m.lathe,k*1.85,2.12,0,.21,1.4)
    }
    batch(g)
    decal(g,'HJ   '+String(i+1).padStart(2,'0'),0,.011,2.45,2.15,.54,'#eee','floor','#2e3943')
    for(let s of [-1,1])box(annex,m.caution,x,.129,z+3.46*s,10.41,.017,.06)
  }
  for(const z of [-45.8]){
    for(let x=-31;x<10;x+=9.35){
      box(annex,m.graphite,x,.51,z,7,1,2.4)
      for(let i=0;i<4;i++)box(annex,i%2?m.alloy:m.base,x,1.214+i*.28,z,6.153,.239,1.324)
      box(annex,m.paint,x,1.55,z-1.818,1.02,3.1,1.04)
    }
  }
  // The frame uses its own bench west of the mast cells. Keep its
  // lightweight assembly visible when the camera is following another line.
  const frame=group(annex,framePosition[0],.018,framePosition[1])
  frame.name='Sheave line'
  const fixture=asset(source,'Fixture'),crown=asset(source,'Crown')
  fixture.scale.y=.77
  crown.position.set(-3.6,-13.45,0)
  frame.add(fixture,crown)
  box(frame,m.iron,0,.95,0,2.38,.4,.978)
  weldingPass(frame,robot(frame,m,0,-2.2,false,true,m.weldEnamel),6)
  decal(frame,'SF   /   01',0,.023,2.45,2.15,.54,'#eee','floor','#2e3943')
  for(let x of [65,82,98]){
    const g=group(rigs,x,0,43)
    const machine=asset(source,'RotaryRig')
    if(x===65)for(let id of ['Crown','Upper','Middle','Ropes','Kelly','Drive'])machine.getObjectByName(id).visible=false
    g.add(machine)
  }
  weldBuffers(annex,m,weldPos.slice(0,8))
  batch(annex)
  return (op,covered,inFrame,t,camera,aerial,work)=>{
    rigs.visible=!covered
    frame.visible=!inFrame
    benches.forEach((b,i)=>b.visible=i!==op)
    welders.forEach(update=>update(t,camera,aerial||work.day||work.shiftView,work))
  }
}
function liveFleet(world,m){
  const vehicles=Array.from({length:4},(_,i)=>{
    const wagon=group(world)
    box(wagon,m.graphite,0,.34,0,4.35,.68,2.27,.073)
    box(wagon,m.amber,0,.63,0,4.56,.46,2.32,.04)
    for(const s of [-1,1]){
      for(const x of [-1.49,0,1.49])shaft(wagon,m.rubber,x,.28,s*1.09,.28,.197,'z')
      box(wagon,m.led,2.3*s,.63,0,.022,.1,1.51)
    }
    decal(wagon,'AGV   0'+(i+1),0,.89,0,2.87,.83,'#191716','floor')
    const load=box(wagon,m.alloy,0,1.21,0,4.8,.64,1.44)
    return {wagon,load}
  })
  const update=(enabled,s)=>{
    const fleet=!enabled?[]:s.ticket?Array.from({length:4},(_,i)=>i===s.ticket.vehicle-1?ticketPoint(s.ticket,s.hours*3600):null):deliveries(s.sim,s.hours*3600)
    vehicles.forEach(({wagon,load},i)=>{
      const v=fleet[i]
      wagon.visible=!!v
      if(!v)return
      wagon.position.set(v.x,0,v.z)
      wagon.rotation.y=v.heading
      wagon.userData.job={...v,vehicle:i+1}
      load.visible=v.loaded
      load.scale.x=s.p.length/1000
    })
    return fleet.find(v=>v?.loaded)
  }
  update.hit=ray=>{
    const target=ray.intersectObjects(vehicles.filter(v=>v.wagon.visible&&v.load.visible).map(v=>v.load),false)[0]
    return target?.object.parent.userData.job
  }
  return update
}
// This close-up reuses the actual installed plate buffer, including both bores.
function plateDetail(scene,m){
  const detail=group(scene)
  const steel=m.alloy.clone()
  steel.color.setHex(0xc4d2dd);steel.metalness=.52;steel.roughness=.53
  const part=new T.Mesh(undefined,steel)
  detail.add(part)
  const ink=new T.MeshBasicMaterial({color:0x7affd4,side:T.DoubleSide})
  const near=group(detail)
  const circle=new T.Mesh(new T.RingGeometry(.028,.031,64),ink)
  near.add(circle)
  for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    box(near,ink,.043*Math.cos(a),.043*Math.sin(a),0,.015,.0016,.001).rotation.z=a
  }
  const distance=box(detail,ink,0,.115,.011,1,.002,.001)
  const bars=[0,1].map(()=>box(detail,ink,0,.084,.011,.0015,.116,.001))
  return (mode,rig,p)=>{
    detail.visible=!!mode
    if(!mode)return
    if(!part.geometry.attributes.position)part.geometry.dispose()
    part.geometry=rig.sideplate.geometry
    const left=-p.length/2000,offset=p.hole/1000
    near.position.set(left+offset,0,.011)
    bars[0].position.x=left;bars[1].position.x=near.position.x
    distance.scale.x=offset;distance.position.x=left+offset/2
  }
}
function halo(root){
  const tick=[]
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48
    for(let r of [5.89,i%8?5.981:6.18])tick.push(vec(Math.cos(a)*r,.001,Math.sin(a)*r))
  }
  const line=new T.LineSegments(new T.BufferGeometry().setFromPoints(tick),new T.LineBasicMaterial({color:0x8fbab2,transparent:true,opacity:.61}))
  root.add(line)
  for(const [r,opacity] of [[4.89,.33],[5.21,.65],[5.83,.33],[6.25,.17]]){
    const ring=new T.Mesh(new T.RingGeometry(r,r+.023,160),new T.MeshBasicMaterial({color:0x7fe5d7,transparent:true,opacity,side:T.DoubleSide,depthWrite:false}))
    ring.rotation.x=-Math.PI/2;root.add(ring)
  }
}
// The initial mount consumes this request once. A new world must never
// inherit a disposed texture or a model owned by another canvas.
let pendingPlant
export function preloadPlant(){
  if(pendingPlant)return
  const mast=new GLTFLoader().loadAsync('/rig/mast.glb')
  // Loading may fail before React mounts. The await in createWorld still
  // propagates the original failure to the loading overlay.
  mast.catch(()=>{})
  let settle
  const sky=new Promise(resolve=>{settle=resolve})
  const HDR=new HDRLoader().load('/pbr/machine_shop_02_hdri.hdr',settle,undefined,()=>settle(null))
  pendingPlant={mast,HDR,sky}
}
export async function createWorld(host,zone,platePin,pins,read,actions,Renderer=T.WebGLRenderer,weldLink){
  let dirty=true,disposed=false
  const redraw=()=>{dirty=true}
  preloadPlant()
  const {mast,HDR,sky}=pendingPlant
  pendingPlant=null
  const factory=new T.Scene()
  const environmentReady=sky.then(tex=>{
    if(!tex||disposed)return
    tex.mapping=T.EquirectangularReflectionMapping
    factory.environment=tex
    redraw()
  })
  const m=palette(redraw)
  const {scene:source}=await mast
  let extra,manual=false,reportedManual=false
  // Keep the high resolution cell out of the initial parse and GPU upload.
  // The regular fixture stays available if the detail asset cannot be decoded.
  function requestBed(){
    if(extra||source.getObjectByName('WeldBed'))return
    extra=new GLTFLoader().loadAsync('/rig/weld.glb').then(({scene})=>{
      if(disposed||!scene.getObjectByName('WeldBed'))return
      scene.traverse(o=>{
        if(!o.isMesh)return
        sharedGeo.add(o.geometry);sharedMats.add(o.material)
      })
      source.add(scene)
      if(read().stage===2||read().routing==='MM'){oldKey='';redraw()}
    }).catch(error=>console.warn('Weld detail unavailable',error))
  }
  let pose,trip,focused=null,station=null,w=0,h=0,t=0,last=0,raf,oldKey='',oldView='',oldLang,oldFocus
  const render=new Renderer({antialias:true,powerPreference:'high-performance'})
  const frames=createFrameMeter(),budget=pixelBudget()
  document.addEventListener?.('visibilitychange',frames.pause)
  render.autoClear=false;render.localClippingEnabled=true
  render.toneMapping=T.ACESFilmicToneMapping
  render.toneMappingExposure=1.04
  render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap;render.shadowMap.autoUpdate=false
  host.appendChild(render.domElement)
  const camera=new T.PerspectiveCamera(32,1,.04,1400),controls=new OrbitControls(camera,render.domElement)
  controls.addEventListener('start',()=>{
    manual=true
    const cur=read()
    if(!reportedManual&&cur?.page===0&&!cur.top){
      reportedManual=true
      actions.onCameraAdjusted?.(true)
    }
  })
  controls.maxPolarAngle=1.5;controls.addEventListener('change',redraw)
  const product=new T.Scene(),pc=new T.OrthographicCamera(-10,10,10,-10,.1,180)
  const pcControls=new OrbitControls(pc,zone)
  pcControls.enablePan=false;pcControls.minZoom=.58;pcControls.maxZoom=3;pcControls.maxPolarAngle=1.82
  pcControls.addEventListener('change',redraw)
  const motion=idleMotion(host.parentElement?.parentElement||render.domElement,controls,pcControls,redraw)
  const up=vec(0,1,0)
  let activity=0,officeTime=0,firstPaint=null,lost=false
  const orbitBy=(ctrl,radians)=>{
    const c=ctrl.object
    c.position.sub(ctrl.target).applyAxisAngle(up,radians).add(ctrl.target)
    c.lookAt(ctrl.target)
  }
  let studioMap=null,contact=null
  m.selection.color.set(0x66e3c8);m.selection.emissive.set(0x208973)
  m.floor.roughness=.62
  m.orange.color.set(0xe2e5e4)
  industrialFinish(m)
  // Dedicated enamel for the welding links and their distant proxies.
  m.weldEnamel=m.amber.clone()
  m.weldEnamel.name='Robot enamel'
  m.weldEnamel.color.setHex(0xe78b13)
  m.weldEnamel.metalness=.19;m.weldEnamel.roughness=.42
  m.weldEnamel.onBeforeCompile=m.amber.onBeforeCompile
  m.weldEnamel.customProgramCacheKey=m.amber.customProgramCacheKey
  const plant=group(factory),floors=buildFactory(plant,m,true),inside=lineBuilding(factory,m)
  plant.traverse(v=>{if(v.isMesh&&v.material?.map===m.floor.map&&v.material?.roughnessMap===m.floor.roughnessMap)workshopFloor(v.material)})
  const annex=extension(factory,m,source),fleet=liveFleet(factory,m)
  const updateCampus=campus(factory,m)
  const cropWorkshop=workshopView(plant.getObjectByName('Workshop'))
  // R&D and product inspection share the same assembled rig. Only inspection
  // needs the picking meshes, exploded view and projection overlays.
  const assembly=prepareRigModel(source,true)
  let model,breakdown,components,references,excavator
  function prepareModel(){
    if(model)return true
    const next=assembly.next()
    if(next.done){
      model=next.value
      model.root.traverse(o=>{if(o.isMesh&&o!==model.sideplate)sharedGeo.add(o.geometry)})
      product.add(model.root)
    }
    return next.done
  }
  function assembled(){
    while(!prepareModel()){/* direct navigation can overtake the warm-up */}
    return model
  }
  function ensureProjection(){
    if(breakdown)return
    assembled()
    breakdown=partView(product,model.palette)
    components=wholeRig(product,model)
    references=revealScene(product,model)
  }
  const shots=shotController(pc,pcControls)
  const lens=assemblyFocus(pc,pcControls,ids.length)
  const pickedPart=drawingFocus(product)
  let priorStudio=false,priorClock=-1
  let preset=null
  const takeover=()=>{lens.interrupt();preset=null;if(read()?.sequence||read()?.orbitActive)actions.pauseReveal?.()}
  // A tap on the mesh is an inspection, not a camera gesture. OrbitControls
  // fires "start" even for a tap, so only hand off on real drag or zoom.
  let press=null
  const beginDrag=e=>{press=[e.clientX,e.clientY]}
  const stopDrag=()=>{press=null}
  const checkDrag=e=>{
    if(press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])>5){stopDrag();takeover()}
  }
  const gestures={pointerdown:beginDrag,pointermove:checkDrag,pointerup:stopDrag,pointercancel:stopDrag,wheel:takeover}
  for(const [event,listener] of Object.entries(gestures))zone.addEventListener(event,listener)
  function productView(mode){
    lens.interrupt()
    if(mode==='orbit'){preset=null;motion.startOrbit();redraw();return}
    const from=new T.Spherical().setFromVector3(pc.position.clone().sub(pcControls.target))
    const delta=(mode==='front'?0:.66)-from.theta
    preset={from,aim:pcControls.target.clone(),start:performance.now(),yaw:Math.atan2(Math.sin(delta),Math.cos(delta)),angle:mode==='front'?Math.PI/2:1.15,zoom:pc.zoom}
    redraw()
  }
  const guide=group(product),detail=plateDetail(product,m)
  halo(guide)
  let lastMode=0
  factory.environmentIntensity=.8;product.environmentIntensity=.92
  factory.fog=new T.Fog(0x415365,85,445);factory.background=new T.Color(0x415365)
  function light(scene){
    const a=new T.DirectionalLight(0xfff4e6,2.43),b=new T.DirectionalLight(0xddeeff,1.68)
    a.position.set(-13,24,18);b.position.set(1,3,-4)
    scene.add(a,b,new T.HemisphereLight(0xf2f7ff,0x8a909a,1.07),a.target)
    return a
  }
  const sun=light(factory),keyLight=light(product)
  const bounce=product.children.find(o=>o.isDirectionalLight&&o!==keyLight)
  const skylight=product.children.find(o=>o.isHemisphereLight)
  const rim=new T.DirectionalLight(0xd5ecff,0)
  product.add(rim);rim.position.set(9,5,-11)
  const skyHaze=new T.Color(0x8496a5),hallHaze=new T.Color(0x313941)
  const taskLight=new T.PointLight(0xfff7ed,0,10,2)
  factory.add(taskLight)
  const lightCell=localLighting(factory)
  const fill=factory.children.find(o=>o.isDirectionalLight&&o!==sun)
  const ambient=factory.children.find(o=>o.isHemisphereLight)
  let optics=workshopOptics(render),processLight=null
  let shadowKey='',roofAmount=0,roofCap=1,roofTarget=1,roofAnim=null
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.012;sun.shadow.bias=-.00024
  const bg=new T.Scene(),screen=workbenchBackdrop(true),wash=screen.material
  bg.add(screen)
  const ray=new T.Raycaster(),groundPlane=new T.Plane(vec(0,1,0),0)
  const hit=p=>{
    if(!breakdown)return null
    ray.setFromCamera(p,pc)
    if(excavator?.root.visible)return excavator.pick(ray,read().unitFocus?read().selected:-1)
    if(breakdown.root.visible){
      const pick=breakdown.pick(ray)
      if(pick||!model.root.visible)return pick
    }
    const preferred=read().unitFocus?read().selected:-1
    const part=components.pick(ray,preferred)
    // Raycaster also traverses invisible children. Omit the retired shells
    // so a mesh that has handed over to its components cannot steal a hit.
    const unit=ray.intersectObjects(model.units.filter(u=>u.visible),true)
      .find(i=>i.object.isMesh&&i.object.visible&&i.object.material.opacity>(components.pack.visible?.13:.04))
    if(part&&(part.index===preferred||!unit||part.distance<=unit.distance))return part
    return unit?.object.userData.index
  }
  tap(zone,p=>{
    const s=read()
    if(s.chapter!=null||!showsProjection(s.page)||s.inspect)return
    const picked=hit(p)
    if(picked!=null){
      if(typeof picked==='object')actions.piece(picked)
      else actions.part(picked)
    }else if(s.page===1&&s.drill&&(s.unitFocus||s.excavator&&s.scope))actions.part(WHOLE)
  })
  const spotlight=i=>{
    const s=read()
    if(s.page===1&&s.explode>.73&&!s.scope&&s.spotlight!==i)actions.spotlight?.(i)
  }
  const exitRig=()=>spotlight(-1)
  const onHover=e=>{
    if(read().chapter!=null||e.buttons||!showsProjection(read().page)||read().inspect)return
    const b=zone.getBoundingClientRect(),i=hit(new T.Vector2((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height))
    zone.style.cursor=i==null?'grab':'pointer'
    spotlight(typeof i==='number'?i:i?.index??-1)
  }
  zone.addEventListener('pointermove',onHover)
  zone.addEventListener('pointerleave',exitRig)
  tap(render.domElement,p=>{
    const s=read()
    if(s.chapter!=null||s.page===1||s.stage>=0||s.work||s.dispatchView||trip)return
    ray.setFromCamera(p,camera)
    if(s.layer===2||s.page===2&&s.tab===1){
      const cargo=fleet.hit(ray)
      if(cargo&&actions.cargo){actions.cargo(cargo);return}
    }
    const hitBox=(x,y,z,w,h,d)=>ray.ray.intersectBox(new T.Box3(vec(x-w/2,y,z-d/2),vec(x+w/2,y+h,z+d/2)),new T.Vector3())
    if(s.office){
      if(s.officeDesk===3)return
      // Intersect the rear displays before the horizontal work surface.
      for(const [i,[x,width]] of terminals.entries()){
        if(hitBox(office[0]+x,5.16,office[1]-4.96,width,2.46,.22)){
          actions.desk?.(i)
          return
        }
      }
      const desk=ray.ray.intersectPlane(new T.Plane(vec(0,1,0),-5.25),new T.Vector3())
      if(!desk)return
      const x=desk.x-office[0]
      if(x>=6.03&&x<=11.97&&Math.abs(desk.z-office[1]-1.17)<.99){
        actions.desk?.(3)
        return
      }
      if(x>=-3.5&&x<=21.5&&Math.abs(desk.z-office[1])<6.6)
        actions.desk?.(x<4.43?0:x<13.57?1:2)
      return
    }
    const room=hitBox(office[0]+1.5,0,office[1],41,12,13)
    const shop=hitBox(0,0,0,216,s.page===0&&!s.flow&&!s.top?19:.2,128)
    const near=(a,b)=>a&&(!b||a.distanceTo(camera.position)<b.distanceTo(camera.position))
    if(near(room,shop)){actions.office?.();return}
    for(const [i,[x,z,w,d]] of stores.entries()){
      const hit=hitBox(x,0,z,w,8,d)
      if(!near(hit,shop))continue
      if(i===0)actions.receive?.()
      else actions.station(2,hit.x<9?8:9)
      return
    }
    if(!shop)return
    const v=ray.ray.intersectPlane(groundPlane,vec(0,0,0))
    const cut=v&&Math.abs(v.x)<=108&&Math.abs(v.z)<=64
    const p0=(cut||s.top||s.flow||s.page!==0)?v||shop:shop
    const bay=p0.x< -42?(p0.z<0?0:1):p0.x<26?(p0.z<0?3:2):(p0.z<0?4:5)
    actions.station(mapIndex.indexOf(bay))
  })
  function resetProduct(){
    lens.reset()
    shots.reset()
    preset=null
    const {inspect,p,drill}=read()
    if(drill&&read().scope&&!inspect){
      pcControls.target.set(0,0,0)
      pc.position.setFromSphericalCoords(34,Math.PI/2-elevation,azimuth)
    }else if(inspect){
      pcControls.target.set(inspect===2?-p.length/2000+.21:0,0,0)
      pc.position.copy(pcControls.target).add(inspect===2?vec(-1,1.65,9):vec(3.2,4.1,9))
    }else{
      pc.position.set(12.2,13.82,29)
      pcControls.target.set(.16,7.55,0)
    }
    pc.zoom=1;pcControls.update();pc.updateProjectionMatrix();redraw()
  }
  resetProduct()
  function processShot(s){
    return !!station?.shot&&s.stage>=0&&!s.work&&s.chapter==null&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  function manualStation(s){
    if(!station?.manualAim||s.chapter!=null)return false
    if(s.work)return !s.work.auto&&s.work.mode!=='press'
    if(s.stage!==2)return false
    return s.selected===6?!framePass(s):![0,2,4,8].includes(activeStep(2,s.u))
  }
  function driveStation(s,k,distance){
    if(s.work)station.update(s.routeU,s.routeU*10,0,distance)
    else station.update(s.u,s.u*60,s.stage===2?k:undefined,distance)
  }
  function framing(s){
    const design=s.page===1,planning=s.page===2,zoom=s.stage>=0
    const area=s.panel?Math.min(432,Math.max(326,w*.33)):0
    const home=s.page===0,mobile=w<790,stacked=w<=600&&!zoom&&!s.panel
    const width=home?w:mobile?(zoom?w*.78:w):(planning||design?w-area:w*(zoom?.76:.672))
    const center=width/w/2
    const pos=facility(s)
    if(s.dispatchView){
      const look=transportPose(s.routeU).pivot
      return {look,span:Math.max(mobile&&s.panel?36:19,30*h/width),direction:vec(.94,.8,-.85).normalize(),fov:34,x:.5-center,y:mobile&&s.panel?.205:-.005,cover:0}
    }
    if(s.chapter!=null){
      // Keep one uninterrupted viewport. Leave room for the text on the
      // left or below the model on narrow displays.
      const vertical=w<760&&w<=1.2*h
      const available=vertical?w:w*.65
      const x=vertical?0:-.174
      const y=vertical?.226:.006
      const fit=(height,breadth)=>Math.max(height/(vertical?.43:.92),breadth*h/available)
      if(s.chapter===1)return {look:vec(0,1,0),span:fit(169,304),direction:vec(-1.23,.92,1).normalize(),fov:19,x,y,cover:0}
      if(zoom){
        const weld=s.stage===2
        return {look:focused.position.clone().add(vec(...station.look)),
          span:fit(station.span,weld?8.5:16.5),direction:vec(...station.eye).normalize(),
          fov:weld?33:40,x,y,cover:0}
      }
      return {look:vec(0,5,-2),span:fit(180,291),fov:24,direction:vec(.51,.82,1).normalize(),x,y,cover:0}
    }
    if(processShot(s)){
      const detail=station.shot()
      const visible=mobile&&s.panel?h*.48:Math.max(h-117,h*.72)
      const span=Math.max(detail.span*h/visible,detail.width*h/width)
      return {look:focused.position.clone().add(detail.look),span,direction:detail.eye.clone().normalize(),
        fov:35,x:.5-center,y:mobile&&s.panel?.215:25/h,cover:0}
    }
    if(manualStation(s)){
      // Look past the near shoulder. Both grippers and the leading edge of
      // the work remain in view without disturbing a user-controlled orbit.
      const still=matchMedia('(prefers-reduced-motion: reduce)').matches
      const frame=s.work?s.work.line==='SF'&&s.work.b===0:s.selected===6
      const visible=mobile&&s.panel?h*.48:Math.max(h-117,h*.72)
      const aim=still?vec(0,1.19,.54):station.manualAim
      const fitting=s.work?['cover','fit','bracket'].includes(s.work.mode):
        frame?operation(2,6,s.u).op===0:[1,3,6].includes(activeStep(2,s.u))
      const grinding=s.work?s.work.mode==='grind':frame?operation(2,6,s.u).op===3:activeStep(2,s.u)===9
      const close=!still&&!fitting
      const span=Math.max((close?1.68:2.5)*h/visible,(still&&!frame?7.25:close?2.79:3.79)*h/width)
      const eye=close&&grinding?vec(-1,.21,.61):frame?vec(-.91,.265,close?.49:.77):vec(-1,.32,close?.33:.54)
      return {look:focused.position.clone().add(aim),span,direction:eye.normalize(),
        fov:34,x:.5-center,y:mobile&&s.panel?.215:25/h,cover:0}
    }
    if(s.work){
      const windowH=mobile&&s.panel?h*.48:h*.81
      const span=Math.max(station.span*h/windowH,(station.width||8.75)*h/width)
      return {look:focused.position.clone().add(vec(...station.look)),span,direction:vec(...station.eye).normalize(),fov:36,x:.5-center,y:mobile&&s.panel?.21:-.024,cover:0}
    }
    if(s.office&&terminals[s.officeDesk]){
      // Frame the whole live board and the consoles below it, using only
      // the part of the viewport not covered by controls.
      const [x,breadth]=terminals[s.officeDesk],stack=mobile&&s.panel
      const span=Math.max(stack?11.8:5.5,(breadth+1.6)*h/width)
      return {look:vec(office[0]+x,5.94,office[1]-3.36),span,
        direction:vec(0,s.officeDesk===1?.55:.39,1).normalize(),fov:35,x:.5-center,y:stack?.237:-.021,cover:0}
    }
    if(s.office&&s.officeDesk===3){
      // Look over the near row of seats, keeping the whole coordination
      // table and both delegates inside the free portion of the viewport.
      return {look:vec(office[0]+9,5.64,office[1]+1.1),span:Math.max(5.25,9.9*h/width,mobile&&s.panel?12:0),
        direction:vec(.06,.94,1).normalize(),fov:35,x:.5-center,y:mobile&&s.panel?.24:-.018,cover:0}
    }
    const room=s.office||planning&&s.tab===0||s.route&&pos===officePoint
    const region=s.route&&!room
    if(room||region){
      const look=room?vec(office[0]+8.97,5.64,office[1]-.15):vec(...pos)
      const detail=s.locate&&s.spot<0
      const span=room?Math.max(13.5,mobile&&s.panel?29:0,30.65*h/width):Math.max(detail?32:67,(mobile?146:80)*h/width)
      return {look,span,fov:room?35:29,direction:room?vec(.075,.622,1).normalize():vec(.34,1,.65).normalize(),x:.5-center,y:mobile&&s.panel?.231:-.026,cover:0}
    }
    const high=home&&!s.top?[-1.23,.92,1]:[.51,.82,1]
    const north=s.top?[0,1,.003]:zoom?station.eye:high
    const workingHeight=Math.max(185,h-109)
    const siteSpan=s.top?Math.max(345,398*h/width):Math.max(194,334*h/width)
    const span=home?siteSpan:zoom?Math.max(station.span*h/workingHeight,station.span*(s.stage===5?.86:1.57)*h/width):Math.max(mobile&&s.panel?442:stacked?450:195,(planning?321:304)*h/width)
    const target=zoom?focused.position.clone().add(vec(...station.look)):home?(s.top?vec(0,5,5):vec(0,1,0)):vec(0,5,-2)
    if(framePass(s)){
      // The robot works on the rear cheek. Look down the seam from the
      // open side of the cell, inside the perimeter fence.
      return {look:focused.position.clone().add(vec(0,1.59,-.62)),span:span*.82,
        direction:vec(-1,.35,-.74).normalize(),fov:37,x:.5-center,y:25/h,cover:0}
    }
    if(s.stage===2&&s.selected===4&&activeStep(2,s.u)===4){
      const pass=seamMotion(s.p,s.u)
      const follow=s.shot==='follow'?1:s.shot==='wide'||matchMedia('(prefers-reduced-motion: reduce)').matches?0:pass.dolly
      const aim=focused.position.clone().add(vec(pass.x,1.70,.02))
      const close=Math.max(2.15*h/workingHeight,4.14*h/width)
      return {look:target.lerp(aim,follow),span:T.MathUtils.lerp(span,close,follow),
        direction:vec(-1,.556,.81).lerp(vec(-1,.215,.655),follow).normalize(),fov:33-follow*6,
        x:.5-center-.054,y:(21+follow*12)/h,cover:0}
    }
    return {look:target,span,fov:zoom?40:home&&!s.top?19:23,direction:vec(...north).normalize(),x:.5-center,y:home?(stacked?-.012:0):mobile&&s.panel?.222:stacked?.185:zoom?56/h:-.034,cover:0}
  }
  // Leave enough space beyond the orbit target for the estate and the
  // full fog fade. Round outwards to avoid rebuilding the matrix on jitter.
  const viewDepth=distance=>Math.ceil((distance+520)/64)*64
  const viewNear=d=>Math.max(.035,d*.001,Math.min(16,(d-100)*.12))
  function apply(p){
    pose=p;const d=distanceOf(p)
    controls.target.copy(p.look)
    camera.position.copy(p.look).addScaledVector(p.direction,d);camera.lookAt(p.look)
    camera.fov=p.fov;camera.near=viewNear(d);camera.far=viewDepth(d)
    camera.setViewOffset(w,h,p.x*w,p.y*h,w,h)
    controls.minDistance=d*.12;controls.maxDistance=d*2.7
    redraw()
  }
  function reset(){if(building)finishFixture(0);motion.interrupt();manual=false;if(reportedManual){reportedManual=false;actions.onCameraAdjusted?.(false)}trip=null;controls.enabled=true;apply(framing(read()));controls.update();resetProduct()}
  // Keep the HUD native. The wide flight sees the entire hall, so cap its
  // raster cost until the camera reaches the destination. One resize each
  // way, with no oscillation as the user zooms across the distance threshold.
  let density,flightPixels=false
  const fullRatio=()=>budget.ratio(devicePixelRatio,w,h)
  const rasterRatio=()=>flightPixels?Math.min(fullRatio(),Math.sqrt(1250000/(w*h))):fullRatio()
  function resize(){
    if(w===host.clientWidth&&h===host.clientHeight&&density===devicePixelRatio)return
    density=devicePixelRatio
    frames.pause()
    w=host.clientWidth;h=host.clientHeight
    if(!w||!h)return
    budget.reset()
    render.setPixelRatio(rasterRatio())
    render.setSize(w,h);camera.aspect=w/h
    if(pose){
      // A page change can resize the viewport before refresh has constructed
      // the next station. Keep the outgoing pose as the start of the flight.
      const s=read(),previous=oldView.split('/')
      const same=previous[0]===String(s.stage)&&previous[2]===String(s.page)
      camera.setViewOffset(w,h,pose.x*w,pose.y*h,w,h)
      if(s.work&&(!station||previous[9]!==s.routing))return
      if(same&&trip)trip.to=framing(s)
      else if(same&&!manual)apply(framing(s))
      else if(same&&s.page===0&&!s.work&&s.chapter==null){
        // Keep the operator's azimuth and relative zoom when the window
        // changes aspect, including at the furthest zoom stop.
        const next=framing(s),ratio=distanceOf(next)/distanceOf(pose)
        camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target)
        controls.minDistance*=ratio;controls.maxDistance*=ratio
        pose=next
        camera.setViewOffset(w,h,next.x*w,next.y*h,w,h)
      }
    }
    redraw()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(host);resize()
  const sharedGeo=new Set(),sharedMats=new Set()
  for(const o of [source,plant])o.traverse(v=>{sharedGeo.add(v.geometry);sharedMats.add(v.material)})
  for(const v of Object.values(m))sharedMats.add(v)
  // All consoles and both assembly operators share only the immutable
  // surfaces of one robot. Joint solvers and poses remain local to the cell.
  const template=new T.Group(),crewBuild=buildTechnician(template,'console')
  let duplicateCrew
  function prepareCrew(){
    if(duplicateCrew)return true
    const step=crewBuild.next()
    if(!step.done)return false
    duplicateCrew=step.value.duplicate
    template.traverse(o=>{if(o.isMesh){sharedGeo.add(o.geometry);sharedMats.add(o.material)}})
    return true
  }
  m.makeTechnician=(parent,role)=>{
    while(!prepareCrew()){/* a direct click can overtake idle work */}
    return duplicateCrew(parent,role)
  }
  function release(group){
    group.traverse(v=>{
      if(v.isInstancedMesh)v.dispose()
      if(!sharedGeo.has(v.geometry))v.geometry?.dispose()
      if(!sharedMats.has(v.material)){
        if(v.material?.map?.isCanvasTexture)v.material.map.dispose()
        v.material?.dispose()
      }
    })
  }
  let building=null,cellWarm=null,projectionWarm=null,upload=null
  const warmed=new WeakSet()
  function compileCell(){
    if(warmed.has(focused))return
    upload=optics.primeCell(focused,camera,factory)
    cellWarm=optics.prepareCell(focused,camera,factory)
  }
  function finishFixture(deadline){
    while(building){
      const step=building.next()
      if(step.done){
        station=step.value
        building=null
        processLight=focused.getObjectByName('Weld emission')
        if(processLight)processLight.visible=false
        focused.traverse(o=>o.userData.translate?.(!read().en))
        focused.visible=true
        if(deadline&&optics){
          compileCell()
        }
        render.shadowMap.needsUpdate=true
      }
      if(deadline&&performance.now()>=deadline)break
    }
  }
  function drop(){
    building?.return();building=null;cellWarm=upload=null
    if(!focused)return
    processLight=null
    release(focused)
    factory.remove(focused);focused=null;station=null
  }
  // The welding fixture is independent of the order. Build one subassembly
  // at a time; all other stations share a single prediction slot.
  let spare=null,fixture=null,hover=-1,hoverSince=0,productReady=false,primed=false
  function forgetFixture(){
    if(fixture){fixture.build.return();release(fixture.root);fixture=null}
  }
  function warm(e){
    const light=e.next.emitter||e.root.getObjectByName('Weld emission')
    if(light)light.visible=false
    e.pending=optics.prepareCell(e.root,camera,factory)
    e.after=performance.now()+80
  }
  function forgetSpare(){
    spare?.build?.return()
    if(spare)release(spare.root)
    spare=null
  }
  function prepareGeometry(deadline){
    if(!prepareCrew())return false
    if(!model){
      while(!prepareModel())if(performance.now()>=deadline)return false
    }
    while(model.outlines.length<model.units.length){
      model.edges(model.outlines.length+1,deadline)
      if(performance.now()>=deadline)return false
    }
    return true
  }
  // Use time already spent waiting on the driver. No extra work is required
  // for readiness, and a click can reuse the partially constructed fixture.
  function startupSlice(){
    if(disposed||lost||document.hidden||read()?.stage>=0)return
    const deadline=performance.now()+5
    if(!prepareGeometry(deadline))return
    if(!fixture?.next)advanceFixture()
  }
  function advanceFixture(){
    if(!fixture){
      const root=new T.Group()
      fixture={root,build:frameCellSteps(root,m)}
    }
    const step=fixture.build.next()
    if(step.done){fixture.next=step.value;fixture.cold=true}
  }
  function prepareProjection(deadline){
    if(!productReady){
      if(!prepareGeometry(deadline))return false
      productReady=true
      const s=read()
      model.sync(s.p,s.sim.plan,WHOLE,0,null,true)
      if(render.extensions.has('KHR_parallel_shader_compile')){
        product.environment=factory.environment
        try{
          projectionWarm=stagedPrograms(render,()=>{
            render.compile(bg,pc)
            render.compile(product,pc)
          })
        }catch(error){console.warn('Projection warm-up',error)}
      }
      return false
    }
    if(projectionWarm?.(deadline))projectionWarm=null
    return !projectionWarm
  }
  const inputPending=()=>globalThis.navigator?.scheduling?.isInputPending?.()===true
  let busyUntil=0,projectionUpload=null
  function* primeProjection(s){
    ensureProjection()
    const view=new T.OrthographicCamera(-16,16,16,-16,.1,160)
    view.position.set(18,13,28);view.lookAt(0,8,0)
    model.sync(s.p,s.sim.plan,WHOLE,0,null,true)
    product.environment=factory.environment
    function prime(scene){
      const rect=render.getScissor(new T.Vector4()),test=render.getScissorTest()
      render.setScissor(0,0,1,1);render.setScissorTest(true)
      try{render.render(scene,view)}
      finally{render.setScissor(rect);render.setScissorTest(test)}
    }
    prime(bg)
    yield
    yield* drawBatches(product,()=>prime(product),160)
  }

  function advanceCut(e,deadline){
    do{
      const step=e.build.next()
      if(step.done){
        e.next=step.value
        e.cold=true
        e.build=null
        return
      }
    }while(performance.now()<deadline)
  }
  function prepareNext(s,now){
    if(!render.isWebGLRenderer||!factory.environment||!optics||press||inputPending())return
    if(spare&&(spare.params!==s.p||spare.plan!==s.sim.plan))forgetSpare()
    if(s.over!==hover){hover=s.over;hoverSince=now}
    if(!prepareProjection(performance.now()+4))return
    if(!primed){
      projectionUpload??=primeProjection(s)
      if(projectionUpload.next().done){primed=true;projectionUpload=null}
      return
    }
    // The default cutting station used to build all contours and the
    // operator in a single overview frame. Warm only a completed model.
    if(spare?.build&&(hover<=0||hover>=6)){
      advanceCut(spare,performance.now()+4)
      return
    }
    for(const e of [spare,fixture])if(e?.cold){e.cold=false;warm(e);return}
    for(const e of [spare,fixture])if(e?.after&&now>e.after){
      if(e.pending){
        if(e.pending(performance.now()+4))e.pending=null
        return
      }
      e.upload??=optics.primeCell(e.root,camera,factory)
      if(e.upload.next().done){e.after=0;warmed.add(e.root)}
      return
    }
    // Prepare the first stop while idle. Only change that prediction when
    // the pointer lingers on a plant marker, never while sweeping past.
    const index=hover>=0&&hover<6?hover:spare?.index??0
    if(now-firstPaint<1700)return
    if(!fixture?.next&&(index===2||spare)){
      advanceFixture()
      return
    }
    if(index===2||spare?.index===index||now-hoverSince<180)return
    forgetSpare()
    const root=new T.Group(),part=stationPart[index]
    spare={index,part,root,params:s.p,plan:s.sim.plan}
    if(index===0){
      spare.build=cuttingCellSteps(root,m,s.p,s.sim.plan)
      advanceCut(spare,performance.now()+4)
    }else{
      spare.next=cell(index,root,m,source,s.p,s.sim.plan,part,null,index===5?model.lineRig():null)
      spare.cold=true
    }
  }
  function refresh(s,k){
    if((s.stage===2&&s.selected!==6||s.routing==='MM')&&!extra)requestBed()
    const zoom=s.stage>=0||!!s.work
    const key=[s.mxJob?.id,s.mxJob?.revision,s.stage,s.selected,s.work?.line,s.work?.b,s.work?.j,s.dispatchView,s.traveler?.serial,s.work?.parallel,s.work?.parallel&&[s.p.frameStop,s.p.weld],s.cutJob?.id,s.stage>=0?[s.p.length,s.p.hole,s.p.compact,s.p.slot,s.p.gap,s.p.edge,s.p.passes,s.p.feed].join('.'):''].join('/')
    const view=[s.stage,k,s.page,s.top,s.page===0?false:s.flow,s.panel,s.tab,s.office?s.officeDesk??-1:'',s.route?s.node:'',s.routing,s.branch,s.work?.j,s.parallel,s.dispatchView,s.viewed?.where,s.locate,s.chapter,s.selected===6&&zoom,s.stage===2&&s.selected===6&&!s.mxJob?operation(2,6,s.u).op:-1,zoom&&s.stage===2&&k===4?s.shot:'',s.mxJob?.id].join('/')
    if(oldKey!==key){
      drop()
      if(s.dispatchView){
        focused=group(factory)
        station=transportCell(focused,m,source)
      }else if(s.work){
        focused=group(factory)
        station=s.work.parallel?parallelCell(focused,m,source,s.p,s.sim.plan,s.work,release):routeCell(focused,m,source,s.p,s.sim.plan,s.work)
      }else if(s.stage===2&&s.selected===6&&!s.mxJob&&!s.traveler){
        focused=fixture?.root||new T.Group()
        factory.add(focused)
        station=fixture?.next
        if(!station){
          building=fixture?.build||frameCellSteps(focused,m)
          // Aim at the bench while still above the roof. The exact gripper
          // pose takes over while the target is still several bays away.
          if(optics&&pose&&oldView.startsWith('-1/')&&s.chapter==null&&!framePass(s)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
            station={manualAim:vec(-.07,1.326,.784),update(){}}
            focused.visible=false
          }else finishFixture(0)
        }
        fixture=null
      }else if(spare&&spare.index===s.stage&&spare.part===s.selected&&spare.params===s.p&&spare.plan===s.sim.plan&&!s.mxJob&&!s.cutJob&&!s.traveler){
        if(spare.build)advanceCut(spare,Infinity)
        focused=spare.root;station=spare.next;spare=null
        factory.add(focused)
      }else if(s.stage>=0){
        forgetSpare()
        focused=group(factory)
        station=s.mxJob&&s.stage===2?orderWeld(focused,m,s.mxJob):
          s.mxJob&&s.stage===5&&s.mxJob.index?orderAssembly(focused,m,assembled().lineRig(),s.mxJob.index,s.p,s.sim.plan):
          cell(s.stage,focused,m,source,s.p,s.stage===0&&s.cutJob?s.cutJob.machine:s.sim.plan,s.selected,s.traveler,s.stage===5?assembled().lineRig():null)
      }
      // Substitute a localized emitter without changing the number of
      // lights or recompiling the whole hall during each cutting cycle.
      if(s.stage>=0&&!s.work){
        processLight=station.emitter||focused.getObjectByName('Weld emission')
        if(processLight)processLight.visible=false
      }
      oldKey=key;oldLang=null
    }
    if(oldLang!==s.en){
      factory.traverse(o=>o.userData.translate?.(!s.en));oldLang=s.en
    }
    const changedView=oldView!==view
    const fromStage=oldView.split('/')[0],wasZoom=Number(fromStage)>=0&&oldView!==''
    if(zoom){
      const idx=s.work?benchIndex(s.work):null
      const [x,z]=s.work?(idx===-1?framePosition:idx===-2?locations[1]:weldPos[idx]):s.stage===2?(s.selected===6?framePosition:weldPos[k]):locations[s.stage]
      focused.position.set(x,(idx>7||s.stage===2&&k>7)?.12:.018,z)
      sun.target.position.set(x,0,z);sun.position.set(x-9,13,z-6)
      if(s.stage===5&&!s.work){
        sun.target.position.add(vec(.8,6.6,0))
        sun.position.copy(sun.target.position).add(vec(-11,18,-8))
      }
      const b=s.parallel?14:s.work?8:shadowSpan[s.stage]??8
      Object.assign(sun.shadow.camera,{left:-b,right:b,top:b,bottom:-b,near:.35,far:60})
      if(changedView)sun.shadow.camera.updateProjectionMatrix()
    }
    if(!changedView)return
    manual=false
    if(reportedManual){reportedManual=false;actions.onCameraAdjusted?.(false)}
    controls.enableRotate=!(s.page===0&&s.top)
    if(manualStation(s)||processShot(s))driveStation(s,k,0)
    const to=framing(s)
    if(!zoom){
      shadowKey=''
      sun.target.position.copy(to.look)
      sun.position.copy(to.look).add(vec(-13,24,18))
    }
    const change=wasZoom&&zoom&&oldView.split('/').slice(0,2).join('/')!==view.split('/').slice(0,2).join('/')
    if(s.region?.switched||!pose||matchMedia('(prefers-reduced-motion: reduce)').matches){apply(to);trip=null;controls.enabled=true}
    else{
      const delta=camera.position.clone().sub(controls.target)
      const from={...pose,look:controls.target.clone(),span:delta.length()*2*Math.tan(camera.fov*Math.PI/360),direction:delta.normalize()}
      const enteringOffice=s.office&&from.span>to.span*1.8
      const kind=enteringOffice?'office':change||from.look.distanceTo(to.look)>33&&Math.min(from.span,to.span)<72&&Math.max(from.span,to.span)<142?'across':zoom&&!wasZoom?'in':!zoom&&wasZoom?'out':'adjust'
      trip={from,to,kind,roofFrom:roofAmount,start:performance.now(),duration:enteringOffice?1120:s.route?950:change?(s.stage===2?1320:1950):kind==='adjust'?590:2150}
      controls.enabled=false
    }
    oldView=view;redraw()
  }
  function projectPin(el,point,cam,x=0,y=0,width=w,height=h){
    if(!el)return
    point.project(cam)
    el.style.left=(x+(point.x+1)*width/2)+'px';el.style.top=(y+(1-point.y)*height/2)+'px'
    el.style.visibility=point.z<1&&point.z> -1&&Math.abs(point.x)<1&&Math.abs(point.y)<1?'visible':'hidden'
  }
  // Three restores the renderer's own resources first. Invalidate our
  // cached lighting and motion clocks too, without resetting the simulation.
  function contextLost(event){
    event.preventDefault()
    lost=true;waitingPlant=null;queuedPlant=false
    frames.pause()
  }
  function restored(){
    lost=false
    if(optics)optics.dispose()
    optics=workshopOptics(render)
    projectionWarm=cellWarm=upload=null;projectionUpload=null;productReady=primed=false;forgetSpare();forgetFixture()
    shadowKey=''
    render.shadowMap.needsUpdate=true
    last=performance.now()
    budget.reset()
    redraw()
  }
  const canvas=render.domElement
  canvas.addEventListener('webglcontextlost',contextLost)
  canvas.addEventListener('webglcontextrestored',restored)
  function clearFrame(){
    render.setViewport(0,0,w,h)
    render.setClearColor(0x101925);render.clear()
  }
  let ground=null
  let queuedPlant=false,waitingPlant=null,plantDeadline=0
  function draw(now){
    if(disposed)return
    raf=requestAnimationFrame(draw)
    if(waitingPlant&&!lost&&performance.now()<plantDeadline){startupSlice();return}
    waitingPlant=null
    const s=read()
    if(lost||!s||s.track?.cell&&!s.region||s.pmDesk||s.weldView||s.lab||!w||!h||document.hidden){frames.pause();last=now;return}
    if(s.region?.covered||s.atlas&&!dirty&&!trip){frames.pause();last=now;return}
    const k=s.stage===2&&s.selected!==6?activeStep(2,s.u):0
    if(ground&&ground.route!==s.region){
      // Resume the true ground camera, including when a transfer is cancelled.
      apply(ground.pose);ground=null;trip=null;controls.enabled=true
    }
    refresh(s,k)
    if(s.region){
      if(!ground){
        const vector=camera.position.clone().sub(controls.target)
        const start={...pose,look:controls.target.clone(),direction:vector.clone().normalize(),
          span:vector.length()*2*Math.tan(camera.fov*Math.PI/360)}
        ground={route:s.region,pose:s.region.switched?framing(s):start}
      }
      trip=null;controls.enabled=false;dirty=true
    }
    const auto=motion.active(s,now,!!trip)
    const staffLive=s.office&&s.autoMotion!==false&&!s.reducedMotion&&!s.info&&!s.atlas&&!s.region&&s.chapter==null
    const aerialMode=s.page===0&&!s.top
    const wantCap=aerialMode&&s.flow?0:1
    if(wantCap!==roofTarget){
      roofTarget=wantCap
      if(!aerialMode||matchMedia('(prefers-reduced-motion: reduce)').matches){
        roofCap=wantCap;roofAnim=null;render.shadowMap.needsUpdate=true
      }else roofAnim={from:roofCap,to:wantCap,start:now,duration:420}
    }
    if(!roofAnim&&!staffLive&&!dirty&&!trip&&!preset&&!lens.moving&&!s.sequence&&!s.orbitActive&&!auto.live&&!(s.consignment&&!s.dispatchView&&s.autoMotion&&!s.info&&!s.atlas)&&(s.info||!s.running&&(!s.flow||s.page===2))){frames.pause();return}
    if(!roofAnim&&!dirty&&!trip&&!lens.moving&&now-last<(staffLive?39:s.page===2&&!s.work&&!s.dispatchView?72:s.page===0&&!s.flow&&s.layer!==2?39:29))return
    if(roofAnim){
      const f=Math.min(1,(now-roofAnim.start)/roofAnim.duration)
      roofCap=T.MathUtils.lerp(roofAnim.from,roofAnim.to,ease(f,0,1))
      if(f>=1){roofCap=roofAnim.to;roofAnim=null;render.shadowMap.needsUpdate=true}
    }
    const dt=Math.max(0,Math.min(.09,(now-last)*.001));last=now;t+=dt
    if(staffLive)officeTime+=dt
    // An unchanged office shot only needs staff poses. UI, texture loads,
    // camera controls and resizes all invalidate this shortcut via redraw().
    if(staffLive&&!dirty&&!trip&&shadowKey==='office'){
      updateCampus.workplace(s,camera.position.distanceTo(controls.target),true,officeTime)
      clearFrame()
      if(optics)optics.draw(factory,camera,Infinity,true)
      else render.render(factory,camera)
      return
    }
    const sample=s.info?null:trip?(trip.kind==='in'?'entry':null):
      s.stage>=0&&s.running?['cut','prep','weld','mill','paint','assembly'][s.stage]:
      s.routePlay?s.dispatchView?'dispatch':s.parallel?'parallel':'line':
      s.page===0&&s.flow?'flow':s.page===0&&auto.live?'aerial':null
    if(budget.draw(sample,now)){
      frames.pause()
      render.setPixelRatio(rasterRatio())
    }
    // A click can beat idle preparation. Continue in bounded slices during
    // the aerial portion instead of constructing the entire shop in one RAF.
    const approach=optics&&trip?.kind==='in'&&s.stage>=0&&!s.work&&!s.region
    const high=approach&&(trip.progress||0)<.47
    // Share one preparation window with the product overlay. A large
    // fixture step must not start a second full budget on the same frame.
    const prepDeadline=approach?performance.now()+10:0
    if(building)finishFixture(high?prepDeadline:0)
    if(!building&&focused&&s.stage>=0&&!s.work){
      if(approach&&trip.progress==null&&focused.visible&&!upload)compileCell()
      const distant=approach&&(trip.progress||0)<.53
      if(!distant)cellWarm=upload=null
      else if(cellWarm){
        if(cellWarm(performance.now()+4))cellWarm=null
      }else if(upload?.next().done)upload=null
      const hidden=!!(distant&&(cellWarm||upload))
      if(!focused.visible&&!hidden)render.shadowMap.needsUpdate=true
      focused.visible=!hidden
    }
    // A direct click can beat overview prefetch. Prepare the projection
    // before submitting the factory draw so shader reflection doesn't
    // wait behind the close-up shadows and full-resolution post pass.
    const design=s.page===1
    const projection=!s.mxJob&&showsProjection(s.page)&&(s.chapter==null||design)&&zone.offsetWidth
    const projectionReady=!projection||!approach||primed||
      (performance.now()<prepDeadline&&prepareProjection(prepDeadline))
    const hand=manualStation(s),follow=hand||processShot(s)
    if(follow&&!s.region){
      driveStation(s,k,camera.position.distanceTo(controls.target))
      if(trip)trip.to=framing(s)
      else if(!manual)apply(framing(s))
    }
    if(trip){
      // Do not skip the descent when a cold driver blocks a frame. This
      // affects camera time only; frame statistics always use real time.
      if(approach&&trip.lastDraw!=null){
        trip.start+=Math.max(0,now-trip.lastDraw-100)
      }
      trip.lastDraw=now
      const f=Math.min(1,(now-trip.start)/trip.duration)
      trip.progress=Math.max(0,f)
      apply(pathPose(trip.from,trip.to,trip.progress,trip.kind))
      if(f>=1){trip=null;controls.enabled=true;controls.update()}
    }
    if(s.dispatchView){
      station.update(s.routeU)
      if(!trip&&!manual)apply(framing(s))
    }
    if(!s.region&&!trip&&!manual&&s.chapter==null&&s.stage===2&&s.selected===4&&k===4)apply(framing(s))
    if(s.region&&ground){
      const sky={look:vec(0,1,0),span:Math.max(960,1060*h/w),direction:vec(-.045,1,.088).normalize(),fov:29,x:0,y:0,cover:0}
      apply(pathPose(ground.pose,sky,s.region.lift,'adjust'))
    }
    const zoom=s.stage>=0||!!s.work
    const state=s.stage===5&&s.selected===WHOLE?fittingPart(s.u):s.selected
    const focus=s.focus
    if(focus!==oldFocus){floors.highlight(focus<0?-1:mapIndex[focus]);oldFocus=focus}
    const distance=camera.position.distanceTo(controls.target)
    // OrbitControls changes the actual distance independently of apply().
    const shop=s.stage>=0&&!s.work&&!design&&!s.region
    const closeShop=shop&&distance<24
    const flying=!!(shop&&trip&&(trip.kind==='in'||trip.kind==='across')&&trip.progress<.74)
    if(flightPixels!==flying){
      const prior=rasterRatio()
      flightPixels=flying
      if(prior!==rasterRatio())render.setPixelRatio(rasterRatio())
    }
    // Fully fogged geometry behind the workcell cannot contribute to the
    // image. Keep the original deep frustum throughout the flyover.
    const far=closeShop&&!trip?Math.ceil(distance+74):viewDepth(distance)
    // Use available depth precision above the office. Lower the clip plane
    // continuously near eye level so orbiting and inspecting desks still work.
    const clip=s.office&&!s.region?Math.max(viewNear(distance),
      Math.min(5,distance*.12,Math.max(0,camera.position.y-9)*.55)):viewNear(distance)
    if(camera.far!==far||camera.near!==clip){
      camera.near=clip;camera.far=far
      camera.updateProjectionMatrix()
    }
    const near=1-ease(distance,28,115)
    const aerial=s.page===0&&!s.top
    if(aerial&&auto.live&&s.autoMotion!==false)activity+=dt
    if(!s.region&&!trip&&auto.home)orbitBy(controls,dt*.041*auto.home)
    const exterior=aerial
    const requested=exterior?ease(distance,145,285):0
    // Sweep the shell back while the eye is still above the overhead cranes.
    const reveal=trip?T.MathUtils.lerp(trip.roofFrom,requested,exterior?ease(trip.progress,.26,.94):ease(trip.progress,0,.38)):requested
    roofAmount=reveal
    factory.fog.color.copy(hallHaze).lerp(skyHaze,reveal)
    factory.background.copy(factory.fog.color)
    factory.fog.near=distance+(aerial?46:7)
    factory.fog.far=distance+(aerial?338:275)-(aerial?184:207)*near
    // In a cross-shop move the next fixture can initially be over 100 m
    // beyond the current orbit centre. Keep the destination inside the fog.
    if(zoom&&trip)factory.fog.far=Math.max(factory.fog.far,camera.position.distanceTo(focused.position)+12)
    const bay=shop?near*cellGrade[s.stage]:0
    factory.environmentIntensity=.78-.15*near-.13*reveal-.17*bay
    taskLight.intensity=zoom?near*(s.stage===5?43:24-8*bay):0
    if(zoom){
      const tracking=s.stage===2&&s.selected===4&&k===4
      taskLight.position.copy(focused.position).add(hand?vec(station.manualAim.x-1.2,3.85,1.8):
        follow?station.shot().look.clone().add(vec(-1,2.95,2)):
        tracking?vec(seamMotion(s.p,s.u).x-.63,3.92,1.54):vec(-1.7,4.7,2.41))
    }
    lightCell(zoom?near:0,controls.target,camera.position,s.stage)
    sun.intensity=2.45+.33*near+1.55*reveal-.67*bay
    fill.intensity=1.06-.37*near-.4*reveal-.34*bay
    ambient.intensity=1.07-.63*bay
    // The overhead fittings are cooler than the main light over the jig.
    taskLight.color.setHex(0xfff7ed)
    if(bay)taskLight.color.b-=.14*bay
    sun.color.setHex(0xfff4e6)
    if(bay){sun.color.r-=.21*bay;sun.color.b+=.21*bay}
    sun.shadow.radius=1+1.65*bay
    // The site is static. Cache its shadow map across orbit, hover and pan.
    // A moving cell retains its own small, continuously refreshed shadow frustum.
    const inOffice=(s.office||s.page===2&&s.tab===0||s.route&&facility(s)===officePoint)&&distance<104
    const shadow=s.dispatchView?'dispatch':zoom?'station':inOffice?'office':exterior&&reveal===1?'campus':'off'
    if(shadow!==shadowKey){
      sun.castShadow=shadow!=='off'
      const site=shadow==='campus'
      if(s.dispatchView){
        Object.assign(sun.shadow.camera,{left:-17,right:17,bottom:-17,top:17,near:.5,far:65})
        sun.shadow.camera.updateProjectionMatrix()
      }else if(site){
        sun.position.set(-152,178,-82)
        sun.target.position.set(0,0,0)
        Object.assign(sun.shadow.camera,{left:-192,right:192,bottom:-162,top:162,near:4,far:490})
        sun.shadow.camera.updateProjectionMatrix()
      }else if(inOffice){
        sun.target.position.set(office[0]+9,5.65,office[1])
        sun.position.copy(sun.target.position).add(vec(...dispatchSun))
        Object.assign(sun.shadow.camera,{left:-16,right:16,bottom:-14,top:14,near:1,far:57})
        sun.shadow.camera.updateProjectionMatrix()
      }else if(!zoom){
        sun.target.position.copy(controls.target)
        sun.position.copy(controls.target).add(vec(-13,24,18))
      }
      sun.shadow.normalBias=site?.105:.004
      sun.shadow.bias=site?-.000085:-.00024
      render.shadowMap.needsUpdate=true
      shadowKey=shadow
    }
    if(s.dispatchView){
      sun.target.position.copy(transportPose(s.routeU).pivot)
      sun.position.copy(sun.target.position).add(vec(-12,24,8))
      render.shadowMap.needsUpdate=true
    }
    const point=facility(s)
    const clock=aerial?activity:t
    const studying=s.page===2&&s.tab===1
    const shiftView=studying||aerial&&!s.rail&&s.chapter==null&&(s.layer===2||s.layer===1)
    const work=plantActivity(s,clock,shiftView)
    updateCampus(s,distance,point,clock,reveal,work,officeTime,roofCap)
    const day=s.day||0
    const current=work.day||s.week?.days[day-1]
    const past=history.at(day-1)
    const colourMode=!zoom&&(s.forecast||s.page===0&&s.rail&&day!==0)
    const layer=aerial&&!s.rail&&s.chapter==null?s.layer:0
    const loads=layer===1&&s.loads?centers.map((_,bay)=>s.loads[mapIndex.indexOf(bay)]):null
    floors.measure(loads??(colourMode?(current?centers.map((_,bay)=>current.loadPct[mapIndex.indexOf(bay)]):[48,64,67,past.weld*8,65,past.done*8]):null))
    floors.flow((s.flow||layer===2)&&!s.dispatchView&&!zoom&&!s.office&&!s.route)
    floors.schedule(shiftView)
    const cargo=fleet(studying||layer===2,s)
    floors.inside(controls.target,zoom?ease(55-camera.position.distanceTo(controls.target),0,42):0)
    floors(shiftView?s.hours*3600:clock,camera,1,work,clock)
    inside(camera.position)
    annex(s.work?benchIndex(s.work):s.stage===2&&s.selected!==6?k:-1,reveal===1,s.work?s.routing==='SF':s.stage===2&&s.selected===6,clock,camera,aerial,work)
    if(zoom&&!follow)driveStation(s,k,distance)
    if(shop&&processLight?.intensity>0){
      taskLight.position.copy(focused.position).add(processLight.position)
      taskLight.color.copy(processLight.color)
      taskLight.intensity=processLight.intensity*near
      taskLight.distance=processLight.distance;taskLight.decay=processLight.decay
    }else{
      taskLight.distance=10;taskLight.decay=2
    }
    cropWorkshop(s.office&&!s.region&&!manual&&!trip?camera:null)
    if(aerial&&!trip&&!manual&&!s.region&&!s.info&&!s.atlas&&!s.route&&!s.office&&firstPaint!==null&&now-firstPaint>350){
      const start=performance.now()
      prepareNext(s,now)
      if(performance.now()-start>3)busyUntil=performance.now()+18
    }
    if(firstPaint===null&&!queuedPlant&&optics&&aerial){
      queuedPlant=true
      const pending=optics.preparePlant(camera,factory)
      if(pending){
        waitingPlant=pending
        plantDeadline=performance.now()+1500
        pending.then(()=>{if(waitingPlant===pending){waitingPlant=null;redraw()}})
        return
      }
    }
    clearFrame()
    if(!design){
      if(zoom&&(!shop||closeShop||!trip||s.stage===5))render.shadowMap.needsUpdate=true
      if(optics)optics.draw(factory,camera,closeShop&&!flightPixels?distance:Infinity,s.running||trip||s.orbitActive||press,budget.reduced())
      else render.render(factory,camera)
    }
    host.parentElement.classList.toggle('moving',!!trip)
    host.parentElement.classList.toggle('distant',aerial&&distance>distanceOf(pose)*1.55)
    for(let i=0;i<6;i++){
      const [x,z]=centers[mapIndex[i]]
      const anchor=aerial?vec(...bayMarkers[i]):vec(x,6,z)
      projectPin(pins[i],s.route?vec(...point):anchor,camera)
    }
    if(pins[21]){
      if(cargo)projectPin(pins[21],vec(cargo.x,1.7,cargo.z),camera)
      else pins[21].style.visibility='hidden'
    }
    if(s.work?.parallel)station.anchors.forEach((v,j)=>{
      const el=pins[22+j]
      if(!el)return
      projectPin(el,v.clone().add(focused.position),camera)
      const x=parseFloat(el.style.left),y=parseFloat(el.style.top)
      if(x<40||x>w-40||y<44||y>h-20)el.style.visibility='hidden'
    })
    projectPin(pins[6],vec(...officePoint),camera)
    if(s.office&&s.chapter==null){
      const [x,z]=office
      terminals.forEach(([dx],i)=>projectPin(pins[16+i],vec(x+dx,7.79,z-4.90),camera))
      projectPin(pins[27],vec(x+9,5.84,z+1.12),camera)
    }
    if(aerial&&!trip)updateLabels(pins,w,h,s.en)
    if(s.page===0&&s.top){
      places.forEach(([,x,y,z],i)=>projectPin(pins[i+8],vec(x,y,z),camera))
      if(pins[15]){
        const a=vec(-25,0,0).project(camera),b=vec(25,0,0).project(camera)
        pins[15].style.width=Math.abs(b.x-a.x)*w/2+'px'
      }
    }
    if(s.route)projectPin(pins[7],vec(...point),camera)
    if(weldLink)weldLink.style.visibility='hidden'
    if(projection&&(projectionReady||!trip)){
      if(!design&&model){primed=true;projectionWarm=projectionUpload=null}
      ensureProjection()
      const b=zone.getBoundingClientRect(),canvas=host.getBoundingClientRect()
      const x=b.left-canvas.left,y=b.top-canvas.top,a=b.width,d=b.height
      const tracking=!!s.traveler&&s.stage<5&&s.partMode!==2
      const mode=design?s.inspect||0:0,studio=design&&s.chapter==null&&!mode
      const single=studio&&s.drill&&s.scope>0,close=tracking||single
      const overview=studio&&!single,progress=overview?s.spread||0:0
      const shift=sceneShift(progress)
      const mix=studio?detailMix(s.spread):null
      const book=studio&&s.excavator
      if(excavator&&excavator.model!==book?.model){
        excavator.dispose()
        excavator=null
      }
      if(book&&!excavator)excavator=excavatorView(product,book,model.palette)
      const viewMode=excavator?[book.code,s.scope,s.scope?s.selected:'',s.scope?s.drawing:'',s.scope===2?s.occurrence:''].join('/'):overview?'studio':close?[s.selected,s.scope,s.scope===2?s.drawing:''].join('/'):mode
      pcControls.zoomToCursor=overview&&progress>0
      pcControls.maxZoom=pcControls.zoomToCursor?12:3
      if(viewMode!==lastMode||studio&&!priorStudio){lastMode=viewMode;resetProduct()}
      const focusIndex=overview&&s.unitFocus&&s.drill?s.selected:-1
      const copy=focusIndex>=0&&s.partFocus&&s.spread===1?s.drawing+'/'+s.occurrence:null
      // The slider takes control immediately. A click at the same progress
      // animates from the current camera, including a previous manual zoom.
      if(overview&&!copy&&priorClock!==cursor(s))lens.reset()
      if(overview&&lens.begin(focusIndex,now,s.reducedMotion,copy)){
        preset=null
        shots.reset()
      }
      const opacity=overview?lens.opacity:null
      const gap=s.partMode===1?.84:s.stage===0?.71:s.stage===1?.48:s.stage===2?.48*(1-Math.min(1,s.u*1.5)):0
      breakdown.sync(tracking?{...s,p:{...s.p,...s.traveler.snapshot?.settings},spread:Math.round(gap*90)/90}:
        s,!!close&&!excavator)
      const t=s.explode||0
      const layers=studio||(!design&&!tracking&&s.chapter==null&&t>0)
      const highlighted=studio&&s.spotlight>=0?s.spotlight:state
      components.pack.visible=false
      const roots=[]
      let active,wide,centres
      if(excavator){
        active=excavator.sync(s,opacity,pc)
        wide=excavator.shot(s,a/d)
        centres=excavator.centres
        if(focusIndex>=0)roots.push(excavator.units[focusIndex])
      }else{
        model.sync(s.p,s.sim.plan,highlighted,t,s.stage===5?s.u:null,!design,layers,mix,opacity)
        references.locate(layers?t:0,studio)
        centres=references.centres
        active=overview?components.sync(s,centres,mix,opacity):null
        wide=layers&&!close?explodedShot(t,progress,a/d,s.p.length,s.reducedMotion):null
        if(focusIndex>=0){
          if(mix<1)roots.push(model.units[focusIndex])
          if(mix>0)roots.push(components.views[focusIndex].root)
        }
      }
      const delta=(s.p.length-4800)/1000
      const subject=pickedPart.sync(copy?active:null,s.drawing,s.occurrence)
      const shot=overview?lens.compose(wide,a/d,roots,subject):wide
      const full=shot?.tall??Math.max(19.42+t*3.48,(13.2+t*7.52)*d/a)
      const tall=excavator?full:close?Math.max(12.1,12.8*d/a):mode===1?Math.max(2.25,6.31*d/a):mode===2?Math.max(.89,.85*d/a):full
      const target=excavator?shot.target:mode||close?vec(mode===2?-s.p.length/2000+.21:0,0,0):shot?.target||vec(.16,7.82+t*1.63+delta*.5,0)
      if(overview||excavator){
        if(preset&&priorClock!==cursor(s))preset=null
        shots.follow(shot,cursor(s))
        priorClock=cursor(s)
      }else{
        pc.position.add(target.clone().sub(pcControls.target));pcControls.target.copy(target)
      }
      priorStudio=studio
      const opened=easeAt(t,.12,.82)
      if(preset&&studio){
        const f=s.reducedMotion?1:easeAt((now-preset.start)/570)
        const {from,yaw,angle,zoom}=preset
        pcControls.target.lerpVectors(preset.aim,target,f)
        pc.position.setFromSphericalCoords(from.radius,T.MathUtils.lerp(from.phi,angle,f),from.theta+yaw*f).add(pcControls.target)
        pc.zoom=T.MathUtils.lerp(zoom,1,f)
        pc.lookAt(pcControls.target)
        if(f>=1)preset=null
      }else if(!studio)preset=null
      if(studio&&s.orbitActive&&!s.sceneMenu&&!s.info&&!s.atlas&&!s.engineer&&!s.sequence)orbitBy(pcControls,dt*.25)
      else if(auto.rig&&!preset&&!lens.moving&&!close&&(design||!trip)){
        motion.turn(dt*auto.rig,t,progress,!!excavator)
      }
      pc.left=-tall*a/d*.5;pc.right=-pc.left;pc.top=tall*.5;pc.bottom=-pc.top;pc.updateProjectionMatrix()
      if(components.pack.visible)components.updateFine(s,d*pc.zoom/tall)
      model.root.visible=!excavator&&!mode&&!close
      guide.visible=design&&!mode&&!close&&shift<.7&&(!excavator||t<.25)
      guide.position.x=studio?-2.5*opened:0
      guide.scale.setScalar(1-.26*(studio?opened:0))
      const accent=studio?.52+.48*easeAt(t,0,.19):0
      product.environment=design?(studioMap??=studioEnvironment()):factory.environment
      if(design)keyLight.position.set(-9,15,10)
      else keyLight.position.set(-13+21*accent,24,18)
      keyLight.intensity=design?1.68:2.43+accent*.42
      rim.intensity=design?1.08:0
      bounce.intensity=design?.52:1.38
      skylight.intensity=design?.24:.84
      product.environmentIntensity=design?.81:.89+.27*accent
      wash.uniforms.reveal.value=accent
      wash.uniforms.centre.value=(x+a*.5)/w
      wash.uniforms.aspect.value=w/h
      // Scripted turns bypass OrbitControls; use the rendered angle for the ground grid.
      wash.uniforms.azimuth.value=Math.atan2(pc.position.x-pcControls.target.x,pc.position.z-pcControls.target.z)+.29
      references.sync(pc,t,single||focusIndex>=0?1:shift,excavator?breakdown:active||breakdown,layers&&!excavator)
      detail(mode,model,s.p)
      wash.uniforms.focus.value=+design
      const left=design?0:Math.max(0,x-a*.33)
      if(w<=600&&!design&&!zoom)render.setViewport(left,0,w-left,h*.47)
      else render.setViewport(left,0,w-left,h)
      render.render(bg,pc)
      render.clearDepth();render.setViewport(x,h-y-d,a,d)
      // Product inspection uses a separate orthographic camera. Lift it too,
      // without disturbing the user's original zoom if the flight is cancelled.
      const beforeFlight=pc.zoom
      if(s.region){pc.zoom*=1-.85*s.region.lift;pc.updateProjectionMatrix()}
      render.render(product,pc)
      if(s.region){pc.zoom=beforeFlight;pc.updateProjectionMatrix()}
      // At a distance sub-pixel seams need no extra depth pass.
      if(studio&&!s.region&&render.isWebGLRenderer&&(mix<1||single||focusIndex>=0||pc.zoom>1.6)){
        contact??=productContact()
        contact.draw(render,product,pc,a,d)
      }
      if(studio)placeTags(pins,centres,pc,x,y,a,d,t,s,active||breakdown,auto.rig>0||s.orbitActive,excavator?excavatorLabels:undefined)
      if(!excavator&&design&&s.chapter==null&&s.selected===WHOLE&&!mode&&t<.12){
        projectPin(pins[19],model.units[8].localToWorld(vec(4,9,.22)),pc,x,y,a,d)
        projectPin(pins[20],model.units[1].localToWorld(vec(1,3,1.6)),pc,x,y,a,d)
        rigLabel(pins[19],1,x,y,a,d)
        rigLabel(pins[20],-1,x,y,a,d)
      }
      if(excavator)platePin.style.visibility='hidden'
      else if(close&&s.scope!==2){
        const mesh=breakdown.root.getObjectByName(s.drawing)
        if(mesh?.visible){
          const pose=new T.Matrix4()
          mesh.getMatrixAt(s.occurrence||0,pose)
          const anchor=mesh.geometry.boundingBox.getCenter(new T.Vector3()).applyMatrix4(pose)
          projectPin(platePin,mesh.localToWorld(anchor),pc,x,y,a,d)
        }else platePin.style.visibility='hidden'
      }else if(close||s.chapter!=null||s.selected===WHOLE)platePin.style.visibility='hidden'
      else projectPin(platePin,model.units[state].localToWorld(vec(...[[0,.75,1.2],[1,3,1.6],[1.5,4,.5],[3,2,.4],[3,8,.5],[3,12,.5],[3.2,15,0],[4,4,.5],[4,9,.22],[1.4,10,0]][state])),pc,x,y,a,d)
      if(weldLink&&!tracking&&s.stage===2&&k===4&&state===4&&!trip&&w>=790&&platePin.style.visibility==='visible'){
        const pt=station.tip.getWorldPosition(new T.Vector3()).project(camera)
        const tx=(pt.x+1)*w/2,ty=(1-pt.y)*h/2
        const px=parseFloat(platePin.style.left),py=parseFloat(platePin.style.top)
        if(pt.z<1&&pt.z>-1&&tx>0&&tx<px-100&&ty>0&&ty<h-100){
          const [line,start,end]=weldLink.children
          line.setAttribute('d','M'+tx+' '+ty+' L'+(px-95)+' '+py+' H'+px)
          start.setAttribute('cx',tx);start.setAttribute('cy',ty)
          end.setAttribute('cx',px);end.setAttribute('cy',py)
          weldLink.style.visibility='visible'
        }
      }
    }
    else {priorStudio=false;preset=null;lens.reset();pickedPart.clear()}
    if(firstPaint===null){
      firstPaint=performance.now()
      actions.onPlantPaint?.()
    }
    // RAF timestamps precede the work. Measure submission-to-submission so the
    // initial scene build is not reported as an interval between visible draws.
    frames.record(sample,performance.now(),render.domElement.width,render.domElement.height)
    dirty=false
  }
  // Avoid compiling the entire plant twice when the local HDR completes just
  // after the GLB. A failed or slow sky must never prevent the first draw.
  if(render.isWebGLRenderer&&!factory.environment){
    let timer
    const fallback=new Promise(resolve=>{timer=setTimeout(resolve,1200)})
    await Promise.race([environmentReady,fallback])
    clearTimeout(timer)
  }
  raf=requestAnimationFrame(draw)
  return {reset,redraw,productView,prepareModel,signalsFirstPaint:true,
    uploading:()=>performance.now()<busyUntil,
    readyForBackground:()=>!lost&&!trip&&!manual&&!press&&!inputPending()&&!projectionWarm&&
      firstPaint!==null&&performance.now()-firstPaint>1200,
    designSnapshot:(p,plan)=>designSnapshot(assembled(),p,plan,{
      environment:factory.environment,floor:m.floor,graphite:m.graphite,base:m.base,alloy:m.alloy,iron:m.iron,arm:m.amber
    }),moving:()=>!!trip,frameStats:frames.snapshot,dispose(){
    canvas.removeEventListener('webglcontextlost',contextLost)
    canvas.removeEventListener('webglcontextrestored',restored)
    document.removeEventListener?.('visibilitychange',frames.pause)
    disposed=true;assembly.return();cancelAnimationFrame(raf);observer.disconnect()
    for(const [event,listener] of Object.entries(gestures))zone.removeEventListener(event,listener)
    motion.dispose();controls.dispose();pcControls.dispose();zone.removeEventListener('pointermove',onHover)
    zone.removeEventListener('pointerleave',exitRig)
    if(optics)optics.dispose()
    forgetFixture();forgetSpare();drop();pickedPart.dispose();HDR.dispose();studioMap?.dispose();contact?.dispose()
    crewBuild.return()
    for(const sc of [factory,product,bg,source,template])sc.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.material?.map?.dispose();if(o.isInstancedMesh)o.dispose()})
    render.dispose();render.domElement.remove()
  }}
}
