import {plate,transferCell} from './automationModels'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {group,mesh,box,shaft,bolts,palette,P,lamp,side,vec,batch,decal,tube,ease} from '../workshop'
import {robot,arc} from '../arm'
import {industrialFinish} from './photometry'
import {contacts} from './shopDetails'
import {workshopFloor} from './finishes'
import {rolledSteel} from './weldLine'
import {sheaveCheeks} from './frameCell'
import {fillet,gusset} from './fabrication'
import {atTime,ratio,studyJoints,program} from './weldStudy'
import {bindContextGuard} from './webglGuard.js'

// Two opposed welding robots on independent linear slides. Tool targets are
// transformed out of the indexed fixture, then into the moving robot bases.
function buildCell(scene,m,shop,task){
  const fixed=group(scene),disc=group(scene),pallet=group(disc,0,1.165)
  const paint=P(0xe68f25,.29,.31),teal=lamp(0x52f2d5),ice=lamp(0x84bbff),steel=rolledSteel(m)
  industrialFinish(m)
  workshopFloor(m.floor)
  m.floor.color.set(shop?0xa3a6a8:0x858d92)
  m.floor.roughness=.67
  if(task?.handling)return transferCell(scene,m,task)
  box(fixed,m.floor,0,-.09,0,34,.17,34)
  // Show the transfer lane, fence limits and clear landing zones in metres.
  const lanePaint=group(fixed),pads=[[0,0,3.85,3.85]]
  for(const s of side){
    const z=s*4.22
    box(lanePaint,m.caution,0,.002,z,9.22,.004,.083)
    box(lanePaint,m.paint,0,.002,z+s*1.18,9.22,.004,.051)
    for(const t of side){
      box(lanePaint,m.caution,t*4.57,.002,s*2.63,.08,.004,3.11)
      box(lanePaint,m.caution,t*4.56,.002,s*.98,.75,.004,.074)
      for(let j=0;j<5;j++)box(lanePaint,m.caution,t*(4.2-j*.22),.002,z-s*.28,.098,.004,.37).rotation.y=s*t*.61
      if(s>0)pads.push([t*2.72,0,3.41,1.69])
    }
    pads.push([0,s*2.68,3.9,1.79],[-3.05,s*2.65,2.1,1.21])
  }
  batch(lanePaint)
  contacts(fixed,pads,-.001)
  const pedestal=group(fixed);pedestal.userData.device=2;disc.userData.device=2
  for(const [y,r,h,mat] of [[.12,1.43,.24,m.graphite],[.34,1.24,.26,m.base],[.48,1.29,.08,m.carbon],[.55,1.25,.05,m.lathe],[.605,1.23,.054,m.graphite],[.68,1.31,.092,m.amber],[.79,1.29,.135,m.iron]]){
    shaft(y<.6?pedestal:disc,mat,0,y,0,r,h)
  }
  bolts(pedestal,m.lathe,0,.26,0,1.346,36,.027)
  bolts(disc,m.alloy,0,.864,0,1.184,44,.017)
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24
    box(disc,m.carbon,1.312*Math.sin(a),.68,1.312*Math.cos(a),.07,.095,.012).rotation.y=a+.09
  }
  const feed=group(fixed);feed.userData.device=4
  for(const s of side){
    for(const f of side){
      box(feed,m.graphite,s*2.73,.738,f*.41,2.84,.21,.128,.012)
      box(feed,m.alloy,s*2.73,.865,f*.41,2.84,.043,.083)
      for(const x of [1.68,2.63,3.91]){
        box(feed,m.iron,s*x,.34,f*.41,.14,.68,.14)
        box(feed,m.base,s*x,.04,f*.41,.31,.08,.29)
      }
    }
    for(let j=0;j<17;j++){
      const x=s*(1.394+j*.166)
      shaft(feed,m.alloy,x,.924,0,.053,.932,'z')
      for(const f of side)shaft(feed,m.carbon,x,.924,f*.463,.034,.047,'z',true)
    }
    box(disc,m.alloy,0,.916,s*.406,2.38,.122,.077)
    for(const d of side)box(fixed,m.caution,3.91*s,.002,3.53*d,.82,.005,.037)
  }
  box(pallet,m.iron,0,-.14,0,2.31,.095,1.085,.013)
  box(pallet,steel,0,-.046,0,1.84,.092,.89,.009)
  const clamps=[]
  for(const sign of side){
    for(const f of side){
      const x=(1.037+(task?.offsets[clamps.length]||0)*.001)*sign,z=.282*f
      box(pallet,m.graphite,x,-.049,z,.2,.09,.181,.009)
      shaft(pallet,m.iron,x,.027,z,.063,.111)
      const head=group(pallet,x,.07,z);head.userData.device=3;clamps.push(head)
      box(head,paint,-sign*.086,0,0,.304,.053,.097,.009)
      shaft(head,m.alloy,-sign*.194,-.046,0,.031,.047)
      shaft(head,m.lathe,0,.025,0,.03,.075,'y',true)
      shaft(head,m.lathe,0,-.1,0,.022,.206)
    }
    for(let j=-8;j<=8;j++){
      shaft(pallet,m.carbon,j*.126,-.09,sign*.491,.017,.006)
      shaft(pallet,m.lathe,j*.126,-.085,sign*.491,.011,.008,'y',true)
    }
    if(!task)for(const x of [-.43,.305])gusset(pallet,m,steel,x,0,-sign*.284,.14,.137,sign)
  }
  const fit=task?studyJoints(task.r):null
  const span=fit?.span||1.46
  const joints=fit?.span?fit.joints:[{x:0,z:.317},{x:0,z:-.317}]
  if(task){
    const part=plate(pallet,steel,task.r,1.6,.79)
    part.rotation.x=-Math.PI/2
    const height=task.r.thick*Math.min(1.6/task.r.L,.79/task.r.W)
    if(fit.span)for(const {x,z} of joints){
      box(pallet,steel,x,height+.07,z,span,.14,.044,.003)
      for(const s of side)shaft(pallet,m.lathe,x+s*span*.34,height+.14,z,.011,.01,'y',true)
    }
  }else{
    for(const [x,h] of [[-.647,.45],[.475,.22]])box(pallet,steel,x,h/2,0,.054,h,.572,.004)
    sheaveCheeks(pallet,m,steel).forEach((cheek,i)=>{cheek.position.set(0,.004,side[i]*.318);batch(cheek)})
  }
  const rise=task?task.r.thick*Math.min(1.6/task.r.L,.79/task.r.W):0
  const seams=joints.map(({x,z},i)=>{const g=group(pallet,x,rise,z-(i?-.317:.317));return {g,draw:fillet(g,m,span)}})
  const danger=lamp(0xff613d),ghost=group(pallet),ring=mesh(pallet,new T.TorusGeometry(.145,.009,10,40),danger)
  ring.rotation.x=Math.PI/2
  for(const {x,z} of joints)for(let j=0;j<27;j++)box(ghost,m.alloy,x+(j-13)*span/27,rise+.05,z+Math.sign(z)*.085,span/46,.012,.012)
  // Mark the two original handover points separately from the movable split.
  const original=program({share:0,overlap:false,interlock:true,clearance:90,span,work:task?.r.weld})
  for(const seam of original.paths.slice(0,2)){
    const joint=joints[seam.side],x=seam.to+joint.x,z=joint.z+Math.sign(joint.z)*.085
    box(ghost,m.caution,x,rise+.05,z,.018,.032,.079)
  }
  batch(ghost)
  const marks=Array.from({length:4},(_,j)=>{
    const g=group(pallet);g.userData.path=j
    const line=box(g,j%2?ice:teal,0,0,0,1,.012,.012)
    const point=mesh(g,new T.SphereGeometry(.023,16,10),line.material)
    return {g,line,point}
  })
  const arms=[1,-1].map((sign,i)=>{
    const frame=group(scene,0,.34,sign*2.68);frame.userData.device=i
    frame.rotation.y=sign*Math.PI/2
    const solve=robot(frame,{...m,gun:true},0,0,false,false,paint)
    const flash=arc(scene,m,true)
    const track=group(fixed);track.userData.device=i
    for(const f of side){
      box(track,m.iron,0,.076,sign*2.68+f*.43,3.07,.145,.191,.012)
      box(track,m.lathe,0,.163,sign*2.68+f*.43,3.05,.035,.123)
      for(let j=-7;j<=7;j++)shaft(track,m.carbon,j*.198,.182,sign*2.68+f*.43,.014,.008,'y',true)
    }
    for(let j=-4;j<=4;j++)box(track,m.graphite,j*.35,.049,sign*2.68,.143,.094,1.15)
    box(frame,m.base,0,-.13,0,1.5,.105,1.33,.016)
    box(frame,i?ice:teal,0,-.138,.666*sign,1.11,.019,.009)
    decal(frame,i?'RB   /   02':'RA   /   01',0,-.13,.668*sign,.41,.068,'#fff','front','#202e3a').rotation.y=i?Math.PI:0
    const tip=vec(),local=vec()
    batch(track)
    return (state,plan,t)=>{
      const event=state.active[i],path=event.seam
      const arcOn=event.key==='weld'
      const u=path?ratio(t,event.start,event.end):0
      const blend=!path?0:arcOn?1:ease(event.key==='back'?1-u:u)
      const offset=Math.sin(blend*Math.PI)*plan.cfg.clearance*.001
      const joint=path&&joints[path.side]
      const x=path?(joint.x+T.MathUtils.lerp(path.from,path.to,ratio(t,path.start,path.end)))*(path.pass?-1:1):0
      frame.position.x=x*blend*.58+(plan.cfg.shift||0)*.001
      tip.set(x*blend,2.145-(.969-rise)*blend+offset,sign*(1.13- (1.09-Math.abs(joint?.z||.317))*blend))
      frame.updateMatrixWorld()
      solve(frame.worldToLocal(local.copy(tip)))
      flash(tip,t*.18,arcOn)
    }
  })
  for(const sign of side){
    for(const x of [-3.55,-1.76,0,1.76,3.55]){
      box(fixed,m.base,x,1.04,sign*4.02,.081,2.09,.084)
      box(fixed,m.caution,x,2.065,sign*4.02,.092,.106,.096)
      box(fixed,m.iron,x,.061,sign*4.02,.22,.118,.223)
    }
    for(const x of [-3.55,3.55]){
      box(fixed,m.caution,x,1.075,sign*4.02,.094,1.89,.092)
      box(fixed,m.graphite,x,1.39,sign*3.96,.17,.34,.07)
      box(fixed,m.led,x,1.45,sign*3.922,.087,.037,.015)
    }
    for(const y of [.19,1.99])box(fixed,m.iron,0,y,sign*4.02,7.1,.057,.046)
    for(let j=-43;j<=43;j++)box(fixed,m.carbon,j*.08,1.09,sign*4.02,.008,1.76,.007)
    for(let j=0;j<16;j++)box(fixed,m.carbon,0,.27+j*.109,sign*4.02,7.08,.007,.007)
    box(fixed,m.caution,0,.004,sign*3.77,7.1,.006,.03)
    for(let j=0;j<2;j++){
      const x=-3.42+j*.74,z=sign*2.65
      box(fixed,m.base,x,.085,z,.7,.17,.77)
      box(fixed,m.paint,x,.973,z,.69,1.63,.757,.015)
      box(fixed,m.iron,x+.35,1.427,z,.015,.251,.42)
      box(fixed,m.screen,x+.36,1.429,z,.01,.155,.256)
      for(let k=0;k<12;k++)box(fixed,m.graphite,x+.346,.35+k*.025,z,.017,.012,.51)
      for(const f of side)shaft(fixed,f>0?m.green:m.amber,x+.36,1.182,z+f*.126,.025,.027,'x')
      tube(fixed,m.cable,[[x+.15,.21,z],[x+.4,.03,z],[x+.86,.029,z+.07],[0,.03,z]],.028)
    }
  }
  if(shop){
    for(const z of [-6,6])for(const x of [-5,0,5]){
      box(fixed,m.iron,x,3.5,z,.27,7,.36)
      box(fixed,m.caution,x,.55,z,.286,1.1,.39)
      box(fixed,m.led,x,5.6,z,3.35,.056,.11)
    }
    box(fixed,m.base,-6.4,3,0,.24,6,16)
    for(let i=-13;i<=13;i++)box(fixed,m.iron,-6.21,3,i*.55,.072,6,.08)
    decal(fixed,task?.id||'SF   /   W02',-6.08,2.75,0,3.12,.57,'#d3e2ea','right','#122632')
  }
  batch(fixed);batch(pedestal);batch(feed);batch(disc);batch(pallet)
  return (plan,t,selected,paths,compare,device)=>{
    ring.visible=plan.gap<15||plan.reach<0||device===3
    ring.position.copy(clamps[plan.pad].position);ring.position.y+=.06
    ring.material=plan.gap<15||plan.reach<0?danger:teal
    ghost.visible=!!compare
    const state=atTime(plan,t)
    if(state.stalled)t=plan.index.start
    const smooth=ease(state.angle)
    disc.rotation.y=smooth*Math.PI
    pallet.position.x=state.pallet*3.05*(smooth>.5?-1:1)
    for(const c of clamps)c.position.y=.07+.14*(1-state.grip)
    arms.forEach(update=>update(state,plan,t))
    seams.forEach(({g,draw},i)=>{
      g.scale.x=plan.cfg.reverse?-1:1
      const [first,second]=plan.paths.filter(p=>p.side===i)
      const part=Math.abs(first.to-first.from)/span
      const fraction=ratio(t,first.start,first.end)*part+ratio(t,second.start,second.end)*(1-part)
      draw(.01,i?-.354:.354,fraction,state.active.some(e=>e.key==='weld'&&e.seam.side===i))
    })
    for(const [j,p] of plan.paths.entries()){
      const {g,line,point}=marks[j]
      g.visible=paths
      const joint=joints[p.side]
      g.position.set(joint.x+(p.from+p.to)/2,.026+rise,joint.z+Math.sign(joint.z)*.054)
      line.scale.set(Math.abs(p.to-p.from),selected===j?.022:.009,.012)
      point.position.x=(p.from-p.to)/2;point.scale.setScalar(selected===j?1.6:1)
    }
  }
}

export function mountStudio(host,shop,select,task){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.04,80)
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const canvas=renderer.domElement
  let lost=false
  let dirty=true,closed=false,last,eye,look,frame=0,view=0,dragging=false,updating=false
  const unbindContext=bindContextGuard(canvas,{
    onLost:()=>{lost=true},
    onRestored:()=>{lost=false;renderer.shadowMap.needsUpdate=true;dirty=true;schedule()}
  })
  host.appendChild(canvas)
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35))
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  scene.background=new T.Color(0x0c1823);scene.fog=new T.FogExp2(0x17202b,.038)
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
  const target=pmrem.fromScene(room,.03)
  scene.environment=target.texture;scene.environmentIntensity=.68
  room.dispose();pmrem.dispose()
  const key=new T.DirectionalLight(0xfff7ed,2.95)
  key.position.set(5,9,3);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.4,far:22})
  key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.012;key.shadow.bias=-.00018
  const rim=new T.DirectionalLight(0xdceaff,1.9)
  rim.position.set(-4,5,-5);scene.add(key,rim,new T.HemisphereLight(0xeef5ff,0x636971,1.08))
  function schedule(){if(!closed&&!frame)frame=requestAnimationFrame(draw)}
  const onVisibility=()=>{if(!document.hidden&&(dirty||eye))schedule()}
  document.addEventListener?.('visibilitychange',onVisibility)
  const animate=buildCell(scene,palette(()=>{dirty=true;schedule()}),shop,task)
  const controls=new OrbitControls(camera,canvas)
  controls.enableDamping=true;controls.dampingFactor=.15;controls.enablePan=false
  controls.maxPolarAngle=1.49;controls.minDistance=1.1;controls.maxDistance=23
  controls.addEventListener('change',()=>{dirty=true;if(!updating)schedule()})
  controls.addEventListener('start',()=>{eye=null;dragging=true;schedule()})
  controls.addEventListener('end',()=>{dragging=false;schedule()})
  function focus(id,immediate=false){
    view=id
    const ext=Math.max(1,1.51/camera.aspect)
    const v=[
      [8.25,5.45,4.45,0,1.34,0],[4.4,3.37,6.5,0,1.7,2.05],[4.4,3.37,-6.5,0,1.7,-2.05],
      [3.35,3.85,2.6,0,1.15,0],[2.15,2.62,2,0,1.15,0],[7.38,8,3.5,0,1,0],
      [1.64,1.95,2.38,0,1.25,.31],[1.64,1.95,-2.38,0,1.25,-.31],[.18,11,.02,0,.6,0],[1.4,3.52,2.45,0,1.15,0]
    ][id]
    look=vec(...v.slice(3));eye=vec(...v.slice(0,3)).sub(look).multiplyScalar(ext).add(look)
    if(immediate){camera.position.copy(eye);controls.target.copy(look);eye=null}
    dirty=true
    schedule()
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight
    if(!h||!w)return
    renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
    focus(view,true)
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize()
  let down
  function pick(e){
    if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return
    const r=canvas.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera)
    for(const hit of ray.intersectObjects(scene.children,true)){
      let o=hit.object
      while(o&&o.visible){
        if(o.userData.path!=null&&last?.paths)return select('path',o.userData.path)
        if(o.userData.device!=null)return select('device',o.userData.device)
        o=o.parent
      }
    }
    select('device',-1)
  }
  canvas.onpointerdown=e=>{down={x:e.clientX,y:e.clientY}}
  canvas.onpointerup=pick
  function draw(){
    frame=0
    if(closed||lost||document.hidden||!last)return
    if(eye){
      camera.position.lerp(eye,.14);controls.target.lerp(look,.14)
      if(eye.distanceTo(camera.position)<.002){camera.position.copy(eye);controls.target.copy(look);eye=null}
      dirty=true
    }
    updating=true
    const moved=controls.update()
    updating=false
    if(dirty){
      const {plan,t,selected,paths}=last
      animate(plan,t,selected,paths,last.compare,last.device)
      renderer.render(scene,camera)
      dirty=false
    }
    if(eye||dragging||moved||dirty)schedule()
  }
  schedule()
  return {
    update(values){
      if(!last||last.t!==values.t||last.plan!==values.plan)renderer.shadowMap.needsUpdate=true
      last=values;dirty=true;schedule()
    },
    focus,
    dispose(){
      closed=true;cancelAnimationFrame(frame);frame=0;document.removeEventListener?.('visibilitychange',onVisibility);unbindContext();observer.disconnect();controls.dispose()
      canvas.onpointerdown=canvas.onpointerup=null
      const resources=new Set()
      scene.traverse(o=>{
        if(o.isInstancedMesh)resources.add(o)
        if(o.geometry)resources.add(o.geometry)
        for(const mat of [o.material].flat())if(mat){
          resources.add(mat)
          for(const value of Object.values(mat))if(value?.isTexture)resources.add(value)
        }
      })
      for(const item of resources)item.dispose()
      key.shadow.dispose();target.dispose();renderer.dispose();renderer.forceContextLoss?.();canvas.remove()
    }
  }
}
