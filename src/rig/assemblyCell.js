import * as T from 'three'
import {vec,group,box,shaft,side,aim,mesh,P,bolts,tube,batch,ease,ramp} from '../workshop'
import {contacts} from './shopDetails'
import {fitTimes} from './simulation'
import {technician} from './operators'
import {shot,blend} from './machineTools'

const pi=Math.PI
function outfitting(units,m){
  const steel=P(0x8b9399,.78,.36,{roughnessMap:m.rough,bumpMap:m.rough,bumpScale:.0014})
  const kit=units.map(unit=>group(unit))
  const [tracks,cab,linkage,,,,crown,,kelly]=kit
  contacts(tracks,side.map(s=>[0,1.605*s,6.7,1.33]),.012)
  const seal=new T.TorusGeometry(.154,.006,6,48)
  const land=new T.TorusGeometry(.222,.005,6,56)
  for(const s of side){
    for(let i=-5;i<=5;i++){
      const x=.461*i,y=Math.abs(i)===5?.62:.389
      const z=s*1.955
      shaft(tracks,m.carbon,x,y,z,.102,.017,'z')
      shaft(tracks,steel,x,y,z+.015*s,.083,.023,'z')
      bolts(tracks,m.iron,x,y,z+.032*s,.061,6,.011,'z')
      if(Math.abs(i)===5){
        // A stepped reduction hub and seals leave the bolt circle exposed.
        shaft(tracks,m.iron,x,y,z-.014*s,.312,.031,'z')
        shaft(tracks,steel,x,y,z+.004*s,.236,.014,'z')
        shaft(tracks,m.graphite,x,y,z+.013*s,.148,.017,'z')
        shaft(tracks,steel,x,y,z+.024*s,.099,.01,'z')
        shaft(tracks,m.iron,x,y,z+.031*s,.041,.012,'z',true)
        mesh(tracks,seal,m.rubber,x,y,z+.01*s)
        mesh(tracks,land,m.lathe,x,y,z+.01*s)
        bolts(tracks,m.alloy,x,y,z+.025*s,.122,8,.01,'z')
        mesh(tracks,new T.TorusGeometry(.272,.011,7,48),m.lathe,x,y,z-.01*s)
        bolts(tracks,m.alloy,x,y,z+.014*s,.257,10,.022,'z')
        for(let j=0;j<10;j++){
          const a=j*pi/5
          shaft(tracks,m.lathe,x+.257*Math.cos(a),y+.257*Math.sin(a),z+.004*s,.028,.006,'z')
          shaft(tracks,m.graphite,x+.257*Math.cos(a),y+.257*Math.sin(a),z+.031*s,.009,.011,'z',true)
        }
      }
    }
    for(let j=-9;j<=9;j++){
      const x=j*.2425
      shaft(tracks,m.iron,x,1.186,s*1.955,.038,.025,'z')
      shaft(tracks,steel,x,1.186,s*1.973,.022,.016,'z')
    }
    // The pressure bundles, guards and teeth are on the shared product.
    for(const [x,y] of [[.665,2.18],[2.779,5.58],[2.779,3.95]]){
      shaft(linkage,steel,x,y,s*.722,.116,.05,'z')
      bolts(linkage,m.graphite,x,y,s*.761,.079,6,.015,'z')
    }
    for(const [i,lo,hi] of [[3,.7,5.65],[4,5.65,10.45],[5,10.45,14.75]]){
      const mast=kit[i]
      for(const y of [lo+.076,hi-.076]){
        box(mast,m.graphite,3.131,y,s*.404,.504,.053,.021)
        for(let j=-1;j<=1;j++)shaft(mast,m.amber,3.131+.151*j,y,s*.438,.025,.053,'z',true)
      }
    }
    for(const [x,y,r] of [[3.11,15.43,.388],[4.249,15.012,.304]]){
      mesh(crown,new T.TorusGeometry(r,.023,6,48),steel,x,y,s*.24)
      bolts(crown,m.iron,x,y,s*.302,r*.77,12,.019,'z')
    }
  }
  for(const h of [1.415,1.502,2.166])shaft(kelly,m.iron,4.263,h,0,h>2?.331:.617,.022)
  box(cab,m.graphite,.11,3.206,1.988,.057,1.32,.039)
  tube(cab,steel,[[.329,2.716,1.946],[.329,2.762,2.028],[.329,3.232,2.028],[.329,3.279,1.946]],.018)
  for(let i=0;i<6;i++)shaft(cab,m.iron,.137,2.65+i*.211,1.997,.013,.026,'z',true)
  kit.forEach(batch)
}

// The same component transform drives the slings and the installed hardware.
// Only the working trolley is animated, independent of play direction.
function crane(root,m,rig){
  const high=19.8,runway=group(root),bridge=group(root),hook=group(root)
  const pick=[null,[-.61,3.34,1.22,1.67],[1.71,5.67,.42,.85],
    [3.117,5.49,.35,.241],[3.117,10.29,.35,.241],[3.117,14.61,.35,.241],
    [3.66,15.264,.319,.54],[4.16,5.066,.5,.272],[4.263,13.48,.199,.117]]
  bridge.name='Travelling hoist';hook.name='Lifting block'
  for(const s of side){
    box(runway,m.graphite,0,high,s*5.16,18,.463,.421)
    box(runway,m.lathe,0,high+.259,s*5.16,18,.069,.259)
    for(const x of [-8.55,8.55]){
      box(runway,m.base,x,high/2,s*5.16,.339,high,.398)
      box(runway,m.iron,x,.21,s*5.16,.696,.42,.762)
      box(runway,m.caution,x,1.077,s*5.16,.36,1.07,.42)
    }
    box(bridge,m.caution,s*.525,high+.684,0,.365,.689,10.74,.018)
    box(bridge,m.iron,s*.525,high+.347,0,.451,.057,10.73)
    for(let i=-5;i<=5;i++)box(bridge,m.iron,s*.716,high+.682,i*.89,.037,.617,.052)
    for(const x of [-8.55,8.55])for(const d of side)for(const k of side)
      shaft(runway,m.lathe,x+d*.258,.447,s*5.16+k*.29,.041,.054,'y',true)
    for(let j=-10;j<=10;j++)shaft(bridge,m.iron,.15+j*.056,high+.627,s*.289,.307,.016,'x')
    for(const k of side){
      shaft(bridge,m.base,.15+k*.624,high+.627,s*.289,.356,.049,'x')
      shaft(hook,m.iron,k*.186,.309,s*.082,.118,.085,'z')
      shaft(hook,m.lathe,k*.186,.309,s*.201,.041,.025,'z',true)
    }
    bolts(hook,m.graphite,0,.309,s*.243,.115,8,.014,'z')
    shaft(bridge,m.graphite,.15,high+.627,s*.289,.299,1.41,'x')
    box(hook,m.graphite,0,.238,s*.141,.57,.423,.1,.027)
    shaft(hook,m.iron,0,.309,s*.205,.15,.061,'z')
    shaft(hook,m.lathe,0,.309,s*.253,.081,.055,'z',true)
  }
  mesh(hook,new T.TorusGeometry(.143,.036,9,28),m.iron,0,-.075,0)
  for(let j=-2;j<=2;j++)box(hook,m.caution,j*.088,.238,.196,.036,.326,.016).rotation.z=-.347
  const rigging=group(root)
  const strands=side.flatMap(s=>side.map(k=>({
    s,k,fall:shaft(rigging,m.cable,0,0,0,.014,1),sling:shaft(rigging,m.caution,0,0,0,.022,1),
    eye:mesh(rigging,new T.TorusGeometry(.059,.018,6,24),m.iron)
  })))
  contacts(runway,side.flatMap(s=>side.map(k=>[8.55*s,k*5.16,1.5,1.5])))
  const ferrules=group(rigging)
  for(const strand of strands){
    const {eye}=strand
    // Keep collars at a fixed distance from the eye even for short slings.
    const collar=group(ferrules)
    shaft(collar,m.alloy,0,.133,0,.028,.107)
    for(const y of [.093,.17])shaft(collar,m.iron,0,y,0,.029,.01)
    shaft(collar,m.graphite,0,.21,0,.024,.056)
    collar.name='Sling ferrule'
    strand.collar=collar
    shaft(eye,m.lathe,0,-.038,0,.024,.088,'z')
    for(const k of side)shaft(eye,m.iron,0,-.038,.048*k,.032,.013,'z',true)
  }
  batch(runway);batch(bridge);batch(hook)
  function anchor(i){
    if(!pick[i])return vec(6,high-1.22,0)
    const [x,y]=pick[i],unit=rig.units[i]
    return vec(x,y,0).multiply(unit.scale).add(unit.position)
  }
  function pickup(i){
    const hookAt=anchor(i)
    if(pick[i])hookAt.y=Math.min(high-.85,hookAt.y+1.33+1.35*pick[i][3])
    return hookAt
  }
  return u=>{
    const i=fitTimes.findLastIndex(a=>u>=a)
    const suspended=i>0&&i<9
    const next=fitTimes[i+1]??1,f=ramp(u,fitTimes[i],next)
    const [,,z,w]=pick[i]||[0,0,.32,.25]
    const ref=anchor(i)
    // Future components already hold their pickup transforms, even while
    // hidden. Return the hook to that position before revealing the load.
    const release=i>=9?0:ease(f,i===0?.39:.82,1)
    hook.position.copy(pickup(i)).lerp(pickup(i+1),release)
    hook.position.y=Math.min(high-.85,hook.position.y+1.1*Math.sin(pi*release))
    bridge.position.x=hook.position.x
    for(const {s,k,fall,sling,eye,collar} of strands){
      const at=ref.clone().add(vec(s*w,0,k*z))
      eye.position.copy(at)
      eye.visible=sling.visible=suspended&&f<.82
      aim(sling,at,hook.position.clone().add(vec(0,-.184,0)))
      collar.visible=sling.visible&&sling.scale.y>.27
      collar.position.copy(at);collar.quaternion.copy(sling.quaternion)
      aim(fall,hook.position.clone().add(vec(s*.186,.327,k*.088)),vec(bridge.position.x+s*.186,high+.614,k*.249))
    }
  }
}

function checkStation(root,m){
  const bay=group(root,-2.305,0,1.998)
  const worker=technician(bay,m,'fit')
  worker.actor.position.x=.041
  const drive=group(bay),socket=group(drive)
  drive.name='Torque wrench';socket.name='Drive socket'
  shaft(socket,m.alloy,0,0,.043,.032,.086,'z',true)
  shaft(socket,m.iron,0,0,.096,.037,.027,'z')
  shaft(drive,m.graphite,0,0,.166,.051,.138,'z')
  shaft(drive,m.caution,0,0,.275,.062,.131,'z')
  shaft(drive,m.iron,0,0,.36,.058,.066,'z')
  for(let i=0;i<6;i++)shaft(drive,m.carbon,0,0,.294+i*.011,.063,.005,'z')
  shaft(drive,m.rubber,-.091,0,.211,.023,.134,'x')
  box(drive,m.rubber,.021,-.084,.32,.042,.148,.056,.012)
  box(drive,m.graphite,.016,-.17,.324,.098,.062,.131,.013)
  const shell=group(drive)
  for(const z of [.121,.136,.189,.234,.281,.394])shaft(shell,m.lathe,0,0,z,z<.2?.052:.063,.004,'z')
  for(let i=-3;i<=3;i++)box(shell,m.rubber,0,i*.009,.397,.074-.006*Math.abs(i),.004,.003)
  box(shell,m.caution,.016,-.175,.324,.1,.014,.132)
  box(shell,m.rubber,.016,-.197,.324,.102,.014,.137,.005)
  box(shell,m.green,.016,-.155,.391,.038,.008,.003)
  for(const s of side)shaft(shell,m.iron,.016+s*.033,-.156,.391,.004,.004,'z',true)
  batch(shell)
  const cart=group(bay,-1.65,0,.472)
  for(const s of side)for(const d of side)shaft(cart,m.rubber,s*.296,.072,.181*d,.07,.055,'z')
  box(cart,m.base,0,.522,0,.741,.78,.424,.014)
  for(let i=0;i<6;i++){
    box(cart,m.graphite,0,.214+i*.115,.219,.685,.102,.031)
    box(cart,m.lathe,0,.244+i*.115,.237,.59,.018,.014)
    shaft(cart,m.iron,-.12+i*.062,.96,0,.021+i*.0018,.095)
  }
  contacts(cart,[[0,0,1.18,.86]])
  for(const s of side){
    box(cart,m.iron,0,.934,.201*s,.741,.042,.021)
    box(cart,m.iron,.359*s,.934,0,.021,.042,.388)
    for(const k of side){
      shaft(cart,m.alloy,.296*s,.072,.215*k,.039,.018,'z')
      shaft(cart,m.graphite,.296*s,.072,.227*k,.016,.01,'z',true)
      box(cart,m.iron,.296*s,.113,.213*k,.045,.085,.01)
    }
  }
  tube(cart,m.lathe,[[-.36,.86,-.147],[-.483,.872,-.147],[-.483,.872,.147],[-.36,.86,.147]],.016)
  for(let i=0;i<6;i++){
    const x=-.12+i*.062
    shaft(cart,m.lathe,x,.994,0,.022+.0018*i,.015)
    shaft(cart,m.carbon,x,1.008,0,.015+.0018*i,.003,'y',true)
    box(cart,m.amber,-.276,.205+i*.115,.236,.071,.025,.002)
  }
  batch(cart)
  const report=technician(root,m,'check')
  report.actor.position.set(2.316,0,3.49)
  report.actor.rotation.y=.781
  const pad=group(report.actor)
  pad.name='Inspection terminal'
  pad.rotation.x=-.66
  box(pad,m.rubber,0,0,0,.352,.231,.032,.013)
  box(pad,m.screen,0,0,.018,.306,.192,.009)
  for(let i=0;i<5;i++)box(pad,i===4?m.amber:m.green,-.069,.063-i*.031,.024,.134+i*.014,.011,.004)
  const confirm=box(pad,m.green,.109,0,.026,.043,.121,.008)
  return u=>{
    const progress=ramp(u,.862,.956),n=Math.min(1,Math.floor(progress*2)),f=progress*2-n
    const a=(n+1)*pi/5,w=.257*Math.cos(a),h=.62+.257*Math.sin(a)
    const back=1-ease(f,.058,.287)+ease(f,.75,.963)
    const align=ease(progress,.455,.542)
    const pos=vec(.257*Math.cos(pi*(1+align)/5),.62+.257*Math.sin(pi*(1+align)/5),-.006+back*.135)
    drive.position.copy(pos)
    socket.rotation.z=ease(f,.287,.75)*pi*1.32
    const offset=vec(-worker.actor.position.x,0,0)
    worker.pose(vec(.05,.792+.058*back,.804),.486-.084*back,vec(w,h,.002),
      pos.clone().add(vec(-.107,.008,.223)).add(offset),pos.clone().add(vec(.024,-.055,.36)).add(offset))
    worker.actor.visible=drive.visible=u>.79
    report.actor.visible=u<.17||u>.837
    const read=ease(u,.845,.958)
    pad.position.set(-.017,1.183+.052*read,-.449)
    confirm.material=read>.926?m.green:m.amber
    report.pose(vec(0,.979,0),.115,pad.position.clone().add(vec(.12,.433*(1-read),-.48*(1-read))),
      pad.position.clone().add(vec(-.163,0,.04)),pad.position.clone().add(vec(.158-.065*read,-.029,.047)),.03)
  }
}

export function assemblyCell(root,m,rig,p,plan){
  root.add(rig.root)
  outfitting(rig.units,m)
  const lift=crane(root,m,rig),check=checkStation(root,m)
  const rails=group(root)
  for(const s of side){
    box(rails,m.iron,0,.058,2.259*s,17,.113,.14)
    box(rails,m.caution,0,.011,s*3.765,17,.016,.076)
    for(let j=-8;j<=8;j++){
      box(rails,m.base,j,.076,s*2.259,.21,.044,.37)
      for(const d of side)shaft(rails,m.alloy,j,.111,s*2.259+d*.116,.023,.026,'y',true)
    }
  }
  batch(rails)
  let view
  const wide=shot(vec(.81,8.42,0),vec(.261,.326,1),18.96,14.2)
  const base=shot(vec(-.59,1.45,.09),vec(.65,.495,1),5.43,9.61)
  const house=shot(vec(0,3.75,0),vec(.55,.32,1),8.47,12.6)
  const tools=shot(vec(3.15,4.09,.39),vec(.295,.364,1),6.34,9.42)
  const inspect=shot(vec(-2.304,1.04,2.24),vec(-1,.311,.38),2.14,3.53)
  return {look:[.3,7.45,0],eye:[.537,.342,1],span:20,shot:()=>view||wide,update(u){
    rig.sync(p,plan,-1,0,u)
    lift(u);check(u)
    const climb=ease(u,.365,.613)
    const mast=shot(vec(3.48,3.88+10.14*climb,.06),vec(.331,.28,1),9.29,9.93)
    view=blend(base,house,ease(u,.121,.219))
    view=blend(view,mast,ease(u,.313,.427))
    view=blend(view,tools,ease(u,.601,.701))
    view=blend(view,wide,ease(u,.71,.807))
    view=blend(view,inspect,ease(u,.797,.881))
    view=blend(view,wide,ease(u,.939,1))
  }}
}
