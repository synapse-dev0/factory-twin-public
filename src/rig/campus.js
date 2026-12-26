import {engineeringOffice} from './engineeringOffice'
import {yardTraffic} from './yardTraffic'
import {grounds} from './grounds'
import {buildings} from './buildings'
import {office} from './sitePlan'
import * as T from 'three'
import {P,group,batch,box,shaft,decal,lamp,side} from '../workshop'
import {history} from './horizon'

export const officePoint=[office[0],12,office[1]]
export const waypoints={draw:officePoint,plan:officePoint,sheet:officePoint,supply:[-148,6,-104],road:[-121,1,-104],receive:[-91,9,-79],pick:[-61,9,-80],store:[-45,7,-80]}
export function campus(parent,m){
  const streets=grounds(parent,m),envelope=buildings(parent),traffic=yardTraffic(parent)
  const frame=group(parent),hq=group(parent,office[0],0,office[1])
  hq.name='Manufacturing office'
  const window=P(0x273036,.53,.17,{emissive:0x171d23}),facade=P(0x9a9da0,.48,.38)
  const petrol=P(0x303b42,.55,.34)
  const mint=lamp(0x62dbd2,1.4),cream=lamp(0xffdeae,1.07)
  const silver=P(0xb8c8d1,.39,.39),slate=P(0x435769,.34,.61)
  // Glass front of the planning office slides out of the camera's section.
  const skin=group(hq),fit=group(hq)
  for(let k of [0,1]) {
    const x=k?9:-11,w=k?25:15,y=k?9:13
    box(hq,slate,x,y/2,-6,w,y,1)
    box(hq,petrol,x,2,0,w,4,12)
    for(let e of side)box(k?skin:hq,window,x+e*w/2,y*.5,0,.15,y,12)
    for(let j=0;j<=y;j+=4){
      box(j===8&&k?skin:hq,silver,x,j+.14,0,w+.6,.36,13.2)
      if(j<4||!k)box(hq,window,x,j+2,5.96,w,3.61,.25)
    }
  }
  for(let i=-18;i<22;i+=2){
    const w=i< -3?12:8
    box(skin,slate,i,w*.51,6.56,.13,w, .28)
    if(i< -3)box(skin,cream,i+.8,10,6.17,1.33,1.34,.1)
    if(i>=-3)box(skin,window,i+.8,6,6.09,1.9,3.63,.1)
  }
  box(skin,facade,9,8.6,0,26,.98,13.9)
  box(skin,mint,9,8.31,6.979,26,.137,.08)
  for(let i=0;i<4;i++)box(hq,slate,-11,.12+i*.17,7.5-i*.32,12,.22,3.2-i*.58)
  box(hq,slate,-11,4.22,7.4,15,.32,3.77)
  box(hq,silver,-11,4.38,7.42,15.2,.16,3.92)
  box(hq,cream,-11,4.02,7.6,12.6,.08,.55)
  for(const s of side)box(hq,slate,-11+s*6.6,2.1,8.95,.32,4.2,.32)
  for(const bx of [-17.4,-14.8,-7.2,-4.6]){
    shaft(hq,slate,bx,.46,9.5,.11,.92)
    shaft(hq,cream,bx,.94,9.5,.11,.1)
  }
  decal(hq,'PLANT CONTROL',-11,6.06,6.19,9,1.83,'#fafcff')
  for(let i=-17;i<=21;i+=2) {
    box(hq,slate,i,2.04,6.36,.085,3.74,.21)
    if(i%6!==-1)box(hq,i%4===1?cream:slate,i+.67,2.91,6.134,1.29,.31,.06)
  }
  for(const k of [-1,1]) {
    const x=k<0?-18.64:21.66,h=k<0?12:8
    for(let z=-6;z<=6;z+=1.74)box(hq,slate,x,h/2,z,.2,h,.13)
  }
  for(let i=0;i<3;i++){
    box(hq,slate,-15+3.7*i,12.8,-2,3.22,1.18,3.3)
    shaft(hq,silver,-15+3.7*i,13.42,-2,1.29,.24)
    shaft(hq,petrol,-15+3.7*i,13.56,-2,1.11,.1)
  }
  // Low mechanical screen wall and perimeter coping stay strictly below Office locator (y=13.32).
  for(const s of side){
    box(hq,petrol,-11.3,12.68,-2+s*2.35,11.6,.96,.18)
    box(hq,silver,-11.3,13.02,-2+s*2.35,11.8,.12,.26)
  }
  for(const s of side){
    box(hq,petrol,-11.3+s*5.71,12.68,-2,.18,.96,4.7)
    box(hq,silver,-11.3+s*5.71,13.02,-2,.26,.12,4.9)
  }
  for(let i=0;i<6;i++){
    box(skin,slate,-1+4*i,9.21,-3,3.9,.32,2.74)
    box(skin,facade,-1+4*i,9.42,-3,3.7,.21,2.48)
  }
  for(let i=0;i<3;i++){
    const x=-18.67
    for(let j=0;j<6;j++)if((j+i)%3!==1)box(skin,cream,x,2.68+i*4,-5+j*1.81,.12,.54,1.48)
  }
  for(let j=-1;j<11;j++)if(j%3!==1)box(skin,cream,j*2+.7,6.84,6.23,1.48,.36,.1)
  // Keep the glazed west stair and sun shades when the top is cut away.
  for(let i=0;i<3;i++){
    for(let j=0;j<6;j++)if((i+j)%4!==2){
      box(hq,cream,-18.82,2.37+i*4,-4.8+j*1.83,.1,1.37,1.43)
      box(hq,slate,-18.9,2.26+i*4,-4.8+j*1.83,.15,.093,1.48)
    }
    box(hq,silver,-18.9,3.89+i*4,0,.97,.21,12.61)
  }
  for(let x=-17.9;x<-4.1;x+=1.85)box(hq,silver,x,8,6.33,.16,7.87,.57)
  const workplace=engineeringOffice(fit,m)
  // The locator hugs both roof elevations as the viewpoint moves.
  const beacon=group(hq)
  beacon.name='Office locator'
  const signal=lamp(0x66efcc,1.63)
  for(const [x,y,w] of [[-11,13.32,15.4],[9,8.43,25.08]]){
    for(const k of side){
      box(beacon,signal,x+k*w/2,y,0,.29,.18,13.49)
      box(beacon,signal,x,y,k*6.68,w,.21,.23)
    }
  }
  for(const k of side){
    box(beacon,signal,1.6,.12,k*7.09,41.8,.128,.29)
    box(beacon,signal,1.6+k*20.78,.12,0,.29,.128,14.34)
  }
  batch(beacon)
  // In-process inventory, one pile position per waiting middle mast.
  const queued=Array.from({length:24},(_,i)=>{
    const gr=group(frame,-30+(i%6)*6.23,.14+Math.floor(i/6)*.55,-52.61)
    box(gr,m.iron,0,.247,0,5.72,.47,1.43)
    for(let k of side)box(gr,m.caution,k*1.71,.502,0,.107,.04,1.46)
    return gr
  })
  const marker=group(parent)
  const rings=[2.2,3.2].map((r,i)=>{
    const q=new T.Mesh(new T.RingGeometry(r,r+.095,72),new T.MeshBasicMaterial({color:i?0x60cdec:0x92ffe0,transparent:true,opacity:.7,depthWrite:false,side:T.DoubleSide}))
    q.rotation.x=-Math.PI/2;marker.add(q);return q
  })
  for(const g of [frame,skin,fit,hq])batch(g)
  const outbound=Array.from({length:16},(_,i)=>{
    const o=group(parent,38+i%8*5.7,-.117,75+Math.floor(i/8)*12)
    o.name='Staged unit '+(i+1)
    for(const sign of side){
      box(o,m.rubber,sign*1.41,.59,0,.92,1.15,5.74,.16)
      box(o,m.graphite,sign*1.43,1.14,0,.98,.14,5.54)
      for(let n=0;n<6;n++)shaft(o,m.iron,sign*1.88,.58,-2.23+n*.88,.37,.1,'x')
    }
    box(o,m.iron,0,1.365,0,3.5,.58,5.64)
    box(o,m.paint,.52,2.36,-1.41,2.46,1.67,3.8,.095)
    box(o,m.graphite,-1.2,2.9,.8,1.47,2.6,2.64,.1)
    box(o,m.alloy,-1.2,4.22,.8,1.58,.16,2.7)
    box(o,m.base,.5,3.24,-1.5,1.86,.135,1.19)
    batch(o)
    return o
  })
  const update=(s,d,point,t,amount,work,officeTime,roofCap=1)=>{
    streets(s,d,t);envelope(s,d,amount,t,roofCap)
    traffic(s.page===0&&!s.top&&s.chapter==null,t)
    const office=s.office||s.page===2&&s.tab===0||s.route&&point===officePoint
    // The eaves open as the camera crosses into the office.
    const cutOffice=s.page===0&&!s.top||office&&d<104
    skin.visible=!cutOffice
    fit.visible=!!cutOffice
    workplace(s,d,fit.visible,officeTime)
    beacon.visible=s.page===0&&!s.top&&s.chapter==null
    if(beacon.visible)signal.color.set(0x73ffdb).multiplyScalar(s.over===6?3.3:1.29+.38*Math.sin(2.38*t))
    outbound.forEach((o,i)=>o.visible=!s.dispatchView&&i<(work?.ready??0))
    const q=work?.held??(s.day>0?s.week?.days[s.day-1]?.waiting:history.at((s.day||0)-1).weld)
    queued.forEach((o,i)=>o.visible=i<(q||0))
    marker.visible=!!s.route
    marker.position.set(...point)
    rings[1].scale.setScalar(.99+.12*Math.sin(4*t))
  }
  update.workplace=workplace
  return update
}
