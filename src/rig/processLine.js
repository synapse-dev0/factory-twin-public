import * as T from 'three'
import {group,box,shaft,tube,decal,mesh,side,bolts,lamp} from '../workshop'
import {robot} from '../manipulator'
import {cuttingSpindle} from './machineTools'
import {shopSequence} from './manufacturing'
import {stationOf} from './departmentTasks'
import {plateBlank} from './processTooling'
import {partMaterial} from './productFinish'

const titles=['Profile cutter','Deburring head','Weld positioner','Machining center','Spray booth','Assembly stand']
const pitch=.764
export function stationX(r,i){
  const live=r.cycle.filter(Boolean).length
  return (shopSequence(r.p).filter(j=>r.cycle[j]).indexOf(i)-(live-1)*.5)*pitch
}

function baseFrame(p,m){
  box(p,m.graphite,0,.041,0,.69,.076,1.023,.014)
  box(p,m.base,0,.096,0,.68,.048,1.016,.008)
  for(const s of side){
    box(p,m.iron,s*.298,.128,0,.053,.032,.99)
    box(p,m.lathe,s*.298,.149,0,.027,.011,.96)
    for(let j=-3;j<=3;j++)shaft(p,m.carbon,s*.298,.155,j*.147,.007,.003,'y',true)
    for(let j=-2;j<=2;j++)box(p,m.carbon,s*.19,.083+j*.01,.512,.128,.005,.008)
    for(const x of [-.307,.308])shaft(p,m.lathe,x,.076,s*.515,.009,.01,'z',true)
    for(const z of [-.46,.46])shaft(p,m.iron,s*.293,.014,z,.038,.024)
  }
  for(const s of side){
    box(p,m.iron,s*.081-.216,.26,-.341,.005,.21,.005)
    shaft(p,m.lathe,s*.073-.216,.359,-.337,.007,.008,'z',true)
  }
  // Enclosed servo cabinet, service panel, status tower and pendant.
  box(p,m.shell,-.216,.255,-.42,.198,.269,.136,.008)
  box(p,m.base,-.216,.255,-.35,.178,.245,.012)
  for(let i=0;i<6;i++)box(p,m.carbon,-.216,.18+i*.016,-.342,.134,.006,.006)
  shaft(p,m.iron,-.245,.439,-.415,.008,.109)
  for(const [i,mat] of [m.green,m.amber,m.carbon].entries())shaft(p,mat,-.245,.5+.023*i,-.415,.021,.019)
  shaft(p,m.iron,.298,.231,.363,.013,.16)
  box(p,m.shell,.296,.302,.363,.087,.115,.05,.006)
  box(p,m.glass,.296,.318,.39,.071,.056,.007)
  for(let j=0;j<3;j++)box(p,j===0?m.green:m.alloy,.291,.333-j*.012,.395,.043,.004,.003)
  for(let j=-1;j<=1;j++)shaft(p,j===1?m.orange:m.carbon,.297+j*.022,.271,.39,.008,.009,'z')
}

function bed(p,m,rollers=false){
  for(let n=-6;n<=6;n++){
    if(rollers){
      shaft(p,m.alloy,0,.162,.091+n*.043,.02,.493,'x')
      for(const s of side)shaft(p,m.iron,s*.245,.162,.091+n*.043,.024,.029,'x')
    }else{
      box(p,m.iron,n*.04,.153,.09,.017,.055,.57)
      box(p,m.alloy,n*.04,.181,.09,.012,.004,.57)
    }
  }
  for(const s of side)box(p,m.base,s*.259,.146,.09,.031,.049,.592)
}

// The two bridge machines share linear rails. Their end effectors, feeds
// and travel axes differ. The cutter follows the current drawing's perimeter.
function bridge(p,rig,m,prep){
  bed(p,m,prep)
  const travel=group(rig),head=group(travel)
  travel.name=prep?'Rotary finishing carriage':'CNC bridge'
  for(const s of side){
    const x=s*.296
    box(travel,m.paint,x,.267,0,.074,.219,.13,.007)
    box(travel,m.carbon,x,.172,0,.085,.034,.163)
    for(const z of side)shaft(travel,m.alloy,x+s*.038,.228,.036*z,.01,.012,'x',true)
  }
  box(travel,m.shell,0,.391,0,.683,.082,.105,.008)
  box(travel,m.iron,0,.394,.055,.587,.053,.014)
  for(const y of [.379,.41])shaft(travel,m.lathe,0,y,.065,.007,.572,'x')
  box(travel,m.amber,0,.432,0,.51,.009,.046)
  box(head,m.graphite,0,.395,-.051,.125,.134,.062,.004)
  box(head,prep?m.paint:m.amber,0,.408,.005,.106,.179,.083,.008)
  for(let i=0;i<5;i++)box(head,m.iron,0,.448+i*.008,.047,.076,.004,.003)
  tube(head,m.cable,[[0,.476,0],[0,.542,-.017],[.037,.546,-.104],[.04,.432,-.119]],.009,12)
  for(const [y,rad,h,mat] of [[.335,.047,.069,m.iron],[.286,.036,.052,m.alloy],[.261,.028,.014,m.copper]])shaft(head,mat,0,y,0,rad,h)
  const tool=group(head)
  if(prep){
    shaft(tool,m.carbon,0,.235,0,.069,.039)
    shaft(tool,m.lathe,0,.255,0,.062,.012)
    bolts(tool,m.iron,0,.263,0,.048,8,.005)
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      box(tool,m.alloy,.06*Math.cos(a),.209,.06*Math.sin(a),.018,.014,.006).rotation.y=-a
    }
  }else{
    for(const [y,rad,h,mat] of [[.241,.021,.033,m.lathe],[.218,.012,.019,m.copper],[.206,.005,.008,m.glow]])shaft(tool,mat,0,y,0,rad,h)
  }
  const pt=new T.Vector3()
  return (time,stock)=>{
    if(prep)pt.set(.102*Math.sin(time*1.3),0,.076*Math.sin(time*.87))
    else stock.path.getPointAt((time*.087)%1,pt)
    head.position.x=pt.x;head.position.y=stock.h-.017
    travel.position.z=.09+pt.z-.118;head.position.z=.118
    if(prep)tool.rotation.y=time*6
  }
}
function machining(p,rig,m){
  bed(p,m)
  box(p,m.base,0,.379,-.28,.312,.513,.188,.016)
  box(p,m.shell,0,.638,-.09,.336,.12,.62,.013)
  box(p,m.paint,0,.648,.219,.296,.078,.014)
  for(let j=-4;j<=4;j++)box(p,m.iron,j*.025,.698,-.201,.013,.005,.218)
  for(const s of side){
    shaft(p,m.lathe,s*.125,.646,.228,.009,.009,'z',true)
    box(p,m.iron,s*.162,.568,.031,.015,.025,.344)
    box(p,m.led,s*.152,.552,.028,.014,.013,.279)
    box(p,m.graphite,s*.114,.412,-.18,.05,.344,.039)
    shaft(p,m.lathe,s*.114,.42,-.153,.013,.306)
    for(let j=0;j<14;j++)box(p,m.iron,s*.082,.641-j*.016,-.166,.067,.008,.04)
    box(p,m.amber,s*.221,.191,.096,.04,.049,.334)
    for(const z of side)shaft(p,m.alloy,s*.221,.221,.096+z*.136,.011,.013,'y',true)
  }
  const slide=group(rig,0,.2,.08),tool=group(slide)
  box(slide,m.base,0,.335,-.077,.183,.106,.279,.01)
  tool.scale.setScalar(.282)
  const mill=cuttingSpindle(tool,m,true)
  return (time,stock)=>{
    slide.position.y=.185+stock.h
    slide.position.x=.076*Math.sin(time)
    mill.rotation.y=time*7
  }
}
function booth(p,m){
  box(p,m.graphite,0,.14,.08,.514,.061,.564)
  for(let j=-9;j<=9;j++)box(p,m.alloy,j*.026,.176,.08,.008,.012,.539)
  box(p,m.shell,0,.424,-.322,.515,.58,.085,.009)
  box(p,m.iron,0,.436,-.272,.462,.489,.023)
  for(let j=0;j<15;j++)box(p,m.alloy,0,.233+j*.028,-.252,.398,.012,.026).rotation.x=-.23
  for(const s of side){
    box(p,m.paint,s*.298,.405,.016,.056,.524,.55,.007)
    box(p,m.shell,s*.296,.682,.018,.085,.052,.586)
    box(p,m.led,s*.26,.654,.018,.019,.025,.512)
    box(p,m.iron,s*.285,.418,.293,.035,.565,.023)
    shaft(p,m.alloy,s*.198,.726,-.307,.053,.036)
    shaft(p,m.graphite,s*.198,.745,-.307,.04,.005)
  }
}
function positioner(p,m,assembly){
  for(const s of side){
    const x=s*.232
    box(p,m.paint,x,.161,.09,.062,.083,.361,.006)
    shaft(p,m.alloy,x,.211,.09,.049,.081,'x')
    shaft(p,m.iron,x+s*.043,.211,.09,.033,.014,'x')
    for(const z of side){
      box(p,m.amber,x,.223,.09+z*.122,.052,.051,.039)
      shaft(p,m.lathe,x,.251,.09+z*.122,.014,.009,'y',true)
    }
  }
  box(p,m.iron,0,.17,.09,.423,.026,.326)
  for(let j=-4;j<=4;j++)box(p,m.alloy,j*.044,.184,.09,.031,.004,.319)
  if(!assembly)return
  // Subassembly stand with a suspended torque spindle and a powered hoist.
  for(const s of side){
    box(p,m.amber,.299*s,.453,.082,.057,.602,.075,.006)
    box(p,m.iron,.299*s,.169,.082,.091,.038,.108)
  }
  box(p,m.amber,0,.75,.082,.665,.079,.094,.004)
  box(p,m.iron,0,.706,.082,.663,.017,.117)
  box(p,m.base,0,.667,.082,.148,.075,.139)
  for(const s of side)shaft(p,m.cable,.026*s,.548,.082,.004,.194)
  shaft(p,m.amber,0,.45,.082,.043,.074,'z')
  shaft(p,m.iron,0,.45,.082,.017,.078,'z',true)
  shaft(p,m.lathe,0,.399,.082,.012,.048)
  box(p,m.amber,0,.367,.082,.322,.023,.036)
  for(const s of side)shaft(p,m.iron,.122*s,.31,.082,.005,.104)
}
// Place the demonstration rib on a continuous run of solid material. Search
// the projected polygon, subtracting clearances for every bore in the drawing.
export function weldRun(coords,bores,scale){
  const border=coords.map(([x,y])=>[x*scale,-y*scale])
  let best
  const half=Math.max(...border.map(pt=>Math.abs(pt[1])))
  for(let i=-16;i<=16;i++){
    const z=half*i/20,edges=[]
    border.forEach(([x,y],j)=>{
      const [a,b]=border[(j+1)%border.length]
      if((z<y)!==(z<b))edges.push(x+(z-y)*(a-x)/(b-y))
    })
    edges.sort((a,b)=>a-b)
    let ranges=[]
    for(let j=0;j+1<edges.length;j+=2)ranges.push([edges[j],edges[j+1]])
    for(const [cx,cy,rad] of bores){
      const q=(rad*scale+.012)**2-(cy*scale-z)**2
      if(q<=0)continue
      const w=Math.sqrt(q)
      ranges=ranges.flatMap(([a,b])=>[[a,Math.min(b,cx*scale-w)],[Math.max(a,cx*scale+w),b]]).filter(([a,b])=>a<b)
    }
    for(const [a,b] of ranges){
      const x=(a+b)/2,length=Math.min(.257,(b-a)*.72)
      const score=length-.61*Math.abs(z)-.2*Math.abs(x)
      if(!best||score>best.score)best={x,z,length,score}
    }
  }
  return best
}

// The workbench uses the same demonstration joint as the downstream cell.
// Keep the mating rib translucent there so the far fillet is visible.
function weldedJoint(rig,m,preview=false){
  const mount=group(rig)
  mount.name=preview?'Trial weld joint':'Weld joint'
  const ribMaterial=preview?new T.MeshStandardMaterial({color:0x7b9ba9,metalness:.36,roughness:.42,
    transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide}):m.iron
  const rib=box(mount,ribMaterial,0,.027,0,1,.054,.013)
  const lip=box(mount,m.alloy,0,.054,0,1,.002,.013)
  const beads=side.map(s=>{
    const bead=shaft(mount,m.copper,0,.002,.008*s,.004,1,'x')
    const stack=new T.InstancedMesh(new T.SphereGeometry(1,8,5),preview?m.copper:m.alloy,48)
    if(preview)stack.name=s<0?'Trial fillet A':'Trial fillet B'
    const pose=new T.Object3D()
    for(let j=0;j<48;j++){
      pose.position.set((j+.5)/48-.5,.003,s*.009)
      pose.rotation.x=.34*s
      pose.scale.set(.017,.003,.0039);pose.updateMatrix()
      stack.setMatrixAt(j,pose.matrix)
    }
    mount.add(stack)
    return {bead,stack}
  })
  return (t,{seam,h,scale},paired)=>{
    if(preview){
      mount.position.set(seam.x,.526+h,seam.z)
      mount.scale.set(1,.56/scale,.56/scale)
    }else mount.position.set(seam.x,.186+h,.09+seam.z)
    rib.scale.x=lip.scale.x=seam.length
    beads.forEach(({bead,stack},i)=>{
      bead.visible=stack.visible=!i||paired
      bead.scale.y=stack.scale.x=seam.length
    })
  }
}
function lineScale(coords){
  return Math.min(.396/Math.max(...coords.map(([x])=>Math.abs(x)*2)),.294/Math.max(...coords.map(([,y])=>Math.abs(y)*2)))
}

export function trialJoint(bench,m){
  const root=group(bench)
  const draw=weldedJoint(root,m,true)
  let joint
  return {
    fit({coords,bores,h},jaws){
      const scale=lineScale(coords)
      const pads=jaws.map(({jaw})=>{
        const {x,z}=new T.Vector3(0,0,-.252).applyQuaternion(jaw.quaternion).add(jaw.position)
        return [x,z,.075]
      })
      const run=weldRun(coords,[...bores,...pads],scale)
      joint=run&&{scale,h,seam:{x:run.x/scale,z:run.z/scale,length:run.length/scale}}
    },
    show(visible,paired,lift){
      root.visible=!!joint&&visible
      if(!root.visible)return
      root.position.y=lift
      draw(0,joint,paired)
    }
  }
}
function weldingArc(rig){
  const arc=group(rig)
  arc.name='Torch contact'
  const core=mesh(arc,new T.SphereGeometry(.0055,12,8),lamp(0xd6faff,3))
  const metal=lamp(0xffae4a,2)
  const sparks=Array.from({length:9},(_,i)=>{
    const p=box(arc,metal,0,0,0,.0013,.006,.0013)
    p.rotation.z=i*2.4;p.rotation.x=i*.72
    return p
  })
  return (time,tip,visible)=>{
    arc.visible=visible
    if(!visible)return
    arc.position.copy(tip)
    core.scale.setScalar(1+.23*Math.sin(time*44))
    sparks.forEach((o,i)=>{
      const dt=(time*(3.1+i*.07)+i*.38)%1
      o.position.set(.037*dt*Math.cos(i*2.4),dt*(.087-.078*dt),.036*dt*Math.sin(i*2.4))
      o.scale.y=.006*(1-dt)
    })
  }
}
function articulated(rig,m,kind,front){
  const paint=kind===4,assembly=kind===5
  const root=group(rig,assembly?-.169:.05,.142,front?.411:paint?-.176:-.277)
  root.name=front?'Opposed welding arm':paint?'Spray arm':assembly?'Fastening arm':'Welding arm'
  const scale=paint?.096:assembly?.104:front?.119:.123
  const arc=kind===2?weldingArc(rig):null
  root.scale.setScalar(scale)
  const solve=robot(root,{...m,gun:!paint&&!assembly,atomizer:paint},0,0,paint,false,assembly?m.shell:m.orange)
  const tip=new T.Vector3()
  const foot=shaft(rig,m.base,root.position.x,.134,root.position.z,.088,.033)
  return (time,stock,paired)=>{
    root.visible=foot.visible=!front||paired
    const pass=Math.sin(time*(paired?1.41:1.07))
    const {seam}=stock
    const x=assembly?-.15:paint?pass*.12:seam.x+pass*seam.length*.465*(front?-1:1)
    const z=.09+(paint?Math.sin(time*.83)*.06:assembly?pass*.085:seam.z+(front?.011:-.011))
    const y=.189+stock.h+(paint?.116:assembly?.012:.003)
    tip.set(x,y,z)
    arc?.(time,tip,root.visible)
    if(root.visible)solve(tip.sub(root.position).divideScalar(scale))
  }
}
function station(bay,m,id,compact){
  const p=group(bay),rig=group(bay),updates=[]
  bay.name=titles[id]
  baseFrame(p,m)
  if(id<=1)updates.push(bridge(p,rig,m,id===1))
  else if(id===3)updates.push(machining(p,rig,m))
  else{
    if(id===4)booth(p,m)
    else positioner(p,m,id===5)
    updates.push(articulated(rig,m,id,false))
    if(id===2)updates.push(weldedJoint(rig,m),articulated(rig,m,id,true))
  }
  compact(p)
  const part=group(bay,0,id===2||id===5?.186:.183,.09)
  part.name='Station workpiece '+id
  const status=box(bay,m.green,0,.042,.513,.459,.016,.006)
  status.name='Station light '+id
  const badge=n=>decal(bay,'0'+n,0,.093,.517,.099,.053,'#e2edef','front','#223443')
  const number=badge(id+1),short=id>3?badge(id):null
  const alternate=(id===2||id===3)?badge(id===2?4:3):null
  return {bay,status,part,number,short,alternate,updates}
}

function vehicle(line,m,compact){
  const carrier=group(line,0,.087,.727)
  carrier.name='Process transfer cart'
  box(carrier,m.amber,0,.069,0,.464,.088,.262,.024)
  box(carrier,m.graphite,0,.111,0,.432,.036,.236,.008)
  box(carrier,m.iron,0,.137,0,.353,.019,.194)
  box(carrier,m.glass,0,.068,.132,.298,.051,.008,.003)
  box(carrier,m.green,0,.069,.137,.151,.008,.004)
  for(const s of side){
    for(const a of side){
      shaft(carrier,m.rubber,.139*s,.049,a*.119,.047,.046,'z')
      shaft(carrier,m.iron,.139*s,.049,a*.143,.027,.005,'z')
      box(carrier,m.alloy,.189*s,.077,a*.131,.039,.02,.008)
    }
    shaft(carrier,m.carbon,s*.21,.113,0,.033,.044)
    shaft(carrier,m.led,s*.21,.139,0,.026,.009)
  }
  compact(carrier)
  return carrier
}

export function processLine(line,m,compact,contact,paint){
  const pad=group(line)
  contact(pad,0,0,5.54,2.63,false,.01)
  box(pad,m.graphite,0,.037,0,4.69,.072,1.986,.015)
  box(pad,m.iron,0,.077,0,4.67,.01,1.962)
  for(const z of [.481,.966])box(pad,m.caution,0,.083,z,4.566,.003,.014)
  for(let j=-11;j<=11;j++)box(pad,m.alloy,.204*j,.083,.726,.098,.003,.011)
  for(const s of side)for(let j=-6;j<=6;j++)shaft(pad,m.lathe,j*.339,.084,.947*s,.013,.006,'y',true)
  compact(pad)
  const bays=titles.map((_,i)=>station(group(line,0,.083,-.22),m,i,compact))
  const second=station(group(line,0,.083,-1.337),m,2,compact)
  box(second.bay,m.graphite,0,-.04,0,.747,.08,1.084,.007)
  const carrier=vehicle(line,m,compact)
  const cargo=group(carrier,0,.146,0)
  const strip=box(line,m.green,0,.086,.349,.631,.006,.032)
  strip.name='Selected process station'
  const shadow=contact(line,0,.726,.686,.414,false,.086)
  const all=[...bays,second]
  const pieces=all.map(({part})=>part).concat(cargo)
  let current,stock,raw
  function prepare(r){
    const key=[r.key,r.L,r.W,r.thick,r.p.spec,r.row.holes,r.outline].join('/')
    if(current===key)return
    current=key
    stock?.geometry.dispose();raw?.dispose()
    const {geometry,coords,h,k,bores}=plateBlank(r)
    raw=partMaterial(r.part)
    const scale=lineScale(coords)
    const pts=coords.map(([x,y])=>new T.Vector3(x*scale,0,-y*scale))
    const path=new T.CurvePath()
    pts.forEach((a,i)=>path.add(new T.LineCurve3(a,pts[(i+1)%pts.length])))
    stock={geometry,path,h:h*scale,seam:weldRun(coords,bores,scale)}
    pieces.forEach((part,i)=>{
      part.clear()
      const o=mesh(part,geometry,i===5?paint:raw)
      o.rotation.x=-Math.PI/2;o.scale.setScalar(k*scale*(i===pieces.length-1?.57:1))
      o.name='Traveler '+r.part.id
    })
  }
  function update(work,t){
    const {r,station:chosen}=work,focus=stationOf(r,chosen)
    prepare(r)
    for(const [i,b] of all.entries()){
      const extra=i===6,id=extra?2:i
      b.bay.visible=extra?r.p.parallel:!!r.cycle[id]
      if(!b.bay.visible)continue
      b.bay.position.x=stationX(r,id)
      if(b.short){b.short.visible=!r.cycle[3];b.number.visible=!b.short.visible}
      if(b.alternate){
        b.alternate.visible=!r.p.afterWeld&&!!r.cycle[3]
        b.number.visible=!b.alternate.visible
      }
      b.status.material=id===r.bottleneck?m.glow:id===focus?m.green:m.base
      for(const move of b.updates)move(t+(extra?2.8:0),stock,r.p.paired)
    }
    strip.position.x=bays[focus].bay.position.x
    carrier.position.x=shadow.position.x=Math.sin(t*.57)*1.834
  }
  return {bays,secondCell:second.bay,update}
}
