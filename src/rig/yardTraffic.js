import * as T from 'three'
import {group} from '../workshop'
import {structures} from './siteKit'
import {length,offset,ring,rounded,towards} from './sitePlan'

// Follow the two lanes of the actual rounded service road, at constant
// distance per second. The wheelbase determines yaw through the corners.
export function yardLane(outbound){
  const line=offset(rounded(ring,16,true),outbound?-2.72:2.72)
  if(outbound)line.reverse()
  const meters=[0]
  for(let i=1;i<line.length;i++)meters.push(meters[i-1]+length(line[i-1],line[i]))
  const total=meters.at(-1)
  function point(u){
    const d=(u%total+total)%total
    let i=1
    while(i<meters.length-1&&meters[i]<d)i++
    return towards(line[i-1],line[i],d-meters[i-1])
  }
  return {total,at(distance){
    const [x,z]=point(distance),[u,v]=point(distance+2.8),[a,b]=point(distance-2.8)
    return {x,z,yaw:Math.atan2(u-a,v-b)}
  }}
}

// Illustrative circulation only. The simulated shift fleet belongs to liveFleet.
function carrier(parent,load){
  const {box,pipe,pane,glow,finish}=structures(parent,load?'Steel carrier':'Parts shuttle')
  const trim=0x353c40,bright=0xc9cfce,body=load?0xc38334:0xb3babc
  box(trim,0,.93,0,2.5,.58,11.4)
  box(0x6e7780,0,1.28,-1.33,2.68,.28,8.8)
  box(body,0,2.04,4.33,2.59,2.01,2.59)
  pane(0x263744,0,2.7,4.41,2.61,.98,2.55)
  box(bright,0,3.32,4.28,2.73,.26,2.76)
  box(trim,0,1.72,5.67,1.77,.55,.13)
  glow(0xffb446,0,3.59,4.11,1.56,.17,.33)
  if(load){
    for(let n=0;n<5;n++)box(n%2?0x828a92:0xa5aeb5,0,1.5+n*.18,-1.4,2.35,.16,8.01)
    for(const z of [-4.4,-1.4,1.6])box(0xeea747,0,1.95,z,2.4,1.09,.13)
  }else{
    box(0xa6adaf,0,2.64,-1.36,2.63,2.59,8.5)
    box(bright,0,3.99,-1.36,2.73,.16,8.6)
    box(0x9aa2a8,0,3.58,3.62,2.54,.38,1.35)
    box(0x8e969c,0,3.84,3.18,2.46,.22,.68)
  }
  box(trim,0,.72,-5.68,2.38,.22,.22)
  for(const s of [-1,1]){
    pipe(0x6e757c,s*1.08,.76,2.2,.28,1.4,'z')
    for(const z of [-4.42,-3.01,4.31]){
      pipe(0x15191c,1.17*s,.51,z,.53,.38,'x')
      pipe(0x7a8387,1.19*s,.51,z,.31,.41,'x')
    }
    box(trim,1.44*s,2.55,5.17,.28,.45,.21)
    glow(0xfff6db,1.07*s,1.51,5.69,.49,.29,.15)
    glow(0xfa552b,1.07*s,1.29,-5.75,.4,.22,.15)
    for(let n=0;n<6;n++)box(0xe7c38e,s*1.36,1.35,-4.8+n*1.55,.08,.14,.48)
  }
  const object=finish()
  // The site shadow map is cached. Give mobile assets their own contact patch.
  object.traverse(o=>{if(o.isMesh)o.castShadow=false})
  const patch=new T.Mesh(new T.PlaneGeometry(3.24,12.2),new T.MeshBasicMaterial({
    color:0x070c10,transparent:true,opacity:.58,depthWrite:false
  }))
  patch.rotation.x=-Math.PI/2;patch.position.set(.1,.103,-.18);object.add(patch)
  return object
}

export function yardTraffic(scene){
  const fleet=group(scene)
  fleet.name='Yard logistics'
  const lanes=[yardLane(false),yardLane(true)]
  const trucks=[.80,.54,.29,.065].map((f,i)=>{
    const lane=lanes[i%2]
    return {lane,truck:carrier(fleet,i===0||i===3),start:f*lane.total,speed:i%2?5.6:4.9}
  })
  return (show,time)=>{
    fleet.visible=show
    if(!show)return
    for(const {lane,truck,start,speed} of trucks){
      const {x,z,yaw}=lane.at(start+speed*time)
      truck.position.set(x,-.145,z)
      truck.rotation.y=yaw
    }
  }
}
