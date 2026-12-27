import * as T from 'three'
import {profiles} from './engineeringBatch'
import {edges,run,slab,stations} from './engineeringPlan'

const teal=0x36a9a3,oak=0xbe9063,steel=0x8497a1,graphite=0x162331,ivory=0xe6e8e4
const trim=0x3b5661,slate=0x324b55,brass=0xbf975d,ink=0x1d313b
const pi=Math.PI

// The small fittings are batched by finish. Keep the human-scale fittings
// independent of the scale of the physical demonstrators.
export function* furnishOffice({parent,finish,box,cyl,pod,link,glass,warm,ice,screen,texture,material}){
  const p=parent
  const {contact,tile,weave}=finish
  const band=(colour,a,b,y,h,d)=>run(box,p,colour,a,b,y,h,d)
  const name=(object,title)=>{object.name=title;object.userData.moving=true}
  // Anchor all floor finishes to the same metre grid. Never modify the unit
  // cube and cylinder UVs shared with the furniture and equipment.
  function floorCover(mesh){
    const g=mesh.geometry=mesh.geometry.clone()
    const {position,normal,uv}=g.attributes
    for(let i=0;i<position.count;i++){
      if(normal.getY(i)<.9)continue
      uv.setXY(i,mesh.position.x+mesh.scale.x*position.getX(i),-mesh.position.z-mesh.scale.z*position.getZ(i))
    }
    mesh.name=mesh.material===tile?'Office terrazzo':'Office carpet'
    return mesh
  }
  const rug=(mat,x,z,w,d)=>floorCover(box(p,mat,x,-.011,z,w,.022,d))
  const stripMat=c=>{
    const m=material(c).clone()
    m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1
    finish.owned.add(m)
    return m
  }
  const brassStrip=stripMat(brass),jointStrip=stripMat(0x96a1a5)
  const stripe=(a,b,mat=brassStrip)=>{
    const m=band(mat,a,b,.0035,.003,.034)
    m.castShadow=false
    return m
  }
  const textile=(i,tint)=>{
    const m=weave[i].clone();m.color.setHex(tint);return m
  }
  const blue=textile(1,0x6390a1),flax=textile(0,0xb8a78b),slateBlue=textile(2,0x536b79)
  const upholstery=textile(1,0x27746f)
  const top=slab(p,material(0xadb6b7),-.014,.11)
  name(top,'Stepped cutaway slab')
  edges((a,b,length,at)=>{
    if(a[1]===7&&b[1]===7){
      for(const [u,v] of [[-8,-6.95],[-5.51,.41],[2.18,8]]){
        band(glass,[u,7],[v,7],1.32,2.64,.041)
        band(trim,[u,7],[v,7],.041,.082,.085)
        for(let x=u;x<v;x+=1.48)box(p,trim,x,1.32,7,.054,2.64,.064)
        box(p,trim,v,1.32,7,.054,2.64,.064)
      }
      band(trim,a,b,2.64,.07,.095)
      return
    }
    const cut=b[0]<a[0]
    const high=cut?.69:3.4
    band(steel,a,b,-.091,.17,.24)
    band(ink,a,b,-.38,.31,.21)
    band(steel,a,b,-.575,.061,.26)
    band(graphite,a,b,.08,.16,.118)
    band(glass,a,b,high*.5,high,.053)
    band(trim,a,b,high,.095,.135)
    if(!cut)band(warm,at(0,.073),at(1,.073),high-.067,.025,.022)
    const n=Math.ceil(length/1.6)
    for(let j=0;j<n;j++){
      const [x,z]=at(j/n)
      const width=j===0?.21:.067
      box(p,trim,x,high/2,z,width,high,width)
    }
  })
  // Large terrazzo circulation spine, with join lines broken by carpet,
  // raised access flooring and the timber inset around the review area.
  rug(tile,0,1.3,51.8,2.36)
  rug(tile,-7.75,-3.74,2.55,7.52)
  // End at the lift threshold. Adjacent finishes must not share any
  // horizontal area at the same height, even underneath furniture.
  rug(tile,4.47,-4.70,2.25,9.40)
  for(let j=-17;j<=17;j++){
    const x=j*1.5
    if(x< -6.3||x>3.4){
      const seam=box(p,jointStrip,x,.0025,1.3,.024,.002,2.36)
      seam.castShadow=false
    }
  }
  for(const z of [.12,2.48]){
    stripe([-25.94,z],[-6.6,z]);stripe([3.36,z],[25.94,z])
  }
  // Return around the corner of the project room at (-11.98,-7.66).
  rug(weave[0],-17.405,-9.1525,10.85,2.985)
  rug(weave[0],-16.56,-3.8475,12.54,7.625)
  rug(weave[0],-24.31,-3.81,2.95,7.55)
  rug(flax,-17.15,4.985,17.43,4.72)
  rug(flax,-20.99,10.55,9.75,6.41)
  rug(weave[2],-12.42,10.58,7.36,6.31)
  const reviewCarpet=textile(1,0x828d95)
  rug(reviewCarpet,10.56,-4.49,9.58,8.69)
  rug(blue,20.4,-4.49,10.06,8.69)
  rug(weave[2],11.77,6.73,7.1,8.13)
  rug(slateBlue,19.18,6.72,7.65,8.14)
  rug(slateBlue,24.36,4.91,2.67,4.53)
  for(const [x,z,w,d] of [[-7.47,-10.86,8.96,5.97],[1.5,-11.68,8.85,4.54],[9.4,-11.46,6.8,4.6]])rug(weave[1],x,z,w,d)
  // Single mipmapped raised-floor grid overlay to avoid coplanar strip Z-fighting.
  const gridTex=texture(256,256,g=>{
    g.clearRect(0,0,256,256)
    g.strokeStyle='rgba(96,128,140,0.48)'
    g.lineWidth=8
    g.strokeRect(4,4,248,248)
  })
  gridTex.wrapS=gridTex.wrapT=T.RepeatWrapping
  gridTex.repeat.set(8.68,9.03)
  gridTex.minFilter=T.LinearMipmapLinearFilter
  gridTex.generateMipmaps=true
  gridTex.anisotropy=8
  const gridMat=new T.MeshStandardMaterial({
    map:gridTex,transparent:true,depthWrite:false,roughness:.85,metalness:.04,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  finish.owned.add(gridTex);finish.owned.add(gridMat)
  const raisedGrid=new T.Mesh(new T.PlaneGeometry(7.38,7.77),gridMat)
  raisedGrid.name='Raised floor grid'
  raisedGrid.rotation.x=-pi/2
  raisedGrid.position.set(19.23,.0035,6.72)
  raisedGrid.receiveShadow=true;raisedGrid.castShadow=false
  p.add(raisedGrid)
  for(const [x,z] of [[-9.39,.06],[-9.39,-7.7],[5.83,-8.7],[5.83,.1],[8.24,10.61],[-8.32,13.55],[-25.61,2.7],[25.57,2.54],[15.42,-8.6]]){
    box(p,0xbdc6c4,x,1.7,z,.48,3.4,.48)
    box(p,trim,x,.136,z,.51,.27,.51)
    box(p,graphite,x,3.365,z,.58,.112,.58)
    box(p,steel,x,3.447,z,.49,.057,.49)
  }
  yield
  // Clear framed partitions with two manifestation bands. Set out gaps for
  // doors in the plan itself so the corridors remain walkable.
  function partition(a,b,h=2.78){
    finish.partitions.push([a,b])
    const L=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.max(1,Math.round(L/1.52))
    band(glass,a,b,h/2,h,.048)
    for(const y of [.057,h-.045])band(graphite,a,b,y,.093,.089)
    for(const y of [1.09,1.17])band(0xb3ced0,a,b,y,.031,.057)
    for(let i=0;i<=n;i++)box(p,trim,a[0]+(b[0]-a[0])*i/n,h/2,a[1]+(b[1]-a[1])*i/n,.057,h,.057)
  }
  function battens(x,z,w,h=3.14){
    const n=Math.max(2,Math.round(w/.28))
    const bw=(w/n)*.64
    box(p,0x3a4950,x,h/2,z,w,h,.102)
    for(let i=0;i<n;i++){
      const s=box(p,oak,x-w/2+(i+.5)*w/n,h/2,z+.077,bw,h,.097)
      s.castShadow=false
    }
    box(p,warm,x,h-.074,z+.138,w,.024,.033)
  }
  function credenza(x,z,w,colour=slate){
    finish.partitions.push([[x-w/2,z+.32],[x+w/2,z+.32]])
    box(p,graphite,x,.079,z,w-.16,.15,.52)
    box(p,colour,x,.47,z,w,.732,.635)
    box(p,oak,x,.864,z,w+.043,.058,.687)
    const n=Math.round(w/.57)
    for(let j=0;j<n;j++){
      const X=x-w/2+(j+.5)*w/n
      box(p,colour,X,.478,z+.333,w/n-.021,.69,.036)
      box(p,steel,X,.723,z+.361,.15,.023,.025)
    }
    contact(p,x,z,w*1.31,1.54)
  }
  function media(x,z,i,w){
    box(p,ink,x,1.7,z,w+.54,3.4,.17)
    screen(p,x,2.012,z+.137,i,w)
    credenza(x,z+.335,w+.57)
    for(const s of [-1,1])box(p,warm,x+s*(w/2+.166),2.02,z+.096,.027,2.25,.016)
  }
  function binders(x,z,n,y=.9){
    for(let i=0;i<n;i++){
      const c=[0x667e8b,ivory,0x356562,ivory,brass][i%5],v=x+i*.079
      box(p,c,v,y+.157,z,.074,.314,.228)
      box(p,ink,v,y+.104,z+.117,.052,.022,.009)
    }
  }
  function stool(x,z,mat=upholstery){
    cyl(p,graphite,x,.04,z,.236,.07)
    cyl(p,steel,x,.303,z,.041,.534)
    cyl(p,mat,x,.571,z,.277,.112)
    contact(p,x,z,.87,.87,true)
  }
  function planter(x,z,r){
    cyl(p,0x465d62,x,.245,z,r*.85,.49)
    cyl(p,0x253837,x,.502,z,r*.82,.033)
    for(let j=0;j<13;j++){
      const t=j*2.4,dy=.4+r*((j%5)*.35+.5)
      const tip=[x+Math.cos(t)*r,dy+.51,z+Math.sin(t)*r]
      link(p,0x456357,[x,.51,z],tip,.024)
      const leaf=pod(p,[0x366958,0x628871,0x548373][j%3],tip[0],tip[1],tip[2],.15,.46,.052)
      leaf.rotation.set(.7,t+.95,.14,'YXZ')
    }
    contact(p,x,z,r*3.6,r*3.6,true)
  }
  // Two rows of suspended task lights and a felt canopy over the meeting table.
  // The attachment rods end at the cut plane of the removed ceiling.
  function pendant(x,z,w,angle=0){
    const axis=[Math.cos(angle),Math.sin(angle)]
    finish.pendants.push([-1,1].map(k=>[x+axis[0]*w*k*.44,z+axis[1]*w*k*.44]))
    for(const k of [-1,1])cyl(p,trim,x+axis[0]*w*k*.395,3.17,z+axis[1]*w*k*.395,.016,.538)
    box(p,trim,x,2.899,z,w,.075,.153).rotation.y=-angle
    box(p,warm,x,2.856,z,w-.041,.031,.146).rotation.y=-angle
    for(const side of [-1,1]){
      box(p,graphite,x-side*axis[1]*.077,2.877,z+side*axis[0]*.077,w,.052,.012).rotation.y=-angle
    }
    box(p,steel,x,2.935,z,w-.053,.016,.086).rotation.y=-angle
  }
  pendant(-21.29,-5.91,5.91)
  pendant(-20.16,11.05,5.84)
  pendant(18.26,-4.81,5.74,pi/2)
  pendant(22.75,-4.81,5.74,pi/2)
  pendant(11.81,6.16,5.85)
  pendant(-7.53,-10.56,3.96)
  // North: meeting suite, real lift lobby and a return stair with landings.
  partition([-11.98,-10.96],[-11.98,-7.66])
  partition([-11.98,-7.66],[-5.24,-7.66])
  partition([-3.95,-7.66],[-3.12,-7.66])
  partition([-3.12,-7.66],[-3.12,-13.97])
  media(-7.54,-13.68,4,2.17)
  for(const s of [-1,1])battens(-7.54+s*3.24,-13.68,1.25)
  box(p,slate,1.24,1.73,-12.04,8.52,3.46,3.89)
  box(p,0xa5b0ae,1.24,3.47,-12.04,8.6,.068,3.88)
  battens(1.25,-10.06,8.44,3.4)
  for(let i=0;i<3;i++){
    const x=-1.45+i*2.67
    box(p,graphite,x,1.37,-9.87,2,2.74,.24)
    for(const side of [-1,1])box(p,steel,x+.402*side,1.18,-9.725,.796,2.36,.074)
    box(p,ink,x,2.541,-9.735,.54,.184,.04)
    box(p,i===1?ice:warm,x,2.54,-9.71,.189,.063,.015)
    box(p,ivory,x+.924,1.14,-9.711,.095,.243,.037)
    box(p,steel,x,.02,-9.635,1.81,.04,.21)
    contact(p,x,-9.54,2.59,.96)
  }
  const floorTag=texture(256,128,g=>{
    g.fillStyle='#192e36';g.fillRect(0,0,256,128)
    g.font='bold 88px sans-serif';g.fillStyle='#dfd7b5';g.fillText('12F',38,96)
  })
  const badge=new T.Mesh(new T.PlaneGeometry(1.34,.67),new T.MeshBasicMaterial({map:floorTag,toneMapped:false}))
  badge.position.set(5.97,2.13,-9.42);name(badge,'Lift lobby');p.add(badge)
  box(p,slate,6.05,1.69,-11.75,1.31,3.38,4.52)
  box(p,ivory,9.72,1.685,-13.72,6.27,3.37,.23)
  box(p,ivory,12.54,1.68,-11.38,.275,3.36,4.68)
  box(p,slate,11.59,1.69,-11.57,1.53,.19,3.79)
  for(const s of [-1,1]){
    const z=-11.57+s*.91
    for(let j=0;j<11;j++)box(p,0x9ba6a6,7.67+j*.3,1.7+s*(j-10)*.158,z,.305,.183,1.72)
    for(const dz of [-.83,.83]){
      link(p,trim,[7.66,2.62-s*1.58,z+dz],[10.8,2.62,z+dz],.053)
      for(let i=0;i<4;i++)box(p,steel,7.67+i*.988,2.16+s*(i*3.3-10)*.158,z+dz,.036,1,.036)
    }
  }
  partition([8.6,-9.04],[12.55,-9.04])
  yield
  // West studio has a curved model apron, independent materials library,
  // sample shelving and an open aisle toward the CAM plotting room.
  media(-14.51,-10.68,0,1.88)
  battens(-17.67,-10.68,1.48)
  credenza(-21.07,-10.31,4.54,ivory);binders(-22.88,-10.23,13)
  for(let i=0;i<6;i++){
    box(p,[trim,brass,ivory][i%3],-20.84+i*.32,1.13,-10.39,.282,.45,.079).rotation.x=-.2
  }
  const [sx,sz]=stations[0]
  cyl(p,graphite,sx,.005,sz,2.91,.01)
  floorCover(cyl(p,flax,sx,.012,sz,2.86,.01))
  partition([-10.83,-6.41],[-10.83,-1.77])
  for(let i=0;i<3;i++){
    const x=-10.17
    box(p,oak,x,.86,-5.72+i*1.39,1.04,.065,1.24)
    box(p,slate,x,.392,-5.72+i*1.39,.92,.78,1.15)
    for(let j=0;j<4;j++)cyl(p,j%2?steel:slate,x,1.014,-6.09+i*1.39+j*.24,.109,.53).rotation.z=pi/2
  }
  credenza(-20.83,3.12,8.03)
  screen(p,-18.7,1.86,3.03,2,1.88)
  box(p,trim,-18.7,1.574,2.934,4.75,3.15,.108)
  binders(-24.49,3.16,17)
  partition([-16.1,2.77],[-13.41,2.77],2.15)
  partition([-25.96,2.77],[-24.17,2.77],2.15)
  partition([-8.32,4.49],[-8.32,9.59],2.46)
  for(let k=0;k<3;k++){
    const z=5.59+k*.99
    box(p,slate,-24.97,.49,z,.86,.96,.953)
    for(let j=0;j<6;j++){
      box(p,steel,-24.526,.164+j*.14,z,.048,.104,.884)
      box(p,graphite,-24.493,.17+j*.14,z,.02,.024,.33)
    }
    box(p,oak,-24.97,.987,z,.949,.05,.992)
  }
  planter(-24.68,12.69,.46)
  planter(-24.99,-7.39,.41)
  // A low bookcase and a five-slot rack for rolled drawings.
  credenza(-11.79,13.25,5.38,ivory)
  binders(-13.71,13.25,14)
  for(let i=0;i<5;i++){
    cyl(p,ivory,-10.86+i*.186,1.34,13.24,.086,.85+(i%3)*.16)
    cyl(p,0x9d8d7b,-10.86+i*.186,1.772+(i%3)*.08,13.24,.055,.01)
  }
  // East: a tooling office with a reference board for two A1 prints.
  partition([5.78,-8.65],[5.78,-2.49])
  partition([15.41,-8.69],[15.41,-1.69])
  partition([5.78,.06],[9.08,.06],1.6)
  partition([11.23,.06],[15.41,.06],1.6)
  // Quiet backing for the freestanding review display.
  box(p,ink,10.68,1.595,-8.66,3.91,3.19,.114)
  for(let j=-7;j<=7;j++){
    const s=box(p,slate,10.68+j*.255,1.595,-8.585,.215,3.19,.049)
    s.castShadow=false
  }
  credenza(10.68,-8.25,3.85)
  credenza(7.53,-8.47,2.12,ivory)
  binders(6.63,-8.43,9)
  // Sample trays in the tooling library, set back from the door.
  for(let j=0;j<3;j++){
    const x=7.62+j*.311
    box(p,slate,x,.979,-8.46,.284,.17,.396)
    box(p,ivory,x,.981,-8.259,.121,.051,.009)
    for(let n=0;n<4;n++)cyl(p,steel,x+(n%2-.5)*.099,1.065,-8.523+Math.floor(n/2)*.135,.039,.095)
  }
  credenza(13.91,-8.49,2.25)
  box(p,trim,13.91,1.823,-8.63,2.31,1.77,.14)
  box(p,steel,13.91,2.252,-8.543,2.036,.05,.038)
  for(const side of [-1,1]){
    const x=13.91+side*.486
    const map=texture(841,594,c=>{
      c.fillStyle='#ecefe7';c.fillRect(0,0,841,594)
      c.strokeStyle='#34454d';c.lineWidth=2;c.strokeRect(22,22,797,550)
      c.font='bold 28px monospace';c.fillStyle='#30414c'
      c.fillText(side<0?'DETAIL   /   SIDE':'DETAIL   /   PLATES',51,74)
      c.strokeRect(493,485,326,87);c.fillText('CAD       /     NTS',511,541)
      c.save();c.translate(59,119);c.scale(1.84,1.84)
      for(const [j,poly] of profiles(0).entries()){
        if(side<0&&j===1)continue
        c.strokeStyle=j?'#728894':'#334b54';c.lineWidth=1.4;c.beginPath()
        for(const [a,b] of poly)c.lineTo(a,b)
        c.closePath();c.stroke()
        if(j===0)for(const [a,b] of [[22,23],[373,21]]){
          c.beginPath();c.arc(a,b,6,0,2*pi);c.stroke()
        }
      }
      c.restore()
    })
    const drawing=new T.Mesh(new T.PlaneGeometry(.841,.594),new T.MeshBasicMaterial({map,toneMapped:false}))
    drawing.position.set(x,1.941,-8.554);p.add(drawing)
    for(const k of [-1,1])box(p,graphite,x+k*.34,2.225,-8.513,.062,.079,.024)
  }
  // Low document storage and a magnetic whiteboard sit behind the
  // offline station. The operator and equipment are modelled on screen.
  credenza(18.96,3.06,6.62)
  binders(16.14,3.08,10)
  binders(20.69,3.08,14)
  box(p,trim,18.97,1.272,2.88,6.68,2.54,.112)
  box(p,steel,18.14,1.696,2.977,2.416,1.234,.049)
  box(p,0xcad7d7,18.14,1.696,3.006,2.368,1.186,.012)
  box(p,steel,18.14,1.094,3.063,2.27,.026,.11)
  for(const x of [17.66,18.44])box(p,trim,x,1.729,3.015,.005,1.017,.004)
  for(let i=0;i<3;i++){
    for(let j=0;j<4-i;j++){
      const x=17.326+i*.788+(j%2)*.193,z=3.021
      const y=2.062-Math.floor(j/2)*.184
      box(p,[0xf2c873,0x79beae,0x98b4d4][i],x,y,z,.131,.11,.004)
      box(p,trim,x,y+.017,z+.003,.097,.006,.002)
    }
  }
  for(let j=0;j<3;j++)cyl(p,j?ink:teal,17.34+j*.177,1.123,3.075,.012,.147).rotation.z=pi/2
  screen(p,20.91,1.706,3.02,3,1.19)
  partition([15.42,4],[15.42,8.4],2.64)
  partition([22.97,4.7],[22.97,8.83],2.64)
  credenza(11.96,3.12,6.21)
  binders(9.66,3.17,10)
  planter(24.36,5.61,.46)
  yield
  // The review forum has a fluted arc behind the
  // review table, with two banks of upholstered seats and a broad entry.
  const [cx,cz]=stations[4]
  const polar=(a,r)=>[cx+r*Math.sin(a),cz-r*Math.cos(a)]
  const forum=cyl(p,oak,cx,.007,cz,4.81,.012)
  name(forum,'Review forum')
  cyl(p,trim,cx,.015,cz,4.64,.011)
  floorCover(cyl(p,slateBlue,cx,.023,cz,4.57,.011))
  media(cx,cz-4.54,4,2.17)
  for(const s of [-1,1]){
    for(let j=0;j<13;j++){
      const a=s*(.536+j*.087),b=a+s*.087
      const start=polar(a,4.64),end=polar(b,4.64)
      band(j<5?slate:glass,start,end,1.48,2.95,.076)
      band(steel,start,end,2.94,.11,.142)
      band(warm,polar(a,4.55),polar(b,4.55),2.882,.035,.032)
      if(j<6){
        for(let k=0;k<2;k++){
          const angle=a+s*(k+.5)*.0435,[x,z]=polar(angle,4.555)
          const slat=box(p,oak,x,1.43,z,.115,2.855,.104)
          slat.rotation.y=-angle
          slat.castShadow=false
        }
      }else if(j%3===0)box(p,graphite,start[0],1.48,start[1],.082,2.97,.082)
    }
    for(let j=0;j<7;j++){
      const a=s*(1.045+j*.177),b=a+s*.177
      band(slate,polar(a,3.99),polar(b,3.99),.245,.418,.74)
      band(upholstery,polar(a,3.94),polar(b,3.94),.502,.131,.71)
      band(upholstery,polar(a,4.29),polar(b,4.29),.74,.61,.165)
      band(oak,polar(a,4.29),polar(b,4.29),1.063,.045,.165)
    }
  }
  yield
  // Recessed directory and ticket shelf at the lift arrival, leaving the
  // west and east bypasses clear on either side of the forum.
  const guide=texture(1024,208,g=>{
    g.fillStyle='#18303d';g.fillRect(0,0,1024,208)
    g.fillStyle='#d5ba87';g.fillRect(24,29,6,150)
    g.font='500 38px sans-serif';g.fillStyle='#eff1ed'
    g.fillText('01   PRODUCT R&D        02   PROCESS & TOOLING',56,82)
    g.fillText('03A  NESTING / CAM    03B  AUTOMATION    04   PM',56,159)
  })
  const directory=new T.Mesh(new T.PlaneGeometry(3.8,.772),new T.MeshBasicMaterial({map:guide,toneMapped:false}))
  directory.position.set(1.27,1.36,-6.89);p.add(directory)
  box(p,slate,1.27,1.36,-6.99,3.9,.893,.167)
  box(p,oak,1.27,.909,-6.8,3.95,.076,.577)
  box(p,trim,1.27,.435,-7,3.69,.87,.324)
  contact(p,1.27,-7,5.48,1.3)
  planter(-2.42,-6.95,.408)
  // Coffee counter overlooking a recessed timber sky terrace. The parapet
  // follows the open edge instead of enclosing the entire foreground.
  const deckTex=texture(512,512,g=>{
    g.fillStyle='#c4a27b';g.fillRect(0,0,512,512)
    const rows=8,h=512/rows
    for(let r=0;r<rows;r++){
      g.fillStyle=r%2?'#bf9c75':'#c9a984'
      g.fillRect(0,r*h,512,h)
      g.fillStyle='rgba(88,60,38,0.28)'
      g.fillRect(0,r*h,512,3)
      g.fillStyle='rgba(240,224,200,0.14)'
      g.fillRect(0,r*h+3,512,2)
    }
  })
  deckTex.wrapS=deckTex.wrapT=T.RepeatWrapping
  deckTex.repeat.set(4,3)
  deckTex.minFilter=T.LinearMipmapLinearFilter
  deckTex.generateMipmaps=true
  deckTex.anisotropy=8
  const deckMat=new T.MeshStandardMaterial({map:deckTex,roughness:.48,metalness:.025})
  finish.owned.add(deckTex);finish.owned.add(deckMat)
  box(p,deckMat,0,-.064,8.767,15.94,.121,3.608)
  box(p,graphite,0,-.25,8.72,16.1,.23,3.8)
  box(p,steel,0,-.184,10.59,16.17,.084,.106)
  partition([-7.97,10.49],[7.97,10.49],1.12)
  for(let i=0;i<2;i++){
    const x=-4.7+3.17*i
    pod(p,slate,x,.444,9.8,3.11,.849,.68)
    pod(p,oak,x,.924,9.8,3.15,.093,.763)
    for(const s of [-.97,0,.97])stool(x+s,8.92)
  }
  // Built-in coffee machine, sink, shelving and cups.
  credenza(5.54,4.32,4.31,trim)
  for(const y of [1.63,2.09])box(p,oak,5.45,y,4.28,4.12,.067,.43)
  box(p,slate,5.45,1.492,4.12,4.16,1.48,.062)
  for(let i=0;i<7;i++)cyl(p,i%2?ivory:teal,4.93+i*.22,1.759,4.34,.066,.17)
  pod(p,graphite,4.07,1.19,4.38,.73,.569,.409)
  box(p,steel,4.07,1.33,4.586,.56,.158,.015)
  box(p,ice,4.07,1.327,4.597,.143,.056,.01)
  box(p,steel,6.21,.912,4.37,.8,.033,.39)
  for(const x of [3.32,6.18]){
    cyl(p,slate,x,.252,8.37,.125,.52)
    cyl(p,oak,x,.559,8.37,.659,.083)
    for(const s of [-1,1]){
      pod(p,upholstery,x+s*.94,.382,8.37,.624,.64,.783)
      pod(p,upholstery,x+s*1.204,.798,8.37,.135,.46,.791)
    }
  }
  planter(1,9.73,.45);planter(-7.21,8.34,.41)
  // A waiting nook and a high collaboration bench along the gallery.
  for(const x of [-4.21,-1.86]){
    pod(p,trim,x,.23,6.087,2.29,.401,.781)
    pod(p,0xb5844d,x,.492,6.087,2.29,.152,.749)
    pod(p,0xa36c42,x,.752,6.402,2.29,.652,.15)
    contact(p,x,6.124,3.04,1.67)
  }
  for(const x of [-3.51,-2.45]){
    cyl(p,graphite,x,.226,5.12,.087,.438)
    cyl(p,oak,x,.471,5.12,.439,.059)
  }
  box(p,oak,-12.32,1.054,7.72,4.13,.088,1.17)
  for(const s of [-1,1])box(p,trim,-12.32+1.73*s,.524,7.72,.147,1.046,1.01)
  for(let j=0;j<3;j++){
    stool(-13.63+j*1.27,8.62,slate)
    box(p,ivory,-13.59+j*1.27,1.104,7.62,.76,.012,.529).rotation.y=j*.15
  }
  yield
}
