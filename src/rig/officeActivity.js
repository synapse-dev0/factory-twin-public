import * as T from 'three'
import {workwear} from './plantWorkwear.js'
import {planSteps} from './officeGait.js'
import {stations} from './engineeringPlan.js'

const pi=Math.PI
const smooth=T.MathUtils.smoothstep
const shirts=[0x8db9cc,0xe1dbcf,0x304e65,0x8caca4,0xe3ebed,0xc6916b,0x6a819d,0x2e4357,0xa19a96,0x548383,0xd9e7f3]
const trousers=[0x33424e,0x36393f,0x50565b,0x364a59,0x655c52]
const vec=([x,z])=>new T.Vector2(x,z)

// Each route ends at a workstation, the lift bank, the project room or a
// technical table. Replace the sharp corners by tangent arcs inside the aisle.
export const aisles=[
  {id:'Drawings to design',speed:1.19,offset:3.1,wait:2.9,
   points:[[-13.17,2.17],[-13.17,1.41],[-20.81,1.41],[-20.81,.18]]},
  {id:'Studio to meeting room',speed:1.28,offset:5.7,wait:3.6,
   points:[[-12.03,-.21],[-10.84,.91],[-7.64,.91],[-7.64,-6.62],[-4.58,-6.62],[-4.58,-8.45]]},
  // Both east aisles pass in front of the tooling display as the camera
  // approaches or orbits it. Clear the entire route to avoid popping at its edge.
  {id:'Lift to virtual engineering',clearAt:1,speed:1.14,offset:13.7,wait:2.4,
   points:[[3.94,-8.97],[4.45,-7.28],[4.45,1.5],[7.3,1.5],[7.3,3.18]]},
  {id:'Tooling to CAD',clearAt:1,speed:1.32,offset:6.8,wait:3.2,
   points:[[10.12,-1.67],[10.12,1.44],[20.55,1.44],[20.55,-.72]]}
]
export function makeWalkway({points,speed,wait,offset,meetingYaw},footwork=false){
  const path=new T.CurvePath(),pts=points.map(vec)
  let end=pts[0]
  for(let i=1;i<pts.length-1;i++){
    const here=pts[i],a=pts[i-1],b=pts[i+1]
    const radius=Math.min(.86,.46*here.distanceTo(a),.46*here.distanceTo(b))
    const before=here.clone().lerp(a,radius/here.distanceTo(a))
    const after=here.clone().lerp(b,radius/here.distanceTo(b))
    path.add(new T.LineCurve(end,before))
    path.add(new T.QuadraticBezierCurve(before,here,after))
    end=after
  }
  path.add(new T.LineCurve(end,pts[pts.length-1]))
  const length=path.getLength(),ramp=.64,travel=length/speed+ramp,cycle=travel+wait
  const point=new T.Vector2(),start=new T.Vector2(),finish=new T.Vector2()
  const steps=footwork?planSteps(path,length,speed,meetingYaw!=null):null
  const sample={x:0,z:0,yaw:0,distance:0,amount:0}
  // When summoned, follow the same aisle to the table. Offset the clock
  // while waiting so the return trip never jumps across desks.
  let paused=0,stopAt=null,turnFrom=0,calledAt=0,priorFeet
  return (time,convene=false)=>{
    let t=(time+offset-paused)%(2*cycle)
    if(meetingYaw!=null&&convene){
      if(stopAt===null){
        turnFrom=sample.yaw
        calledAt=time
        priorFeet=sample.feet?.map(foot=>({...foot}))
        const approach=t>=cycle?Math.max(0,travel-(t-cycle)):Math.min(travel,t)
        paused+=t-approach
        t=approach
        stopAt=time+travel-approach
      }
      if(time>=stopAt){
        paused=time+offset-travel
        t=travel
      }
    }else if(stopAt!==null){
      // Resume halfway through the turn, facing the table, instead of
      // snapping back to the inbound heading when the meeting closes.
      if(time>=stopAt){
        t=travel+wait*(.44+.26*Math.min(1,(time-stopAt)/.72))
        paused=time+offset-t
      }
      stopAt=null
    }
    const returning=t>=cycle
    const clock=t%cycle,u=Math.min(clock,travel)
    const d=u<ramp?.5*speed*u*u/ramp:u>travel-ramp?length-.5*speed*(travel-u)**2/ramp:speed*(u-ramp*.5)
    const f=T.MathUtils.clamp((returning?length-d:d)/length,0,1)
    path.getPoint(f,point)
    path.getPoint(Math.max(0,f-.014),start)
    path.getPoint(Math.min(1,f+.014),finish)
    sample.x=point.x;sample.z=point.y
    const heading=Math.atan2(start.x-finish.x,start.y-finish.y)
    let pivot=smooth(clock-travel,wait*.44,wait*.96)
    if(meetingYaw!=null&&!returning){
      // The two routes meet opposite ends of the table. Each delegate
      // stops at the first quarter turn and completes it on departure.
      if(stopAt!==null)pivot=smooth(Math.min(.5,(time-stopAt)/1.44),0,1)
      const angle=meetingYaw-heading
      pivot*=Math.sign(Math.sin(angle))
    }
    sample.yaw=heading+(returning?pi:0)+pi*pivot
    sample.distance=d
    sample.amount=smooth(Math.min(d,length-d),0,.65)
    if(steps)steps(sample,returning,pivot)
    if(meetingYaw!=null){
      sample.attention=stopAt===null?0:smooth(time-stopAt,0,.85)
      if(stopAt!==null&&time-calledAt<.48){
        const mix=smooth(time-calledAt,0,.48)
        const angle=sample.yaw-turnFrom
        sample.yaw=turnFrom+Math.atan2(Math.sin(angle),Math.cos(angle))*mix
        if(priorFeet)for(let i=0;i<2;i++){
          const foot=sample.feet[i],prev=priorFeet[i]
          for(const k of ['x','z','yaw','pitch','lift'])foot[k]=T.MathUtils.lerp(prev[k],foot[k],mix)
        }
      }
    }
    return sample
  }
}

// Share the same wardrobe, proportions and gesture timing between both sites.
function team(){
  const people=[]
  let seed=18927
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const add=employee=>{
    const id=people.length
    let look=(id*5+Math.floor(id/5)*3+Math.floor(rand()*3))%6
    if(people.at(-1)?.look===look)look=(look+1)%6
    let outfit=(id*3+Math.floor(rand()*7))%shirts.length
    if(people.at(-1)?.shirt===shirts[outfit])outfit=(outfit+3)%shirts.length
    people.push({id,look,shirt:shirts[outfit],jacket:outfit===2||outfit===7,
      pants:trousers[Math.floor(rand()*trousers.length)],height:.947+rand()*.091,
      build:.93+rand()*.115,phase:rand()*19,rate:.88+rand()*.24,...employee})
  }
  return {people,add}
}

// Seats are supplied by the furniture builder. Do not maintain a separate
// grid of employees that can drift away from the chairs when the layout moves.
export function officeRoster(seats,meeting){
  const {people,add}=team()
  // Occasional adjacent seats are deliberately free. Seated pairs can
  // glance towards their colleague without turning away from both screens.
  const empty=new Set([1,6,10,14,16,21,24,26,29,33,36,39,44])
  seats.forEach((seat,i)=>{
    if(empty.has(i))return
    add({...seat,role:'desk',neighbour:!empty.has(i^1),mouse:i%4!==0})
  })
  // Stand in the gap beside the occupied chair. A shared phase lets the
  // designer look up just after the colleague gestures at the same monitor.
  for(const [i,side,phase] of [[11,1,.64],[45,-1,4.13]]){
    const seat=seats[i],employee=people.find(a=>a.role==='desk'&&a.x===seat.x&&a.z===seat.z)
    if(!employee)continue
    employee.partner=side;employee.topic=phase
    const x=seat.x+.76*side*Math.cos(seat.yaw)+.086*Math.sin(seat.yaw)
    const z=seat.z-.76*side*Math.sin(seat.yaw)+.086*Math.cos(seat.yaw)
    add({x,z,role:'mentor',side,yaw:seat.yaw+side*.76,topic:phase})
  }
  meeting.forEach((seat,i)=>{
    if(i!==0&&i!==6)add({...seat,role:'meeting',lead:i===2,turn:i%2===0?1:-1})
  })
  add({x:-10.79,z:-10.67,yaw:-pi/2,role:'presenter'})
  // A pair looks at the same object, then turns toward one another to talk.
  // Stay beyond the rim and out of the direct sightline to each model.
  function discussion(area,one,two){
    const [tx,tz]=stations[area]
    const phase=area*2.4+.67
    for(const [i,[x,z]] of [one,two].entries()){
      const [px,pz]=i?one:two
      const focus=Math.atan2(x-tx,z-tz),peer=Math.atan2(x-px,z-pz)
      const angle=Math.atan2(Math.sin(peer-focus),Math.cos(peer-focus))
      add({x,z,yaw:focus+.36*angle,angle,area,clearAt:area,phase,
        role:i?'listener':'explainer',side:angle<0?1:-1,tablet:i===1&&area!==4})
    }
  }
  discussion(0,[-15.88,-5.88],[-15.88,-4.83])
  discussion(1,[8.82,-3.12],[9.51,-2.46])
  discussion(2,[-16.98,6.08],[-17.06,7.01])
  discussion(3,[19.64,6.24],[19.63,7.19])
  discussion(4,[-3.59,-.56],[-3.44,.58])
  // Additional review participants sit on the crescent banquette.
  for(const angle of [1.24,1.57,1.87]){
    const [cx,cz]=stations[4]
    add({x:cx+3.94*Math.sin(angle),z:cz-3.94*Math.cos(angle),yaw:pi-angle,
      role:'forum',turn:1})
  }
  add({x:4.47,z:5.22,yaw:-.32,role:'coffee',side:1})
  add({x:5.66,z:5.28,yaw:.85,role:'coffee',side:-1})
  add({x:-12.21,z:4.61,yaw:.04,role:'archive',tablet:true})
  aisles.forEach((route,i)=>add({role:'walk',route:makeWalkway(route,true),path:route.id,clearAt:route.clearAt,tablet:i===1||i===3}))
  return people
}

// Dimensions in the manufacturing office's local floor coordinates (m).
// The desk top and chair here are higher than their engineering counterparts.
export const dispatchDesk={
  floor:.028,seatZ:.864,hip:.617,keysZ:.24,keyTop:.866,padX:.39,padZ:.233,padTop:.8245
}

// The factory has a different floor plan. Both routes stay on their side of
// the centre table, crossing the open ends of the low acoustic partitions.
export const dispatchAisles=[
  {id:'Kit desk to shift briefing',speed:1.06,offset:2.3,wait:3.6,meetingYaw:-1.57,
    points:[[-1.49,.59],[-1.49,.28],[5.36,.28],[5.36,1.45]]},
  {id:'Dispatch desk to board',speed:1.13,offset:7.7,wait:3.3,meetingYaw:1.57,
    points:[[19.49,.36],[18.91,.36],[12.53,.36],[12.53,1.32]]}
]
export function dispatchRoster(seats,meeting){
  const {people,add}=team()
  for(const [i,seat] of seats.entries()){
    if([2,3,7,11].includes(i))continue
    const side=i===1?1:i===4?-1:0,topic=i===1?.7:4.5
    add({...seat,role:'desk',mouse:i%3!==1,neighbour:true,console:dispatchDesk,seatHip:dispatchDesk.hip,
      ...(side?{partner:side,topic}:{})})
    if(side)add({role:'mentor',x:seat.x+.76*side,z:seat.z+.16,yaw:side*.72,topic,side})
  }
  for(const [i,seat] of meeting.entries()){
    if([0,4,7].includes(i))continue
    add({...seat,role:'meeting',lead:i===3,turn:i%2?1:-1,seatHip:dispatchDesk.hip,
      tableYaw:Math.atan2((seat.x-9)*Math.cos(seat.yaw),1.237)})
  }
  add({role:'presenter',x:5.85,z:-3.38,yaw:-1.92})
  add({role:'explainer',x:10.86,z:-1.68,yaw:-.37,angle:-1.17,phase:.84,side:1})
  add({role:'listener',x:11.96,z:-2.13,yaw:.96,angle:.92,phase:.84,side:-1,tablet:true})
  for(const [i,route] of dispatchAisles.entries())add({role:'walk',route:makeWalkway(route,true),path:route.id,tablet:i===0})
  for(const p of people){
    const manager=p.lead||p.role==='presenter'
    p.uniform=manager?'manager':p.role==='desk'||p.role==='listener'?'planning':'floor'
    const kit=workwear[p.uniform]
    p.shirt=kit.body
    p.pants=kit.pants
  }
  return people
}
