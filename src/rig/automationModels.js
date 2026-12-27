import * as T from 'three'
import {group,box,mesh,shaft,side,batch,decal,lamp,P} from '../workshop'
import {atTime,ratio} from './weldStudy'

// Reuse the drawing contour and holes. A scale model fits the presentation fixture.
export function plate(parent,mat,r,width,depth){
  const shape=new T.Shape()
  r.outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y))
  shape.closePath()
  for(const [x,y,radius] of r.holes||[]){
    const hole=new T.Path()
    hole.absarc(x,y,radius,0,2*Math.PI,true)
    shape.holes.push(hole)
  }
  const geo=new T.ExtrudeGeometry(shape,{depth:r.thick,bevelSegments:2,bevelThickness:.7,bevelSize:.7,curveSegments:22})
  geo.translate(-r.L/2,-r.W/2,0)
  const k=Math.min(width/r.L,depth/r.W)
  geo.scale(k,k,k)
  const piece=mesh(parent,geo,mat)
  piece.userData.device=3
  return piece
}

export function transferCell(scene,m,task){
  const frame=group(scene),bridge=group(scene),lift=group(bridge),jaws=group(lift),carrier=group(scene),receiver=group(scene)
  const paint=P(0xe99e2b,.34,.43),light=lamp(0x73ffe1),red=lamp(0xff6240)
  bridge.userData.device=0;lift.userData.device=1;receiver.userData.device=2
  jaws.userData.device=3;carrier.userData.device=4
  box(frame,m.floor,0,-.08,0,28,.15,28)
  let height=.44
  if(task.r.outline?.length>=3&&task.r.L>0&&task.r.W>0){
    const sheet=plate(carrier,m.alloy,task.r,1.92,1.33)
    sheet.rotation.x=-Math.PI/2
    height=task.r.thick*Math.min(1.92/task.r.L,1.33/task.r.W)
  }else{
    // Purchased units travel on a reusable carrier, not a cut steel profile.
    box(carrier,m.iron,0,.056,0,1.08,.112,.98,.018)
    shaft(carrier,m.graphite,0,.258,0,.32,.29)
    shaft(carrier,m.alloy,0,.414,0,.39,.052)
    for(let j=0;j<12;j++)shaft(carrier,m.carbon,.35*Math.cos(j*Math.PI/6),.45,.35*Math.sin(j*Math.PI/6),.021,.025,'y',true)
  }
  const deck=1.04
  for(const z of side){
    box(frame,m.iron,0,3.16,z*1.2,6.78,.24,.21,.012)
    box(frame,m.alloy,0,3.3,z*1.2,6.76,.044,.1)
    box(frame,m.caution,0,.006,z*2,7.5,.01,.064)
    for(const x of side){
      box(frame,m.iron,x*3,1.53,z*1.2,.22,3.06,.24,.009)
      box(frame,m.graphite,x*3,.062,z*1.2,.43,.12,.48)
      box(frame,paint,x*3,.51,z*1.2,.23,.46,.25)
      box(frame,m.iron,x*1.47,.78,z*.86,2.67,.28,.128)
      for(const i of [-1,0,1])box(frame,m.iron,x*1.47+i,.34,z*.86,.12,.67,.13)
      for(const d of side)shaft(frame,m.lathe,x*3+d*.16,.144,z*1.2,.034,.044,'y',true)
    }
    for(let j=0;j<24;j++)shaft(frame,m.lathe,(.14+j*.114)*z,.98,0,.054,1.72,'z')
    box(bridge,paint,0,3.43,z*1.2,.92,.21,.4,.014)
    for(const x of side)shaft(bridge,m.carbon,x*.32,3.4,z*1.2,.117,.43,'z')
    box(bridge,paint,z*.32,3.55,0,.17,.21,2.67,.012)
    shaft(lift,m.lathe,z*.22,1.15,0,.063,2.28)
    shaft(bridge,m.iron,z*.22,3.09,0,.094,1.04)
    box(jaws,paint,z*.36,.14,0,.142,.108,1.02,.01)
    for(const x of side){
      shaft(jaws,m.alloy,z*.36,.073,x*.29,.043,.125)
      shaft(jaws,m.carbon,z*.36,.017,x*.29,.084,.04)
    }
  }
  box(bridge,m.base,0,3.72,0,.94,.23,.64,.025)
  box(lift,m.graphite,0,.24,0,1.28,.13,.29,.008)
  if(task.code==='MILL'||task.code==='FIT'){
    box(receiver,m.iron,1.49,1.56,-1.48,2.55,3.1,.45)
    for(const s of side)box(receiver,m.base,1.5+s*1.25,1.45,-.68,.15,2.9,1.25)
  }
  const door=group(receiver,1.49,1.77,-1.21)
  box(door,m.graphite,0,0,0,2.12,1.13,.081)
  box(door,m.screen,.03,.05,.05,1.8,.71,.03)
  door.visible=task.code==='MILL'
  box(receiver,m.base,-2.65,.94,1.61,.62,1.88,.4,.025)
  box(receiver,m.screen,-2.65,1.46,1.82,.48,.39,.04)
  decal(receiver,task.id,-2.65,1.46,1.848,.43,.09,'#76ffdb','front','#182831')
  const spray=group(receiver,1.47,1.97,0)
  spray.visible=task.code==='PAINT'
  if(spray.visible){
    for(const s of side){
      box(receiver,m.iron,1.47,1.13,s*.98,.12,2.26,.12)
      shaft(spray,m.alloy,0,0,s*.58,.066,.41)
      shaft(spray,m.graphite,0,-.24,s*.58,.039,.09)
    }
    box(spray,paint,0,.07,0,.19,.15,1.82)
  }
  const beacon=shaft(receiver,light,-2.65,2.02,1.6,.077,.23)
  const rail=box(receiver,light,0,deck+.67,.03,2.96,.009,.009)
  rail.visible=false
  batch(frame);batch(bridge);batch(lift);batch(jaws)
  return (p,t,selected,paths,compare,device)=>{
    const a=atTime(p,t),x=1.47*(a.slide*2-1)
    bridge.position.x=x
    lift.position.y=deck+height+.66*a.lift+.36*(1-a.grip)*(1-a.lift)
    carrier.position.set(t<p.ready+18?x:1.47+ratio(t,p.release,p.total)*.52,deck+(t<p.ready+18?a.lift*.66:0),0)
    door.position.y=1.77+ratio(t,0,p.ready)*Number(p.cfg.interlock)*1.15
    if(spray.visible)spray.position.x=1.47+Math.sin(ratio(t,p.ready+18,p.release)*Math.PI*6)*.83
    beacon.material=a.stalled?red:light
    rail.visible=device===0||compare
  }
}
