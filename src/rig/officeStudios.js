import {toolingDesk,floorDisplay} from './toolingDesk'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {stations} from './engineeringPlan'
const oak=0xbe9063,alloy=0x8497a1,frame=0x24333c,black=0x18212a,grey=0x596871,paper=0xe1e7e5,accent=0x3da599

// The scale is cut into the moving platter. The cabinet and its index
// stay fixed, so the rotation is readable even with a symmetrical model.
export const platterHeight=.8735
const rimDepth=.022,faceRadius=.608
function dial(c){
  const tau=2*Math.PI
  c.translate(512,512)
  function ring(r,width,color){
    c.beginPath();c.arc(0,0,r,0,tau)
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  function band(r,width,color){
    ring(r,width+3,'#8da2ac')
    ring(r,width,color)
  }
  c.fillStyle='#435561';c.fillRect(-512,-512,1024,1024)
  ring(316,204,'#50616a')
  ring(468,82,'#243843')
  ring(505,10,'#718891')
  // Concentric machining grain, baked once and mip-filtered in overview.
  for(let r=1;r<510;r++){
    const f=Math.sin(r*2.31)+.6*Math.sin(r*.31)+.35*Math.sin(r*.091)
    c.globalAlpha=Math.abs(f)*.075
    ring(r,.9,f>0?'#e3ebee':'#0a1922')
  }
  c.globalAlpha=1
  for(const r of [105,208,338,424,501])band(r,r===424?6:3,'#12222d')
  ring(440,2,'#798e97')
  // Six radial mounting slots and counterbored socket screws.
  for(let i=0;i<6;i++){
    c.save();c.rotate(tau*(i+.5)/6)
    c.lineCap='round'
    c.beginPath();c.moveTo(0,238);c.lineTo(0,392)
    for(const [w,color] of [[14,'#879da7'],[10,'#14252e'],[4,'#0d1921']]){
      c.strokeStyle=color;c.lineWidth=w;c.stroke()
    }
    c.restore()
    c.save();c.rotate(tau*i/6);c.translate(0,387)
    ring(12,6,'#182831');ring(8,7,'#a7b7be')
    c.beginPath()
    for(let k=0;k<6;k++)c.lineTo(6*Math.cos(k*tau/6),6*Math.sin(k*tau/6))
    c.closePath();c.fillStyle='#0d1d26';c.fill()
    c.restore()
  }
  for(let i=0;i<120;i++){
    c.save();c.rotate(tau*i/120)
    const major=i%10===0,width=major?7:i%5===0?4:2.5
    const length=major?43:i%5===0?29:15
    c.fillStyle=major?'#eff5f3':'#a5bdc7'
    c.fillRect(-width/2,493-length,width,length)
    c.restore()
  }
  // One inset brass datum and three small reference keys, without emissive paint.
  for(let i=0;i<4;i++){
    c.save();c.rotate(tau*i/4)
    c.fillStyle=i?'#a6bbc1':'#ffbb4b'
    if(!i){
      c.beginPath();c.moveTo(0,498);c.lineTo(-14,455);c.lineTo(14,455);c.closePath();c.fill()
    }
    c.fillRect(-22,432,44,10)
    c.restore()
  }
}

export function mountPlatter(table,{obj,texture}){
  const map=texture(1024,1024,dial)
  const finish=new T.MeshStandardMaterial({map,metalness:.54,roughness:.46,bumpMap:map,bumpScale:.00065})
  const face=obj(table,new T.CircleGeometry(faceRadius,128),finish,0,0,0)
  face.name='Machined turntable face'
  face.rotation.x=-Math.PI/2
  const profile=[[.605,-rimDepth],[.614,-.017],[.614,-.005],[faceRadius,0]]
  const rim=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),128)
  obj(table,rim,new T.MeshStandardMaterial({color:0x9cabb0,metalness:.75,roughness:.32}),0,0,0)
}

// All furniture is in metres. The two simulation scenes have independent
// coordinates and only their rendered images are mounted on this floor.
export function* buildStudios(parent,{group,box,pod,cyl,obj,art,texture,contact,compact,keys}){
  function deck(i,name){
    const [x,z]=stations[i],g=group(parent,x,0,z)
    g.name=name
    return g
  }
  function label(g,x,y,z,w,text){
    const map=texture(384,66,c=>{
      c.fillStyle='#20343e';c.fillRect(0,0,384,66)
      c.fillStyle='#53c7b1';c.fillRect(0,0,9,66)
      c.font='bold 27px monospace';c.fillStyle='#e3ebed';c.fillText(text,20,43)
    })
    obj(g,new T.PlaneGeometry(w,w*.172),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z)
  }
  function desk(g,w,d,h,colour=oak){
    contact(g,0,0,w*1.39,d*1.54)
    obj(g,new RoundedBoxGeometry(w,.048,d,1,.006),colour,0,h-.024,0)
    box(g,frame,0,h-.053,0,w-.036,.01,d-.036)
    for(const side of [-1,1]){
      const x=side*(w*.5-.158)
      box(g,frame,x,h-.077,0,.061,.064,d-.1)
      for(const s of [-1,1]){
        box(g,frame,x,(h-.05)*.5,s*(d*.5-.11),.064,h-.05,.068)
        cyl(g,black,x,.018,s*(d*.5-.11),.048,.036)
        contact(g,x,s*(d*.5-.11),.25,.25,true,g.name==='Project review desk'?.032:.004)
      }
      box(g,alloy,0,h-.089,side*(d*.5-.14),w-.3,.065,.033)
    }
  }
  // Low backs leave sightlines across the shared display. The two high
  // seats at the drawing desk include a foot ring for the raised worktop.
  function seat(g,x,z,angle=0,high=false){
    const chair=group(g,x,0,z),h=high?.62:.46
    chair.rotation.y=angle
    contact(chair,0,0,.88,.86)
    cyl(chair,frame,0,h/2,0,.035,h-.056)
    cyl(chair,alloy,0,h-.129,0,.039,.137)
    for(let j=0;j<5;j++){
      const a=j*2*Math.PI/5,dx=Math.sin(a),dz=Math.cos(a)
      box(chair,frame,dx*.137,.085,dz*.137,.039,.035,.295).rotation.y=a
      cyl(chair,black,dx*.261,.042,dz*.261,.042,.044).rotation.z=Math.PI/2
    }
    if(high){
      obj(chair,new T.TorusGeometry(.194,.011,6,30),alloy,0,.204,0).rotation.x=Math.PI/2
      for(const a of [0,Math.PI/2])box(chair,alloy,0,.204,0,.39,.012,.014).rotation.y=a
    }
    const fabric=high?0x36545e:0x385561
    pod(chair,frame,0,h-.086,0,.445,.036,.417)
    pod(chair,fabric,0,h-.043,0,.465,.086,.439)
    for(const k of [-1,1])box(chair,frame,k*.154,h+.043,.196,.024,.208,.022)
    pod(chair,fabric,0,h+.238,.24,.462,.285,.067).rotation.x=.137
    pod(chair,frame,0,h+.238,.274,.452,.273,.018).rotation.x=.137
    for(const k of [-1,1])cyl(chair,alloy,k*.154,h+.165,.274,.009,.01).rotation.x=Math.PI/2
  }
  function file(g,x,h,z,angle=0){
    const doc=group(g,x,h,z);doc.rotation.y=angle
    contact(doc,0,0,.31,.401,false,.001)
    box(doc,frame,0,.006,0,.232,.012,.314)
    box(doc,paper,0,.014,0,.21,.004,.297)
    for(let j=0;j<8;j++)box(doc,j?grey:accent,-.018,.0166,-.11+j*.024,j?.139:.083,.001,j?.002:.01)
    box(doc,alloy,0,.018,-.14,.072,.006,.022)
    cyl(doc,frame,.089,.022,.013,.005,.138,10).rotation.x=1.57
  }
  function laptop(g,x,h,z,angle,i){
    const pc=group(g,x,h,z);pc.rotation.y=angle
    contact(pc,0,0,.44,.296,false,.001)
    box(pc,alloy,0,.009,0,.355,.018,.24)
    box(pc,frame,0,.019,-.024,.324,.003,.137)
    box(pc,keys,0,.022,-.024,.316,.003,.128)
    for(const s of [-1,1])cyl(pc,grey,s*.132,.019,-.111,.007,.048).rotation.z=Math.PI/2
    box(pc,grey,0,.0188,.081,.114,.003,.061)
    const hinge=group(pc,0,.017,-.116);hinge.rotation.x=-.26
    box(hinge,frame,0,.113,0,.354,.224,.011)
    cyl(hinge,black,0,.216,.006,.003,.003).rotation.x=Math.PI/2
    obj(hinge,new T.PlaneGeometry(.333,.188),art[i],0,.111,.006)
  }

  // A free-standing 36 inch roll-feed plotter, with a textile catch basket
  // and a separate flat file for drawings. The plotter is not on the cabinet.
  const plot=group(parent,-12.26,0,3.69)
  plot.name='Drawing archive'
  contact(plot,0,0,1.95,1.18)
  const device=group(plot);device.name='Roll plotter'
  for(const s of [-1,1]){
    box(device,grey,s*.555,.408,-.052,.056,.722,.079)
    pod(device,grey,s*.555,.088,0,.064,.05,.592)
    for(const z of [-.24,.24])cyl(device,black,s*.555,.044,z,.044,.039,12).rotation.z=1.57
    box(device,grey,s*.574,.334,.19,.025,.397,.022).rotation.x=.42
  }
  box(device,grey,0,.231,-.054,1.1,.09,.052)
  for(let j=0;j<8;j++){
    const t=j/7
    box(device,0x30424b,0,.21+.27*t,.089+.167*Math.sin(t*1.55),1.133,.059,.043).rotation.x=.74*(1-t)
  }
  cyl(device,black,0,.486,.266,.014,1.193,16).rotation.z=1.57
  pod(device,paper,0,.814,-.02,1.317,.236,.541)
  box(device,frame,0,.81,.249,1.123,.098,.016)
  box(device,grey,0,.886,-.054,1.104,.072,.367)
  box(device,accent,.591,.825,.254,.075,.049,.009)
  box(device,paper,-.032,.682,.262,.84,.264,.004).rotation.x=-.054
  box(device,alloy,-.032,.646,.268,.691,.002,.002)
  const archive=group(plot,2.28,0,0)
  contact(archive,0,0,2.49,1.39)
  box(archive,frame,0,.42,0,1.77,.818,.915)
  box(archive,oak,0,.841,0,1.814,.045,.937)
  for(let i=0;i<8;i++){
    box(archive,grey,0,.084+.096*i,.466,1.735,.084,.021)
    for(const side of [-.52,.52])box(archive,alloy,side,.086+.096*i,.491,.21,.013,.039)
  }
  for(let j=0;j<4;j++)cyl(archive,j===2?0xb4ad98:paper,0,.907,-.293+j*.106,.044,1.09,20).rotation.z=1.57
  file(archive,.32,.865,.244,-.08)
  yield

  // Mechanical turntable on a waist-high, free-standing sample cabinet.
  const design=deck(0,'Product model cabinet')
  contact(design,0,0,2.87,2.13,true)
  cyl(design,black,0,.053,0,.692,.106,48)
  cyl(design,0x405965,0,.429,0,.656,.67,48)
  for(let j=0;j<44;j++){
    const a=j*Math.PI/22
    box(design,frame,Math.sin(a)*.658,.412,Math.cos(a)*.658,.021,.554,.011).rotation.y=a
  }
  obj(design,new T.CylinderGeometry(.81,.81,.069,96),oak,0,.786,0)
  obj(design,new T.CylinderGeometry(.635,.635,.023,96),alloy,0,.831,0)
  const shoulder=platterHeight-rimDepth
  obj(design,new T.CylinderGeometry(.625,.625,.009,96),black,0,shoulder-.0045,0)
  const index=box(design,0xedac4f,0,shoulder-.001,.625,.018,.012,.013)
  index.name='Fixed turntable index'
  const reference=group(design,2.51,0,-.12)
  reference.rotation.y=-Math.PI/2
  desk(reference,1.62,.72,.745)
  laptop(reference,.31,.745,-.04,.03,0)
  file(reference,-.362,.745,.079,-.12)
  for(let j=0;j<4;j++)box(reference,[alloy,grey,0xb96549,0x698787][j],-.62+j*.127,.751,-.206,.107,.012,.152)
  seat(reference,.21,.661,-.27)
  label(design,0,.674,.668,.417,'01 / DESIGN STUDY')
  yield

  const plan=deck(2,'CAM drawing desk')
  desk(plan,2.16,1.13,.886)
  box(plan,frame,-.064,.89,0,1.32,.008,.923)
  for(let j=0;j<2;j++)cyl(plan,paper,-.855+j*.092,.923,.01,.037,.86,20).rotation.x=Math.PI/2
  box(plan,alloy,-.062,.898,.449,.89,.004,.024)
  for(let j=0;j<45;j++)box(plan,grey,-.495+j*.0196,.901,.45,.001,.002,j%5?.007:.016)
  seat(plan,-.53,.924,.1,true)
  seat(plan,.61,-.932,Math.PI+.21,true)
  file(plan,.819,.886,.272,-.125)
  laptop(plan,.797,.886,-.243,-.16,2)
  yield

  // Give the review audience a clear sightline to the stand. The separate
  // operator's console is off the right end, facing the shared display.
  const screens=[]
  const tooling=deck(1,'Tooling design review')
  screens.push(floorDisplay(tooling,{group,box,pod,cyl,obj,contact,face:art[1]}))
  const consoleDesk=group(tooling,2.94,0,-.69)
  consoleDesk.name='Tooling side desk'
  consoleDesk.rotation.y=-1.24
  desk(consoleDesk,1.84,.765,.9,oak)
  const processSheet=toolingDesk(consoleDesk,.9,{group,box,pod,cyl,obj,texture,contact})
  label(consoleDesk,0,.876,.384,.248,'02 / TOOLING')
  yield

  // The offline robot programming station keeps its 85-inch desk monitor.
  {
    const station=deck(3,'Robot programming desk'),height=.745
    desk(station,2.21,.973,height)
    seat(station,.081,.813,.13)
    laptop(station,.055,height,.052,.08,3)
    file(station,-.67,height,.103,.16)
    box(station,frame,.411,height+.003,.128,.243,.006,.219)
    contact(station,.411,.147,.1,.134,true,height+.007)
    for(const x of [-.52,.52])contact(station,x,-.351,.245,.265,false,height+.001)
    pod(station,grey,.411,height+.022,.147,.062,.038,.103)
    for(const s of [-1,1]){
      pod(station,grey,s*.88,height+.095,-.159,.116,.19,.103)
      cyl(station,black,s*.88,height+.079,-.102,.041,.013).rotation.x=1.57
    }
    for(const x of [-.52,.52]){
      box(station,frame,x,(height+1.68)/2,-.432,.061,1.68-height,.052)
      box(station,alloy,x,height+.009,-.372,.162,.018,.215)
    }
    box(station,grey,0,1.58,-.42,1.153,.132,.054)
    box(station,black,0,1.607,-.374,1.934,1.102,.074)
    box(station,grey,0,1.053,-.357,.395,.018,.041)
    box(station,accent,.871,1.073,-.335,.031,.006,.002)
    const panel=obj(station,new T.PlaneGeometry(1.882,1.0586),art[3],0,1.607,-.335)
    panel.name='Weld simulation display'
    screens.push(panel)
    label(station,0,height-.024,.489,.248,'03B / ROBOT SIM')
    yield
  }
  const room=deck(4,'Project review desk')
  for(const x of [-.864,0,.864]){
    seat(room,x,-1.026,Math.PI-x*.066)
    seat(room,x,1.082,x*.128)
  }
  desk(room,2.82,1.27,.756)
  box(room,frame,0,.758,-.061,2.32,.004,.71)
  for(const [i,x] of [-.73,0,.73].entries()){
    contact(room,x,-.087,.748,.538,false,.761)
    pod(room,alloy,x,.777,-.087,.598,.034,.426)
    box(room,black,x,.797,-.087,.582,.007,.41)
    const labelMap=texture(256,64,c=>{
      c.fillStyle='#193040';c.fillRect(0,0,256,64)
      c.fillStyle='#bce9ee';c.font='bold 28px monospace';c.fillText(['A / RIG','B / COMPACT','C / MEDIUM'][i],14,43)
    })
    obj(room,new T.PlaneGeometry(.256,.064),new T.MeshBasicMaterial({map:labelMap}),x,.762,.197).rotation.x=-Math.PI/2
  }
  laptop(room,1.136,.756,.444,-.29,4)
  file(room,-1.096,.756,.415,.08)
  file(room,.372,.756,.433,-.14)
  for(const s of [-1,1]){
    contact(room,s*.731,.474,.17,.17,true,.757)
    cyl(room,grey,s*.731,.76,.474,.053,.008)
    cyl(room,paper,s*.731,.817,.474,.038,.109)
    obj(room,new T.TorusGeometry(.024,.005,8,22),paper,s*.776,.818,.474)
    cyl(room,0x604235,s*.731,.872,.474,.034,.003)
  }
  compact(parent)
  return {monitors:screens,processSheet}
}
