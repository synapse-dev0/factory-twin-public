import {weldPool} from './weldPool'
import * as T from 'three'
import {group,box,shaft,mesh,vec,side,ease,batch} from '../workshop'
import {robot,arc} from '../arm'
import {fillet} from './fabrication'
import {rolledSteel,shopfloor} from './weldLine'
import {shot,blend} from './machineTools'
import {excavatorArm} from './engineeringFleet'
import {widths} from './engineeringBatch'
import {orders,frameId} from './batchOrders'

// Form the opposed side plates back into the same orientation they have in
// the fixture. Their holes and lower break line come from the released kit.
export function orderWeld(root,m,job,display=null){
  const i=job.index,parts=orders[i].kits[job.side],w=widths[i]
  const length=(w-10)*.006,y=1.54,steel=rolledSteel(m,!display)
  root.name=frameId(i,job.side)
  if(!display)shopfloor(root,m)
  const stand=group(root)
  box(stand,m.iron,0,.18,0,3.28,.34,1.5,.035)
  for(const x of [-1.3,0,1.3])box(stand,m.base,x,.68,0,.22,.76,1.27,.01)
  box(stand,m.graphite,0,1,0,3.28,.16,1.47,.01)
  for(let j=-9;j<=9;j++)box(stand,m.lathe,j*.17,1.085,0,.149,.027,1.44,.004)
  for(const d of side)for(const a of [-.38,0,.38]){
    const x=length*a,z=.23*d,centre=a>0?1.427:1.294
    const h=centre-1.126
    box(stand,m.base,x,1.098+h/2,z,.19,h,.25,.006)
    box(stand,m.amber,x,centre,z,.087,.075,.18,.006)
    shaft(stand,m.lathe,x,centre,.15*d,.021,.144,'z')
    shaft(stand,m.iron,x,centre,.087*d,.038,.024,'z')
    for(const b of side)shaft(stand,m.alloy,x+b*.07,centre-.018,z,.017,.018,'y',true)
  }
  if(display!=='fixture')box(stand,m.graphite,0,.14,-1.96,1.16,.28,1.1,.025)
  batch(stand)
  const walls=parts.slice(0,2).map((p,j)=>{
    const geo=new T.Shape()
    const point=([x,v])=>[(j?w-x:x)*.006-w*.003,(5-(j?115-v:v))*.006]
    p.poly.forEach((a,k)=>k?geo.lineTo(...point(a)):geo.moveTo(...point(a)))
    geo.closePath()
    for(const a of p.holes)geo.holes.push(new T.Path().absarc(...point(a),.006*a[2],0,Math.PI*2,true))
    const piece=mesh(root,new T.ExtrudeGeometry(geo,{depth:.016,bevelEnabled:false}),steel,0,y,side[j]*.066-.008)
    piece.name=p.id
    return piece
  })
  const cover=box(root,steel,0,y+.008,0,length,.016,.15,.002)
  cover.name=parts[2].id
  const sole=group(root)
  sole.name=parts[3].id
  const line=[[-length/2,-.414],[-w*.00108,-.414],[w*.00108,-.186],[length/2,-.186]]
  for(let j=1;j<4;j++){
    const [x,h]=line[j-1],[X,H]=line[j]
    box(sole,steel,(X+x)/2,y+(h+H)/2-.008,0,Math.hypot(X-x,H-h),.016,.15,.002).rotation.z=Math.atan2(H-h,X-x)
  }
  function locate(u){
    walls.forEach((p,j)=>{
      const q=1-ease(u,j*.065,.17+j*.065)
      p.position.y=y+.54*q
      p.position.z=side[j]*(.066+.34*q)-.008
    })
    cover.position.y=y+.008+.89*(1-ease(u,.12,.3))
  }
  if(display==='fixture')return {update:locate}
  const arm=robot(group(root,0,.28,0),{...m,gun:true,weldBay:!display},0,-1.96,false,false,display?m.shell:m.weldEnamel||m.amber)
  const effect=display?arc(root,m,true):weldPool(root,m)
  const seams=side.map((s,j)=>fillet(root,m,length-.11,!!j))
  const view=shot(vec(0,1.38,-.2),vec(.39,.52,1),2.8,4.25)
  const near=shot(vec(0,1.52,0),vec(-.38,.59,1),1.67,length+1.28)
  let focus=view
  return {look:[0,1.45,0],eye:[.39,.52,1],span:3.3,shot:()=>focus,update(u,t){
    locate(u)
    const pass=u<.62?0:1
    const a=ease(u,.32,.59),b=ease(u,.65,.92),q=pass?b:a
    const burning=q>0&&q<1
    const z=.076*side[pass],x=(q-.5)*(length-.11)*(pass?-1:1)
    const target=vec(x,y+.013,z)
    const lift=1-ease(u,.21,.32)+ease(u,.59,.62)-ease(u,.62,.65)+ease(u,.92,1)
    const tool=target.clone()
    tool.y+=lift*.34-.28;tool.z-=lift*.45
    tool.z+=.152*ease(u,.59,.65)-(pass?.152:0)
    arm(tool)
    effect(target,t,burning)
    seams[0](y+.008,-.076,a,pass===0&&burning,0)
    seams[1](y+.008,.076,b,pass===1&&burning,0)
    focus=blend(view,near,ease(u,.16,.4)-ease(u,.83,1))
  }}
}

// Reuse the same deck, tracks and detailed front attachments as R&D. A rig
// continues through the full crane cell. Excavators never inherit its mast.
export function orderAssembly(root,m,rig,i,p,plan){
  rig.sync(p,plan,-1,0,null)
  const mini=i===1,[tracks,house]=rig.units
  for(const unit of rig.units.slice(2))unit.visible=false
  root.add(rig.root)
  const mount=group(rig.root)
  for(const step of excavatorArm(mount,rig.palette,mini)){/* build one model */}
  if(mini){tracks.scale.x*=.93;house.scale.x*=.89}
  const floor=group(root)
  for(const d of side){
    box(floor,m.iron,0,.055,d*2.28,16,.11,.14)
    box(floor,m.caution,0,.012,d*3.76,16,.02,.08)
    for(let j=-7;j<=7;j++)box(floor,m.base,j,.078,d*2.28,.21,.047,.37)
  }
  batch(floor)
  const hull=new T.Box3().setFromObject(mount)
  const mid=hull.getCenter(vec()),extent=hull.getSize(vec())
  const wide=shot(vec(mid.x*.55,Math.max(2,mid.y*.85),0),vec(.24,.34,1),Math.max(6.9,extent.y+2.3),Math.max(12.2,hull.max.x+5.7))
  const close=shot(vec(0,1.56,0),vec(-.42,.54,1),5.3,9.4)
  let focus=close
  return {look:[1.6,2.5,0],eye:[.4,.45,1],span:8,shot:()=>focus,update(u){
    tracks.position.x=-3.2*(1-ease(u,0,.26))
    house.position.y=3.1*(1-ease(u,.15,.55))
    mount.visible=u>.25
    mount.position.set(1.45*(1-ease(u,.45,.87)),.9*(1-ease(u,.31,.82)),0)
    focus=blend(close,wide,ease(u,.12,.58))
  }}
}
