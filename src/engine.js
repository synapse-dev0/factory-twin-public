import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js'
import {N8AOPass} from 'n8ao'
import {pathPose,distanceOf,operationPose} from './cameraPath'
import {lineBuilding,parkedStation} from './hallInterior'
import {buildFactory,pins,stationsXZ} from './factory'
import {vec,palette,group} from './workshop'
import {defaults} from './nesting'
import {cutting} from './cutting'
import {weld,transport,coating} from './operations'
import {assembly} from './product'
import {makeProjection} from './projection'
import {phaseAt,playMap} from './process'
import {lineView} from './lineView'
import {chapters} from './chapters'
const builders=[(g,m)=>cutting(g,m,true),(g,m)=>cutting(g,m,false),transport,weld,coating,assembly]
export function mount(el,labels,onHit,onPart,readClock,progress){
  const renderer=new T.WebGLRenderer({powerPreference:'high-performance',antialias:true})
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  el.appendChild(renderer.domElement)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(16,1,.1,700)
  scene.background=new T.Color(0x21262e)
  const m=palette(()=>dirty=true)
  let plan=defaults.compact,straightPlan=defaults.straight,review=-1,cutSlot=4
  const hdr=new HDRLoader().load('/pbr/machine_shop_02_hdri.hdr',tex=>{
    tex.mapping=T.EquirectangularReflectionMapping;scene.environment=tex;dirty=true
  })
  scene.environmentIntensity=.85
  const key=new T.DirectionalLight(0xfff4e6,2.1)
  key.position.set(-18,34,16);key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  key.shadow.normalBias=.014;key.shadow.bias=-.00021;key.shadow.radius=2
  const rim=new T.DirectionalLight(0xc0dcff,1.35)
  rim.position.set(1,3,-5)
  scene.add(new T.HemisphereLight(0xe8f2ff,0x7c8290,.33),key,rim)
  const controls=new OrbitControls(camera,renderer.domElement)
  controls.enableDamping=true;controls.dampingFactor=.16;controls.maxPolarAngle=1.452;controls.screenSpacePanning=false
  const composer=new EffectComposer(renderer),ao=new N8AOPass(scene,camera,512,512)
  ao.setQualityMode('Low')
  Object.assign(ao.configuration,{gammaCorrection:false,halfRes:true,screenSpaceRadius:true,aoRadius:36,distanceFalloff:.24,intensity:3.5,transparencyAware:false})
  composer.addPass(ao);composer.addPass(new OutputPass());composer.addPass(new SMAAPass())
  const plant=group(scene),animatePlant=buildFactory(plant,m)
  const interior=lineBuilding(scene,m)
  const points=pins.map(v=>vec(...v))
  const machinery=group(scene)
  const stations=builders.map((build,i)=>{
    const [x,z]=stationsXZ[i],obj=group(machinery,x,.012,z)
    const station=build(obj,m)
    station.update(0,0)
    const parked=parkedStation(obj)
    machinery.add(parked);obj.visible=false
    return {...station,obj,parked}
  })
  const work=new T.SpotLight(0xffeed8,0,31,.77,.75,2)
  const edge=new T.PointLight(0x9cd4ff,0,17,2)
  scene.add(work,work.target,edge,key.target)
  scene.fog=new T.Fog(0x283546,80,480)
  scene.background.set(0x172435)
  let current=-1,overlay=false,part=1,separation=1,productModel,top=false,scopeName='exterior'
  let w=0,h=0,down,drawId,last=performance.now(),time=0,lastProgress=0,touch=-1,dirty=true
  let tween=null,historyMode=false,folded=false,cover=1,tracking=false,previous=-1
  let shadowScale=0,lineFrame=null,lineLayer,lineClock=0,cuttingPart
  const reduce=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const project=vec(0,0,0),mix=T.MathUtils.lerp,smooth=T.MathUtils.smoothstep
  const distance=()=>camera.position.distanceTo(controls.target)
  const compact=()=>w<611
  const padding=()=>compact()?{above:98,below:222}:{above:0,below:Math.min(h*.22,w<900?134:Math.max(124,h*.164))}
  function layout(){
    const {above,below}=padding()
    const height=h-above-below
    return {above,height:Math.max(100,height),portrait:w/height<1.04}
  }
  function home(){
    if(current<0){
      if(lineFrame){
        const width=lineFrame.clientWidth,height=lineFrame.clientHeight
        const span=Math.max(258*h/Math.max(100,width),151*h/Math.max(100,height))
        return {look:vec(0,1,0),direction:top?vec(0,1,.0001):vec(.21,.94,1).normalize(),
          span,fov:19,x:.5-(lineFrame.offsetLeft+width/2)/w,y:.5-(lineFrame.offsetTop+height/2)/h,cover:0}
      }
      const outside=scopeName==='exterior',far=scopeName==='district'
      const history=historyMode&&!folded
      const tall=w/h<1.15
      const eye=outside?[.53,.37,1]:far?[.69,.81,1]:[.51,w/h>1.88?.63:.76,1]
      const span=Math.max((outside?305:far?446:301)*h/w,(outside?151:far?253:181)/(history?.71:1))
      return {look:vec(0,outside?5:-1,0),direction:top?vec(0,1,.0001):vec(...eye).normalize(),
        span,fov:outside?32:far?23:tall?18:22,x:0,y:history?.164:outside?.033:.013,cover:+(outside||far)}
    }
    const station=stations[current],{height,above,portrait}=layout()
    const areaX=overlay&&!portrait?.647:1,areaY=overlay&&portrait?.603:1
    const fov=current===5?44:43
    const span=Math.max(station.span*h/(w*areaX),station.span*.602*h/(height*areaY))
    const look=station.obj.position.clone().add(vec(...station.look))
    return {look,span,fov,x:(1-areaX)/2,y:.5-(above+height*areaY*.5)/h,
      direction:top?vec(0,1,.0001):vec(...station.eye).normalize(),cover:0}
  }
  function capture(){
    return {look:controls.target.clone(),direction:camera.position.clone().sub(controls.target).normalize(),
      x:(camera.view?.offsetX||0)/w,y:(camera.view?.offsetY||0)/h,cover,
      span:distance()*2*Math.tan(camera.fov*Math.PI/360),fov:camera.fov}
  }
  function apply(p){
    const d=distanceOf(p)
    controls.target.copy(p.look)
    camera.position.copy(p.look).addScaledVector(p.direction,d)
    camera.fov=p.fov;camera.near=Math.max(.036,d*.0015);camera.far=Math.max(190,d*2.2+220)
    camera.setViewOffset(w,h,w*p.x,h*p.y,w,h)
    camera.lookAt(p.look)
    if((cover===1)!==(p.cover===1))renderer.shadowMap.needsUpdate=true
    cover=p.cover;animatePlant.shell(cover);machinery.visible=cover<1
    dirty=true
  }
  function limits(){
    const d=distanceOf(home())
    controls.minDistance=d*(current<0?.11:.18)
    controls.maxDistance=d*(current<0?1.92:2.6)
  }
  function setTrip(value){
    if(value)el.parentElement.dataset.trip='on'
    else delete el.parentElement.dataset.trip
    controls.enabled=!value
  }
  function finish(){
    tween=null
    setTrip(false)
    limits()
    controls.update()
    dirty=true
  }
  function glide(kind,ms){
    if(!w||!h)return
    const to=home()
    if(reduce()||!ms){apply(to);finish();return}
    tween={from:capture(),to,elapsed:0,duration:ms/1000,kind}
    setTrip(true)
    controls.minDistance=.01;controls.maxDistance=Infinity
    animatePlant.highlight(-1)
    dirty=true
  }
  function resize(){
    w=el.clientWidth;h=el.clientHeight
    if(!w||!h)return
    const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(2350000/(w*h)))
    renderer.setPixelRatio(ratio);renderer.setSize(w,h)
    composer.setPixelRatio(ratio);composer.setSize(w,h)
    camera.aspect=w/h
    if(overlay)arrangeProduct()
    if(tween){tween.to=home();return}
    apply(home());finish()
  }
  function arrangeProduct(){
    const {height,above}=layout()
    productModel.layout(w,height,above,h)
  }
  function show(index,view,blank,system,overhead,sync){
    const before=current,wasVisible=overlay,wasTop=top
    const changed=before!==index
    current=index;part=blank;overlay=index>=0&&view!=='hidden';top=overhead
    if(changed){
      scopeName='plant'
      tracking=index>=0&&!reduce()
      previous=before
      if(index>=0)stations[index].update(0,0)
      if(lineFrame&&previous===5)previous=-1
      stations.forEach(({obj,parked},j)=>{
        obj.visible=j===index||j===previous
        parked.visible=!obj.visible
      })
    }
    if(overlay){
      if(!productModel){
        productModel=makeProjection(renderer,el.children[0],m,onPart,()=>dirty=true)
        productModel.setPlan(plan,cutSlot)
      }
      productModel.bind(index,view,blank,system,sync)
      if(w)arrangeProduct()
    }
    if(changed){
      const kind=before<0?'in':index<0?'out':'across'
      glide(kind,kind==='across'?3650:kind==='out'?2400:cover>.1?4900:3750)
    }else if(wasTop!==top||overlay!==wasVisible){
      tracking=false
      if(tween)tween.to=home()
      else glide('adjust',660)
    }
    dirty=true
  }
  function scope(name){
    if(current>=0||tween?.kind==="out"&&name==="plant")return
    scopeName=name
    glide('adjust',name==='exterior'||cover>.05?2100:1320)
  }
  function lineMode(frame,scale){
    if(frame===lineFrame)return
    lineFrame=frame
    scopeName=frame?'plant':scale
    if(frame&&!lineLayer)lineLayer=lineView(machinery,stationsXZ)
    if(!frame){
      lineLayer?.(null)
      stations[0].setPlan(plan,straightPlan)
      if(cuttingPart)stations[1].setPlan(plan,cutSlot)
      cuttingPart=null
      stations.forEach((station,i)=>{
        station.obj.visible=i===current
        station.parked.visible=!station.obj.visible
      })
    }
    animatePlant.schedule(!!frame)
    animatePlant.highlight(-1)
    if(current<0)glide('adjust',cover>.05?1830:900)
  }
  function lineUpdate(line,snapshot,focus){
    if(!lineFrame)return
    lineClock=snapshot.now
    lineLayer(line,snapshot,focus)
    // Animate the inspected machine and the truck. Other bays use batched
    // equipment, with clock-driven status and inventories on the data layer.
    previous=-1
    stations.forEach((station,i)=>{
      const event=snapshot.cells[i].active[0]
      const live=!!event&&(i===5||i===focus&&i!==2)
      station.obj.visible=live
      station.parked.visible=!live
      if(!live)return
      let model=line.models[i],dt=lineClock-event.start
      if(i===0)station.setPlan(line.plan,straightPlan)
      if(i===1){
        for(const piece of line.pieces){
          model=piece
          if(dt<piece.total)break
          dt-=piece.total
        }
        if(cuttingPart!==model.part){
          cuttingPart=model.part
          station.setPlan(line.plan,cuttingPart.i)
        }
      }
      const u=model?phaseAt(model,dt/model.total):dt/(event.end-event.start)
      station.update(u,dt,model)
    })
    dirty=true
  }
  function measure(values,fold=false){
    animatePlant.measure(values)
    if(historyMode!==!!values||folded!==fold){
      folded=fold;historyMode=!!values
      if(current<0){scopeName='plant';if(tween)tween.to=home();else glide('adjust',810)}
    }
    dirty=true
  }
  function lighting(){
    const d=distance(),near=1-smooth(d,22,94),at=controls.target
    const aim=at.clone()
    animatePlant.inside(at,1-smooth(d,45,123))
    interior(camera.position)
    // Follow the actual subject with the same shadow camera from site to seam.
    const radius=T.MathUtils.clamp(d*.93,8,148)
    const moved=key.target.position.distanceToSquared(at)>.00001
    if(Math.abs(shadowScale-radius)>.001||moved){
      shadowScale=radius
      key.target.position.copy(at)
      key.position.copy(at).addScaledVector(vec(-.55,1,.41),radius*1.39)
      Object.assign(key.shadow.camera,{left:-radius,right:radius,bottom:-radius,top:radius,near:.15,far:radius*3.5})
      key.shadow.camera.updateProjectionMatrix()
      key.shadow.normalBias=radius*.00039+.003
      key.shadow.bias=-.00016
      renderer.shadowMap.needsUpdate=true
    }
    work.position.copy(aim).add(vec(-3,7,3.7));work.target.position.copy(aim)
    edge.position.copy(aim).add(vec(3.4,4.6,-3.5))
    work.intensity=near*106;edge.intensity=near*46
    scene.environmentIntensity=mix(.61,.52,near)
    renderer.toneMappingExposure=mix(1.07,.98,near)
    key.intensity=mix(2.54,1.13,near)
    rim.intensity=mix(1.28,.91,near)
    scene.fog.near=d+4;scene.fog.far=d+mix(270,48,near)
    ao.configuration.aoRadius=mix(28,47,near)
    ao.configuration.intensity=mix(3.35,4.12,near)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(el)
  controls.addEventListener('change',()=>dirty=true)
  controls.addEventListener('start',()=>{tracking=false})
  function followPose(u,station){
    if(!readClock().study){
      if(current===4&&u>.61){
        const pose=operationPose(home(),current,Math.min(1,.61+(u-.61)*1.28),station)
        pose.look.x+=3.4*smooth(u,.61,.83)*(1-smooth(u,.86,1))
        return pose
      }
      return operationPose(home(),current,u,station)
    }
    const p=home()
    if(current===2||current===1){
      p.direction=vec(.108,1,.51).normalize()
      p.look.y=current===2?.66:1.08
      if(current===2)p.look.z=station.obj.position.z+1.1
    }else if(current===3){
      p.direction=vec(.06,1,.37).normalize()
      p.span*=.73
    }else if(current===4){
      p.direction=vec(-.46,1,.87).normalize()
    }else{
      p.direction=vec(.21,.32,1).normalize()
      p.look.y=2.37;p.span*=.91
    }
    return p
  }
  function draw(now){
    drawId=requestAnimationFrame(draw)
    const clock=readClock()
    if(document.hidden){last=now;return}
    const delay=dirty||tween?0:current<0?62:28
    if(!w||!h||now-last<delay)return
    if(!dirty&&!tween&&current<0&&(lineFrame||cover===1)){last=now;return}
    if(!dirty&&!tween&&current>=0&&!clock.playing&&touch===clock.seconds){last=now;return}
    const dt=Math.min((now-last)/1000,.105)
    time+=dt;last=now
    let settling=false
    if(tween){
      tween.elapsed+=dt
      const u=Math.min(1,tween.elapsed/tween.duration)
      apply(pathPose(tween.from,tween.to,u,tween.kind))
      if(u===1)finish()
    }else settling=controls.update()
    if(previous>=0&&(!tween||distance()>60)){
      stations[previous].obj.visible=false
      stations[previous].parked.visible=true
      previous=-1
    }
    if(current>=0){
      const duration=clock.duration||chapters[current][0],station=stations[current]
      if(clock.playing&&!tween)clock.seconds=Math.min(duration,clock.seconds+dt*clock.speed)
      const u=phaseAt(playMap(clock.model),clock.seconds/duration)
      station.update(u,clock.seconds,clock.model,clock.study)
      if(current===0)station.picks.forEach((o,i)=>o.material=(review>=0?i===review:!overlay||i%3===part)?m.selection:m.passive)
      if(tracking&&!tween&&!top)apply(followPose(u,station))
      if(!tween&&(now-lastProgress>65||clock.seconds>=duration&&clock.playing)){
        lastProgress=now;progress(clock.seconds)
      }
      if(clock.playing||dirty||touch!==clock.seconds)renderer.shadowMap.needsUpdate=true
      touch=clock.seconds
    }
    lighting()
    animatePlant(lineFrame?lineClock*.027:time,camera,dt)
    if(current<0&&dirty){
      camera.updateMatrixWorld()
      labels.forEach((node,i)=>{
        project.copy(points[i]).project(camera)
        const x=(1+project.x)*w/2,y=(1-project.y)*h/2
        node.style.left=x+'px';node.style.top=y+'px'
        node.style.visibility=(x<24||x>w-24||y<8||y>h-20||project.z>1)?'hidden':'visible'
      })
    }
    composer.render()
    if(overlay&&review<0&&!clock.study){
      const reveal=tween?smooth(tween.elapsed/tween.duration,.82,1):1
      if(reveal>0)productModel.draw(stations[current],camera,phaseAt(playMap(clock.model),clock.seconds/clock.duration),clock.seconds,separation,reveal)
    }
    dirty=settling
  }
  function start(e){if(e.target!==renderer.domElement){down=null;return}down=[e.clientX,e.clientY]}
  function end(e){
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4||e.button!==0)return
    const box=el.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2((e.clientX-box.left)/w*2-1,1-(e.clientY-box.top)/h*2),camera)
    if(tween)return
    const station=stations[current]
    if(station?.picks){
      const hit=ray.intersectObjects(station.picks.filter(o=>o.parent.visible),false)[0]
      if(hit)onPart(hit.object.userData.part,false,true,hit.object.userData.slot)
      return
    }
    if(current>=0)return
    const p=ray.ray.intersectPlane(new T.Plane(vec(0,1,0),-1.45),new T.Vector3())
    if(!p||Math.abs(p.x)>108||Math.abs(p.z)>64)return
    onHit(cover>.5?-1:Math.abs(p.z)<6?2:p.z<0?(p.x<-42?0:p.x<26?3:4):(p.x<-42?1:p.x<26?2:5))
  }
  el.addEventListener('pointerdown',start);el.addEventListener('pointerup',end)
  drawId=requestAnimationFrame(draw)
  function setPlan(next,straight,slot){
    if(!next.valid||plan===next&&slot===cutSlot)return
    cutSlot=slot
    straightPlan=straight
    plan=next
    stations[0].setPlan(plan,straight)
    const cnc=stations[1]
    cnc.setPlan(plan,cutSlot)
    cnc.update(0,0)
    machinery.remove(cnc.parked)
    cnc.parked.children.forEach(o=>o.dispose())
    cnc.parked=parkedStation(cnc.obj)
    cnc.parked.visible=!cnc.obj.visible
    machinery.add(cnc.parked)
    productModel?.setPlan(plan,cutSlot)
    renderer.shadowMap.needsUpdate=dirty=true
  }
  function processChanged(frame){
    dirty=renderer.shadowMap.needsUpdate=true
    if(!frame||current<=0||top)return
    tracking=true
    const clock=readClock()
    const to=followPose(phaseAt(playMap(clock.model),clock.seconds/clock.duration),stations[current])
    if(tween)tween.to=to
    else if(reduce())apply(to)
    else{glide('adjust',540);if(tween)tween.to=to}
  }
  return {show,scope,lineMode,lineUpdate,setPlan,processChanged,review:on=>{review=on;dirty=true},language:zh=>{scene.traverse(o=>o.userData.translate?.(zh));dirty=true},separate:value=>{separation=value;dirty=true},measure,
    flow:animatePlant.flow,highlight:i=>animatePlant.highlight(!tween&&cover<.5?i:-1),
    frame:()=>{tracking=false;scopeName='plant';productModel?.reset();glide('adjust',740)},
    track:()=>{
      if(current<0||tween)return
      tracking=true
      glide('adjust',850)
      if(tween)tween.to=followPose(phaseAt(playMap(readClock().model),readClock().seconds/readClock().duration),stations[current])
    },
    zoom:factor=>{
    if(tween)return
    tracking=false
    const v=camera.position.clone().sub(controls.target)
    camera.position.copy(controls.target).add(v.multiplyScalar(1/factor));controls.update();dirty=true
  },dispose(){
    cancelAnimationFrame(drawId);observer.disconnect();controls.dispose()
    el.removeEventListener('pointerdown',start);el.removeEventListener('pointerup',end)
    scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
    productModel?.dispose();hdr.dispose();key.shadow.dispose();composer.passes.forEach(p=>p.dispose?.());composer.dispose()
    renderer.dispose();renderer.domElement.remove()
  }}
}
