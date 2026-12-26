import * as T from 'three'
import {mesh,box,group,shaft,vec,tube,side,ease,batch} from '../workshop'
import {finishes,torso,opticalPod,footPlate,limb,gripper} from './humanoid'
const pi=Math.PI
function tools(g,m,c){
  const torch=group(g),grinder=group(g)
  torch.name='Hand torch';grinder.name='Angle grinder'
  // Local origin is the working point, including the exposed filler wire.
  tube(torch,m.lathe,[[0,0,0],[.001,.005,.008],[.003,.012,.018]],.0016,5)
  tube(torch,m.copper,[[.003,.012,.018],[.008,.024,.035],[.017,.044,.066]],.011,10)
  tube(torch,m.iron,[[.015,.043,.065],[.024,.058,.09],[.033,.072,.135],[.049,.072,.178]],.013,16)
  tube(torch,m.rubber,[[.042,.07,.161],[.065,.07,.205],[.092,.053,.248],[.124,.016,.278],[.139,-.033,.306]],.03)
  tube(torch,m.orange,[[.054,.079,.181],[.084,.079,.227],[.112,.045,.263]],.025)
  tube(torch,m.cable,[[.137,-.022,.3],[.145,-.046,.323],[.158,-.055,.351]],.017)
  // The tilted rim meets the seam at the lower edge of the disc.
  const angle=.75,radius=.086
  const head=group(grinder,0,radius*Math.cos(angle),radius*Math.sin(angle))
  head.rotation.x=angle
  group(head,0,-radius,0).name='Grinding contact'
  const disc=group(head);disc.name='Abrasive wheel'
  const guard=new T.RingGeometry(.045,.095,40,1,0,pi)
  mesh(head,guard,m.iron,0,0,.019)
  mesh(head,guard,m.graphite,0,0,-.019).rotation.y=pi
  shaft(disc,m.iron,0,0,0,radius,.011,'z')
  shaft(disc,m.rubber,0,0,-.008,.076,.008,'z')
  shaft(disc,m.lathe,0,0,-.015,.025,.01,'z',true)
  box(disc,m.amber,0,.049,-.013,.009,.031,.003)
  mesh(head,new T.CylinderGeometry(.095,.095,.04,36,1,true,-pi/2,pi),m.carbon).rotation.x=-pi/2
  shaft(head,m.alloy,0,0,.023,.029,.041,'z')
  box(grinder,m.iron,0,.062,.105,.066,.082,.072,.014)
  box(grinder,m.graphite,0,.108,.119,.091,.077,.096,.019)
  shaft(grinder,m.graphite,.008,.100,.218,.048,.173,'z')
  shaft(grinder,m.caution,.008,.10,.165,.049,.035,'z')
  shaft(grinder,m.rubber,.008,.10,.334,.033,.13,'z')
  shaft(grinder,m.iron,-.076,.104,.203,.016,.082,'x')
  shaft(grinder,m.rubber,-.139,.104,.203,.023,.105,'x')
  const hands=side.map(s=>gripper(g,c,s))
  const wire=group(torch);wire.name='Hand contact'
  return {hands,pose(mode,t){
    const grind=mode==='grind',fit=mode==='guide'
    torch.visible=!grind&&!fit;grinder.visible=grind
    disc.rotation.z=83*t
    hands.forEach((hand,i)=>{
      const s=side[i]
      if(fit)hand.position.set(.14*s,.01,.058)
      else if(grind)hand.position.set(i?.024:-.13,.118,i?.327:.223)
      else hand.position.set(i?.151:.037,i?.006:.063,i?.303:.221)
      hand.rotation.set(fit?-.42:grind?-.83:-.36,fit?0:grind?.12:.33,grind&&!i?1.5:s*.26)
    })
  }}
}

// Deform a single tube in place. No geometry creation or disposal on a seek.
function lead(parent,m){
  const cart=group(parent,3.45,0,1.16)
  cart.name='Wire feeder'
  for(const s of side){
    for(const k of side)shaft(cart,m.rubber,s*.172,.052,k*.153,.05,.042,'z')
    shaft(cart,m.iron,s*.17,.641,.153,.013,.242)
  }
  shaft(cart,m.cable,0,.759,.153,.019,.36,'x')
  box(cart,m.iron,0,.121,0,.493,.066,.39,.01)
  box(cart,m.graphite,0,.36,0,.463,.438,.367,.026)
  box(cart,m.caution,0,.51,0,.47,.119,.382,.02)
  box(cart,m.carbon,0,.52,.191,.363,.085,.014,.006)
  for(let i=0;i<7;i++)box(cart,m.rubber,0,.194+.032*i,.186,.344,.014,.005)
  for(let i=0;i<3;i++)shaft(cart,i===1?m.green:m.alloy,.115*(i-1),.52,.207,.017,.017,'z')
  shaft(cart,m.rubber,-.241,.26,0,.039,.05,'x')
  batch(cart)
  const points=Array.from({length:9},()=>vec()),curve=new T.CatmullRomCurve3(points)
  const n=32,segments=7
  const hose=mesh(parent,new T.TubeGeometry(curve,n,.012,segments,false),m.cable)
  const {position,normal}=hose.geometry.attributes
  const p=vec(),tangent=vec(),right=vec(),up=vec(),radial=vec()
  hose.frustumCulled=false
  return (base,grind,fit)=>{
    cart.visible=hose.visible=!fit
    if(fit)return
    const {x,y,z}=base
    points[0].set(x+(grind?.008:.158),y+(grind?.1:-.055),z+(grind?.38:.351))
    points[1].copy(points[0]).add(vec(.1,-.04,.105))
    points[2].set(x+.51,y*.73,z+.73)
    points[3].set(x+.57,.19,z+.91)
    points[4].set(x+.64,.019,z+1.07)
    points[5].set((x+3.32)*.5,.016,1.67)
    points[6].set(2.9,.016,1.38)
    points[7].set(3.05,.128,1.16)
    points[8].set(3.2,.26,1.16)
    right.set(0,1,0)
    for(let i=0;i<=n;i++){
      curve.getPoint(i/n,p);curve.getTangent(i/n,tangent)
      p.y=Math.max(.014,p.y)
      up.crossVectors(tangent,right).normalize();right.crossVectors(up,tangent).normalize()
      for(let j=0;j<=segments;j++){
        const a=j*2*pi/segments,k=i*(segments+1)+j
        radial.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a))
        normal.setXYZ(k,radial.x,radial.y,radial.z)
        position.setXYZ(k,p.x+.012*radial.x,p.y+.012*radial.y,p.z+.012*radial.z)
      }
    }
    position.needsUpdate=normal.needsUpdate=true
  }
}

// All transforms are station-local and depend only on the playhead. The
// supporting foot stays planted while its partner swings to the next foothold.
export function welder(root,m){
  const build=welderSteps(root,m)
  let result
  do{result=build.next()}while(!result.done)
  return result.value
}
export function* welderSteps(root,m){
  const actor=group(root),c=finishes(),body=group(actor),head=group(actor),grip=group(actor)
  actor.name='Articulated welder';head.name='Optical pod'
  actor.userData={kind:'humanoid',role:'weld'}
  torso(body,c);yield
  opticalPod(head,c);yield
  const feed=lead(actor,m),gun=tools(grip,m,c)
  yield
  const sides=[]
  for(const s of side){
    const foot=group(actor)
    foot.name=s<0?'Left foot':'Right foot'
    footPlate(foot,c)
    const leg=limb(actor,c,s,true)
    yield
    sides.push({s,foot,leg,arm:limb(actor,c,s,false)})
    yield
  }
  const aim=vec(),local=(x,y,z)=>vec(x,y,z).applyQuaternion(body.quaternion).add(body.position)
  function pose(point,mode,t,lift=0,stand=1.178){
    const {x,y,z}=point,fit=mode==='guide',grind=mode==='grind'
    const crouch=T.MathUtils.clamp((1.49-y)/.46,0,1),step=.197,cycle=x/(2*step)
    const swing=.5-.5*Math.cos(cycle*4*pi)
    const yaw=.524+.034*Math.sin(cycle*2*pi)
    const reach=fit?.035:0
    const tilt=.246+.25*crouch+reach-.115*lift
    const depth=Math.max(stand,z+.765)
    body.position.set(x+.324+.026*Math.sin(2*pi*cycle),.94-.052*crouch+.013*swing,depth)
    body.rotation.set(-tilt,yaw,.026*Math.cos(2*pi*cycle),'YXZ')
    head.position.copy(local(0,.643,-.047))
    const to=head.position.clone().sub(point)
    head.rotation.set(-Math.atan2(to.y,Math.hypot(to.x,to.z))*.8-.035,Math.atan2(to.x,to.z),-.06,'YXZ')
    grip.position.copy(point)
    grip.position.z+=lift*.103
    grip.position.y+=lift*.069
    gun.pose(mode,t)
    feed(grip.position,grind,fit)
    sides.forEach(({s,foot,arm,leg},i)=>{
      const phase=cycle+i*.5,part=phase-Math.floor(phase)
      const stride=ease(part,.08,.46),rise=Math.sin(pi*stride)
      const planted=(Math.floor(phase)+stride-.23-i*.5)*step*2
      foot.position.set(planted+.323+s*.20,.051*rise,depth+s*.087+.045*rise)
      foot.rotation.set(.094*rise,-s*.23,0)
      leg(local(s*.104,-.027,0),foot.position.clone().add(vec(0,.121,0)))
      const hand=gun.hands[i]
      arm(local(s*.208,.439,-.023),vec(0,0,.063).applyQuaternion(hand.quaternion).add(hand.position).add(grip.position))
    })
    aim.set(x+.156,fit?1.16+(y-1.17)*.29:1.27+(y-1.17)*.55,(depth+z)*.5-.11)
  }
  return {actor,aim,pose}
}
