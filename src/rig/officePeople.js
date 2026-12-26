import * as T from 'three'
import {createWardrobe,complexion} from './staffModels.js'
import {officeRoster} from './officeActivity.js'

const {sin,cos,PI}=Math
const v=()=>new T.Vector3()
const matrix=()=>new T.Matrix4()
const smooth=T.MathUtils.smoothstep
const up=new T.Vector3(0,1,0)
const root=matrix(),spine=matrix(),pose=matrix(),local=matrix(),world=matrix()
const rotation=new T.Quaternion(),angles=new T.Euler(),size=v(),origin=v()
const axis=v(),perpendicular=v(),joint=v(),proximal=v(),distal=v(),hint=v()
const identity=new T.Quaternion()
const scale=(x=1,y=x,z=x)=>size.set(x,y,z)
function orient(pitch=0,yaw=0,roll=0){
  return rotation.setFromEuler(angles.set(pitch,yaw,roll,'YXZ'))
}
function put(slot,frame,point,quaternion=identity,dimensions=scale()){
  local.compose(point,quaternion,dimensions)
  slot(world.multiplyMatrices(frame,local))
}
function segment(slot,a,b,width){
  axis.subVectors(a,b)
  const length=axis.length()
  rotation.setFromUnitVectors(up,axis.normalize())
  put(slot,root,b,rotation,scale(width,length,width))
}
// Two-bone inverse kinematics keeps hands at the keyboard and the shoes
// on the ground. The bend vector chooses the elbow or kneecap direction.
function limb(bones,a,b,hint,upper,lower,width){
  axis.subVectors(b,a)
  const distance=T.MathUtils.clamp(axis.length(),.001,upper+lower-.0001)
  axis.normalize()
  const reach=(distance*distance+upper*upper-lower*lower)/(2*distance)
  perpendicular.copy(hint).addScaledVector(axis,-axis.dot(hint)).normalize()
  joint.copy(a).addScaledVector(axis,reach)
    .addScaledVector(perpendicular,Math.sqrt(Math.max(0,upper*upper-reach*reach)))
  segment(bones[0],a,joint,width)
  segment(bones[1],joint,b,width)
}
function bind(person,slot,studio){
  const {shirt,pants,look,jacket,uniform}=person
  const flesh=complexion[look]
  const legs=[-1,1].map(side=>({
    side,shoe:slot('shoe'),leg:[slot('thigh',pants),slot('calf',pants)],
    arm:[uniform?slot('arm-'+uniform):slot('upper',shirt),slot('sleeve',shirt)],hand:slot(side<0?'handL':'handR',flesh)
  }))
  return {...person,legs,head:slot('head'+look),shirt:uniform?slot('jacket-'+uniform):slot('torso'+(look%2),shirt),
    collar:uniform?null:slot('collar'+(+jacket)),neck:slot('neck',flesh),waist:slot('waist',pants),
    pointer:studio&&person.mouse?slot('mouse'):null,
    device:person.tablet?slot('tablet'):null,cup:person.role==='coffee'?slot('cup'):null}
}
// Ease in, hold the intent, then relax. Use the shared clock for a pair's
// conversation, independent response times for each person.
const beat=(time,start,hold,end)=>smooth(time,start,hold)*(1-smooth(time,hold,end))
function animate(a,clock,shadow,index,convene,studio,shoeShadows){
  const {role,phase,height:H,build:B}=a
  const seat=role==='desk'||role==='meeting'||role==='forum'
  const desk=role==='desk',meeting=role==='meeting'
  const group=role==='explainer'||role==='listener'
  const walk=a.route?.(clock,convene)
  const t=clock*a.rate+phase
  const slow=sin(t*.97),breath=sin(1.74*t)
  // Conference speakers and pairs pass the conversation back and forth.
  const discussion=sin((clock+phase)*.86)
  let speaker=group?smooth(role==='explainer'?discussion:-discussion,-.1,.65)
    :meeting||role==='presenter'?smooth((a.lead?-1:1)*sin(clock*.94),.05,.7):0
  const glance=smooth(sin(.56*t),.64,.98)
  let pointing=a.topic===undefined?0:smooth(sin(clock*.89+a.topic),-.24,.69)
  const exchange=(clock+(a.topic??phase))%11.7
  const review=clock%14.9
  const answer=studio&&a.partner?beat(exchange,2.3,3.04,5.35):0
  if(studio){
    if(group)speaker=role==='explainer'?
      beat(exchange,.2,1.22,3.88)+.69*beat(exchange,7.23,8.44,10.7):beat(exchange,3.93,4.8,7.23)
    if(meeting||role==='presenter')speaker=role==='presenter'?
      beat(review,.4,1.56,5.93)+beat(review,9.33,10.67,13.8):a.lead?beat(review,5.64,6.65,9.31):0
    if(a.topic!==undefined)pointing=beat(exchange,.43,1.56,3.91)+.72*beat(exchange,6.38,7.28,9.54)
  }
  const typing=studio?smooth(sin(t*.94)+.34*sin(2.47*t),-.65,.12):smooth(cos(.83*t),-.87,-.18)
  const keying=typing*(1-pointing)*(1-answer)
  let x=a.x,z=a.z,yaw=a.yaw
  let lean=.026+.014*breath,turn=.034*slow,nod=-.07+.033*sin(t*2.14),look=.13*sin(t*.63)
  let hip=a.seatHip??(seat?(desk?.548:meeting?.593:.66):.907*H)
  let sway=.016*slow,roll=.013*sin(t*.77),stride=0,amount=0
  const floor=role==='forum'||a.area===4 ? .029 : group&&a.area===0 ? .017 : 0
  hip+=floor
  if(walk?.feet){
    x=walk.x;z=walk.z;yaw=walk.yaw
    amount=walk.amount
    const step=walk.phase
    const support=cos(step)*amount
    // Lowest at double support. Alternate shoulder and pelvic rotation.
    hip-=H*amount*(.029-.018*cos(step*2))
    sway=-.029*support+.009*slow*(1-amount)
    lean+=.046*amount;roll=.024*support
    for(const foot of walk.feet){
      // Limit pelvis height by the reachable ankle sphere of each leg,
      // especially on the outside of a turn and at the first/last step.
      const dx=foot.x/H-sway-.086*foot.side
      const maxHeight=.09+Math.sqrt(Math.max(0,.839**2-dx*dx-(foot.z/H)**2))
      hip=Math.min(hip,foot.lift+maxHeight*H)
    }
    turn+=.104*sin(step)*amount+.21*walk.ahead*amount
    look=.048*slow+.49*walk.ahead*amount
    const listening=walk.attention||0
    nod+=.013*amount*cos(step*2-.54)-(a.tablet?.25:0)*(1-amount)*(1-listening)
    nod-=listening*(.12+.09*beat(review,6.41,6.75,7.29))
    look+=listening*.18*sin(t*.62)
  }else if(walk){
    x=walk.x;z=walk.z;yaw=walk.yaw
    amount=walk.amount
    stride=walk.distance/(1.215*H)
    const step=stride*PI*2
    hip-=H*amount*(.018+.021*cos(2*step))
    sway=.034*amount*sin(step);lean+=.049*amount
    turn+=.093*amount*cos(step);roll=.028*amount*sin(step)
    nod+=.023*amount*cos(step*2);look*=.54
  }else if(desk){
    lean=.106+.091*keying+.026*breath
    const reply=studio?answer:a.partner?smooth(sin(clock*.89+a.topic-.81),.19,.85):0
    const aside=a.partner?-a.partner*1.06*reply:(a.neighbour?.51:.28)*glance*(-a.side)
    nod+=reply*.202
    turn+=aside*.38+(a.mouse?-.065:0)
    look+=aside*.72+.055*sin(t*1.8)
    nod-=.195*smooth(sin(.92*t+.19),.43,.93)
    if(studio){
      // Read across the two monitors, dip to the keyboard and acknowledge
      // the colleague. The shoulders lag behind the initial glance.
      const monitor=.28*Math.tanh(2.3*sin(t*.58)+sin(t*.22))
      look+=monitor*(1-reply);turn+=.082*sin((t-.43)*.58)
      nod-=.13*beat(exchange,3.16,3.41,3.83)*reply
      lean-=reply*.095
    }
    sway+=.015*sin(1.5*t)
  }else if(role==='mentor'){
    lean+=.116+.143*pointing
    turn+=a.side*(.14-.247*pointing)
    look+=a.side*(.41-.392*pointing)
    nod-=.089+.084*(1-pointing)
  }else if(meeting||role==='presenter'||role==='forum'){
    lean+=seat?.074+.08*speaker:.008
    if(studio){
      const seeing=meeting?beat(review,.1+a.rate,2.55+phase*.036,7.4+a.rate):0
      const towards=meeting?Math.cos(yaw)*.77:0
      turn+=towards*.36*seeing+.084*sin(t*.59)
      look+=towards*.72*seeing+.154*sin(t*.52)
      nod-=.126*beat(review,6.2+a.rate,6.6+a.rate,7.08+a.rate)
      if(a.tableYaw!=null){
        // Look from the paired production columns to the colleague speaking
        // across the table. Keep forearms out of the chart in the middle.
        const inward=a.tableYaw*(1-.48*seeing)-towards*seeing
        turn+=.36*inward
        look+=.72*inward
        nod-=.24*(1-seeing)
      }
    }else{
      turn+=(a.turn||1)*.19*sin(clock*.78)+speaker*.082
      look+=.24*sin(clock*.73+phase*.2)
    }
    nod-=.11*(1-speaker)*glance
  }else if(group){
    const involvement=studio?.14+.75*beat(exchange,1.15,3.59,7.62)+.31*beat(exchange,8.12,8.89,10.6):.5+.46*sin(clock*.51+phase)
    if(studio){
      const cue=role==='listener'?2.03:5.19
      nod-=.155*beat(exchange,cue,cue+.24,cue+.56)+.08*beat(exchange,cue+.49,cue+.7,cue+1)
      sway+=a.side*.037*speaker
      turn+=a.angle*.09*speaker
    }
    turn+=a.angle*(involvement-.36)*.49
    look+=a.angle*(involvement-.36)*.52
    lean+=.071*(1-involvement)
    nod-=a.tablet?.24*(1-involvement):.09*(1-involvement)
  }else if(role==='coffee'){
    turn+=a.side*-.32
    look-=a.side*.49
  }else if(role==='archive'){
    lean+=.142*glance
    nod-=.235
  }
  const shift=sway*H
  root.compose(origin.set(x+shift*cos(yaw),hip,z-shift*sin(yaw)),orient(0,yaw),scale(H))
  spine.compose(origin.set(0,0,0),orient(-lean,turn,roll),scale(1))
  pose.multiplyMatrices(root,spine)
  put(a.shirt,pose,origin.set(0,0,0),identity,scale(B,1,1))
  if(a.collar)put(a.collar,pose,origin,identity,scale(B,1,1))
  a.neck(pose)
  put(a.waist,root,origin.set(0,0,0),walk?.feet?orient(0,-.083*sin(walk.phase)*amount,-roll):identity,scale(B,1,1))
  put(a.head,pose,origin.set(0,.725,-.035),orient(nod+lean*.42,look,.028*slow),scale(1,1.045,1))
  if(shadow!==null){
    world.makeRotationX(-PI/2)
    world.scale(scale(.84,.77,1)).setPosition(x,floor+.009,z)
    shadow.setMatrixAt(index,world)
  }
  const tabletY=.283+.011*breath
  if(a.device)put(a.device,root,origin.set(walk?-.126:0,tabletY,-.347),orient(.45,walk?.11:0))
  const sip=role==='coffee'?smooth(sin(t*.883),.49,.987):0
  if(a.cup)put(a.cup,root,origin.set(.145-.12*sip,.281+.362*sip,-.324+.103*sip),orient(.49*sip))
  for(const b of a.legs){
    const s=b.side
    // The stance foot travels opposite the pelvis at floor speed. Only
    // the recovery foot lifts, with alternating heel strike and toe-off.
    const cycle=(stride+(s===1?.5:0))%1
    const swing=T.MathUtils.clamp((cycle-.55)/.45,0,1)
    const lift=Math.pow(Math.max(0,sin(PI*swing)),1.48)*.102*amount
    const progress=(cycle-.275-swing*swing*(3-2*swing))*1.215*amount
    const planted=walk?.feet?.[s>0?1:0]
    const footZ=planted?planted.z/H:seat?-.441+.065*s+(studio?.025*sin(phase):.045*slow)*s:
      progress+.064*s*(1-amount)
    const footX=(planted?planted.x/H:(seat?.115:.108)*s)-sway
    const base=(planted?planted.lift/H:lift)+(floor-hip)/H
    const footPitch=planted?planted.pitch:T.MathUtils.clamp(-sin(swing*2*PI)*.226*amount,-lift/.2,lift/.08)
    put(b.shoe,root,origin.set(footX,base,footZ),orient(footPitch,planted?planted.yaw:-s*.064))
    if(planted){
      // Ground projections follow the ankles even between shadow-map refreshes.
      pose.compose(origin.set(footX,(floor+.012-hip)/H,footZ-.052),orient(-PI/2,planted.yaw),scale(.294,.49,1))
      shoeShadows.setMatrixAt(a.shoeIndex+(s>0?1:0),world.multiplyMatrices(root,pose))
    }
    proximal.set(.086*s,0,0)
    distal.set(footX,base+.09,footZ)
    hint.set(s*.068,0,-1)
    limb(b.leg,proximal,distal,hint,.413,.428,B)
    // Wrist targets use the actual seat and desk heights rather than
    // stretching the body when a person leans or turns to a colleague.
    proximal.set((a.look%2?.17:.19)*B*s,.484,0).applyMatrix4(spine)
    let wx=s*.254,wy=-.047,wz=-.134,handPitch=-1.21,handYaw=-s*.093
    if(desk){
      const mouse=a.mouse&&s===1
      handYaw=s*.075
      if(a.console){
        const {seatZ,keysZ,keyTop,padX,padZ,padTop,floor:carpet}=a.console
        const press=keying*(sin(t*17.43+s)+.32*sin(t*26.5-s))
        const reach=mouse?padX+.034*sin(t*1.73):s*.095+.028*keying*sin(t*2.13+s)
        wx=reach/H-sway
        wy=((mouse?padTop+.057:keyTop+.048)-carpet-hip+.003*press+.009*answer)/H
        wz=((mouse?padZ+.082+.018*cos(t*1.31):keysZ+.112+.019*keying*cos(t*1.68+s))-seatZ)/H
        handPitch=mouse?-.105:-.135+.044*press
        if(mouse)put(a.pointer,root,origin.set(wx,(padTop-carpet-hip)/H,wz-.082/H),orient(0,handYaw),scale(1/H))
      }else if(studio){
        const press=keying*(sin(t*18.62+s)+.36*sin(t*27.4-s))
        const reach=mouse?.313+.032*sin(t*1.7):.096*s+.026*sin(2.11*t+s)*keying
        wx=reach/H-sway
        wy=((mouse?.797:.808)+.003*press+.013*answer-hip)/H
        wz=((mouse?-.581:-.564)+.018*cos(t*1.68+s)*keying+.062*answer)/H
        handPitch=mouse?-.105:-.123+.047*press
        if(mouse)put(a.pointer,root,origin.set(wx,(.741-hip)/H,wz-.082),orient(0,handYaw),scale(1/H))
      }else{
        const tap=sin(t*(s>0?12.65:10.1))*keying
        wx=((mouse?.378:.108*s)+.036*sin(2.11*t+s))/H-sway
        wy=((mouse?.798:.792)+(a.keyboardLift||0)+.007*tap-hip)/H
        wz=((mouse?-.621:-.617)+.023*cos(t*1.68+s))/H
        handPitch=mouse?-.19:-.202+.063*tap
      }
    }else if(studio&&role==='forum'){
      // Follow the thigh instead of reaching forward to an absent table.
      wx=s*(.111+.007*slow)
      wy=.126-.018*s+.004*sin(phase)
      wz=-.208+.041*s
      handPitch=-.126
      handYaw=s*.138
    }else if(meeting||role==='forum'){
      const active=a.lead&&s>0?speaker:0
      wx=s*(.196+.036*slow)
      wy=((meeting?.877:.809)-hip)/H+active*(.26+.064*sin(3.55*t))
      wz=meeting?-.408-.083*active:-.316
      if(a.tableYaw!=null){
        wx=s*(.157+.019*slow)
        wy=(.86-hip)/H+active*(.18+.038*sin(3.55*t))
        wz=(-.39-.091*active)/H
      }
      handPitch=-.182+active*.528
      handYaw=s*.36
    }else if(role==='mentor'&&s===-a.side){
      wx=s*(.19-.104*pointing)
      wy=.174+.211*pointing+.042*slow
      wz=-.346-.322*pointing
      handPitch=.09+.14*slow;handYaw=s*.138
    }else if(studio&&a.tablet&&(!walk||s<0)){
      const tap=s>0?beat(t%4.8,1.04,1.89,2.76):0
      wx=walk?-.193:s*(.156-.078*tap)
      wy=tabletY-.028+tap*.134;wz=-.28+.036*tap
      handPitch=.21-.99*tap;handYaw=s*.54
    }else if(a.tablet&&(!walk||s<0)){
      const tap=s>0?.5+.5*sin(2.6*t):0
      wx=walk?-.197:s*(.138-.072*tap)
      wy=tabletY-.016+tap*.105
      wz=-.244-.041*tap
      handPitch=.067-.532*tap;handYaw=s*.59
    }else if(walk){
      const counter=walk.feet?s*sin(walk.phase-.14)*amount:-s*cos(stride*2*PI)*amount
      wx=s*(.253+.018*amount)
      wy=-.067+.064*Math.abs(counter)
      wz=-.099+counter*.207
      handPitch=-1.28+counter*.29
    }else if(role==='coffee'&&s>0){
      wx=.188-.1*sip;wy=.235+.362*sip;wz=-.26+.107*sip
      handPitch=.17+.14*sip;handYaw=.478
    }else if((group&&s===a.side)||role==='presenter'&&s>0){
      wx=s*(.17+.094*sin(t*2.38))
      wy=.136+speaker*(.205+.084*sin(t*3.39))
      wz=-.284-speaker*(.236+.026*slow)
      handPitch=.01+.29*sin(t*2.93);handYaw=-s*.27
      if(studio){
        wx=s*(.173+.078*speaker*sin(t*2.25))
        wy=.053+speaker*(.277+.038*sin(4.1*t))
        wz=-.205-speaker*(.245+.038*slow)
        handPitch=-.72+.84*speaker
        handYaw=s*(.25-.46*speaker)
      }
    }else if(role==='coffee'||role==='presenter'||role==='explainer'){
      wx=s*(.112+.058*sin(t*1.53));wy=.151+.035*slow;wz=-.295;handPitch=.08;handYaw=s*.52
    }
    // Let the shoulder follow a reach instead of lengthening the sleeve.
    if(studio){
      axis.set(wx,wy,wz).sub(proximal)
      const extra=axis.length()-.596
      if(extra>0){
        axis.normalize()
        proximal.addScaledVector(axis,Math.min(extra,.048))
        if(extra>.048){
          wx=proximal.x+axis.x*.596
          wy=proximal.y+axis.y*.596
          wz=proximal.z+axis.z*.596
        }
      }
    }
    distal.set(wx,wy,wz)
    hint.set(s*.33,-.92,.75)
    limb(b.arm,proximal,distal,hint,.308,.293,B)
    const wristRoll=!studio||seat?0:walk&&(!a.tablet||s>0)?s*1.24:s*(.46+.48*speaker)
    put(b.hand,root,distal,orient(handPitch,handYaw,wristRoll))
  }
}

export function* officePeople(parent,desks,conference,contact){
  return yield* staffGroup(parent,officeRoster(desks,conference),contact,'Engineering office staff',true)
}

export function* staffGroup(parent,roster,contact,name,studio=false){
  const wardrobe=yield* createWardrobe(parent,roster,studio)
  // Reviewers and passers-by share instanced meshes with the rest of the
  // office. Retain all their slots, including handheld devices, for focus.
  const hidden=matrix().makeScale(0,0,0)
  const staff=roster.map(person=>{
    if(person.clearAt==null)return bind(person,wardrobe.slot,studio)
    const parts=[]
    const actor=bind(person,(...args)=>{
      const write=wardrobe.slot(...args)
      parts.push(write)
      return write
    },studio)
    actor.hide=()=>{for(const write of parts)write(hidden)}
    return actor
  })
  const count=staff.filter(p=>!['desk','meeting','forum'].includes(p.role)).length
  const template=contact(parent,0,0,1,1,true)
  parent.remove(template)
  const shadow=new T.InstancedMesh(template.geometry,template.material,count)
  shadow.name='Office contact shadows';shadow.frustumCulled=false
  parent.add(shadow)
  shadow.instanceMatrix.setUsage(T.DynamicDrawUsage)
  let shoeShadows
  if(studio){
    const walkers=staff.filter(a=>a.role==='walk')
    shoeShadows=new T.InstancedMesh(template.geometry,template.material,walkers.length*2)
    shoeShadows.name='Walking shoe shadows'
    shoeShadows.instanceMatrix.setUsage(T.DynamicDrawUsage)
    shoeShadows.frustumCulled=false
    parent.add(shoeShadows)
    walkers.forEach((a,i)=>a.shoeIndex=2*i)
  }
  parent.name=name
  parent.userData.roles=roster.map(a=>a.role)
  let last=-1,previousDesk=-1
  function update(clock,close,convene=false,desk=-1){
    wardrobe.focus(close)
    if(last===clock&&previousDesk===desk)return
    last=clock
    let index=0
    for(const p of staff){
      const standing=p.role!=='desk'&&p.role!=='meeting'&&p.role!=='forum'
      if(p.hide&&p.clearAt===desk){
        if(desk!==previousDesk){
          p.hide()
          shadow.setMatrixAt(index,hidden)
          if(p.shoeIndex!=null){
            shoeShadows.setMatrixAt(p.shoeIndex,hidden);shoeShadows.setMatrixAt(p.shoeIndex+1,hidden)
          }
        }
      }else animate(p,clock,standing?shadow:null,index,convene,studio,shoeShadows)
      if(standing)index++
    }
    previousDesk=desk
    shadow.instanceMatrix.needsUpdate=true
    if(shoeShadows)shoeShadows.instanceMatrix.needsUpdate=true
    wardrobe.upload()
  }
  update(0,false)
  return update
}
