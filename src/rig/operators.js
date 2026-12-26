import {group,vec,box,shaft,side,ease} from '../workshop'
import {finishes,torso,opticalPod,footPlate,limb,gripper} from './humanoid'

// Station-local -Z forward. Each wrist follows the actual panel or tool.
export function technician(parent,m,role){
  if(m.makeTechnician)return m.makeTechnician(parent,role)
  const build=buildTechnician(parent,role)
  let step
  do{step=build.next()}while(!step.done)
  return step.value
}

// The office can yield between links and reuse one set of packed parts.
export function* buildTechnician(parent,role){
  const actor=group(parent),body=group(actor),head=group(actor),c=finishes()
  head.name='Optical pod'
  torso(body,c);yield
  opticalPod(head,c);yield
  const sides=[]
  for(const s of side){
    const foot=group(actor),hand=gripper(actor,c,s)
    hand.scale.setScalar(.84)
    hand.name=s===1?'Right gripper':'Left gripper'
    foot.name=s===1?'Right foot':'Left foot'
    footPlate(foot,c);yield
    const leg=limb(actor,c,s,true);yield
    const arm=limb(actor,c,s,false);yield
    sides.push({foot,hand,leg,arm})
  }
  return bindTechnician(actor,role,body,head,sides)
}

function bindTechnician(actor,role,body,head,sides){
  actor.name='Station technician'
  actor.userData={kind:'humanoid',role}
  function duplicate(parent,job){
    const twin=group(parent),core=body.clone(),pod=head.clone()
    twin.add(core,pod)
    const joints=sides.map(part=>{
      const foot=part.foot.clone(),hand=part.hand.clone()
      twin.add(foot,hand)
      return {foot,hand,leg:part.leg.duplicate(twin),arm:part.arm.duplicate(twin)}
    })
    return bindTechnician(twin,job,core,pod,joints)
  }
  const sensor=vec()
  function pose(hips,lean,target,left,right,twist=0){
    body.position.copy(hips);body.rotation.set(-lean,twist,0,'YXZ')
    const local=(x,y,z)=>vec(x,y,z).applyQuaternion(body.quaternion).add(hips)
    sensor.copy(local(0,.65,-.047));head.position.copy(sensor)
    const dir=sensor.clone().sub(target)
    head.rotation.set(-Math.atan2(dir.y,Math.hypot(dir.x,dir.z))*.72,Math.atan2(dir.x,dir.z),0,'YXZ')
    sides.forEach(({foot,hand,leg,arm},i)=>{
      const s=side[i]
      foot.position.set(s*.179,0,hips.z+s*.083)
      foot.rotation.y=-s*.246
      leg(local(s*.103,-.014,0),foot.position.clone().add(vec(0,.124,0)))
      hand.position.copy(i?right:left)
      hand.rotation.set(-.18,s*.17,s*.133)
      arm(local(s*.207,.439,-.02),vec(0,0,.055).applyQuaternion(hand.quaternion).add(hand.position))
    })
  }
  return {actor,pose,sensor,duplicate}
}

export function controlsOperator(base,m,role){
  const tech=technician(base,m,role)
  base.getObjectByName('Console nameplate').position.set(-.212,.308,.097)
  const face=group(base,0,1.316,0)
  face.rotation.x=-.24
  const button=shaft(face,m.green,-.32,-.247,.145,.019,.014,'z')
  const pointer=box(face,m.led,0,0,.126,.008,.313,.004)
  const bar=box(face,m.green,-.29,-.108,.124,1,.009,.005)
  const line=shaft(base,m.cable,.216,.78,.157,.014,.97)
  line.rotation.z=.014
  function inPanel(x,y,z){
    return vec(x,y,z).applyAxisAngle(vec(1,0,0),-.24).add(face.position)
  }
  const left=inPanel(-.32,-.247,.205)
  const reach=group(face,.153,-.246,.125)
  shaft(reach,m.iron,0,0,0,.042,.027,'z')
  shaft(reach,m.rubber,0,0,.036,.033,.05,'z')
  const mark=box(reach,m.alloy,0,.022,.062,.006,.014,.003)
  mark.name='Feed dial'
  const aim=base.position.clone().add(vec(0,1.28,0))
  return {aim,update(u){
    const start=ease(u,0,.046)-ease(u,.052,.112)
    const end=ease(u,.838,.908)-ease(u,.955,1)
    const review=ease(u,.045,.19)-ease(u,.778,.898)
    const touch=ease(u,.066,.125)-ease(u,.19,.29)+end
    const sweep=.16*Math.sin(u*12)
    const right=inPanel(.153+touch*(sweep-.153),-.246+touch*.31,.222)
    const hand=left.clone().add(vec(.045*(1-start),.031*(1-start),.084*(1-start)))
    const turn=Math.sin(u*9)*review
    tech.pose(vec(.007,.979+.004*Math.sin(u*25),.731),.163+.078*touch,
      vec(-.11+.22*turn,1.34+.19*review,.075),hand,right,turn*.12)
    pointer.position.set(-.298+.58*u,.07,.125)
    bar.scale.x=.59*u+.002;bar.position.x=-.3+.295*u
    reach.rotation.z=turn
    button.position.z=.15-.012*start
  }}
}
