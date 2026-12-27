import {clipOrder,clampShift,clearance} from './manufacturing'
import * as T from 'three'
import {box,group,shaft,tube,bolts,side,P,decal,lamp} from '../workshop'
import {industrialFinish} from './photometry'
import {finishGeometry} from './productFinish'

// Share the factory's roughness map, but keep machine finishes independent of
// the product's paint and the glass surfaces of the office.
export function processFinishes(plant){
  const m={
    rough:plant?.alloy?.roughnessMap,iron:P(0x465565,.73,.43),alloy:P(0xadbdc9,.82,.35),
    base:P(0x46586b,.43,.38),graphite:P(0x212d39,.52,.41),lathe:P(0xe1e8ee,.87,.22),
    amber:P(0xf4a522,.4,.31),orange:P(0xf48526,.27,.32),caution:P(0xeab145,.4,.41),
    paint:P(0x316365,.35,.34),shell:P(0xd7e0e3,.36,.33),copper:P(0xd69c62,.7,.31),
    carbon:P(0x141d25,.34,.5),rubber:P(0x101720,.07,.68),cable:P(0x171e25,.18,.56),
    glass:P(0x233d4b,.47,.18),led:lamp(0xcaf2ff,1.7),green:lamp(0x7cead2),glow:lamp(0xffad42,1.4)
  }
  industrialFinish(m,true)
  return m
}

export const stockScale=r=>Math.min(2.89/Math.max(r.L,r.W),1.66/Math.min(r.L,r.W))
// The same profile and bore transform drives the clamp locations, cutting
// paths, and miniature travelers. Use a bright machined edge on raw stock.
export function plateBlank(r,k=stockScale(r)){
  const h=r.thick*k
  const xy=([x,y])=>r.W>r.L?[(y-r.W/2)*k,(r.L/2-x)*k]:[(x-r.L/2)*k,(y-r.W/2)*k]
  const coords=r.outline.map(xy)
  const profile=new T.Shape(coords.map(pt=>new T.Vector2(...pt)))
  const bores=r.row.holes.map(a=>{
    const [x,y]=xy(a),rad=a[2]*k,hole=new T.Path()
    hole.absarc(x,y,rad,0,Math.PI*2,true);profile.holes.push(hole)
    return [x,-y,rad]
  })
  const bevel=Math.min(.005,h*.12,...bores.map(b=>b[2]*.15))
  const geometry=new T.ExtrudeGeometry(profile,{depth:h-2*bevel,curveSegments:32,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3})
  geometry.translate(0,0,bevel)
  geometry.clearGroups()
  finishGeometry(geometry,'blasted')
  const {normal,color,finish}=geometry.attributes,tint=new T.Color(0xc5d0db)
  for(let i=0;i<normal.count;i++){
    if(Math.abs(normal.getZ(i))>.92)continue
    color.setXYZ(i,tint.r,tint.g,tint.b)
    finish.setXY(i,.23,.82)
  }
  // Product R&D finishes sample the original millimetre space.
  geometry.scale(1/k,1/k,1/k)
  return {geometry,k,h,xy,coords,bores}
}

// Search along each sloping edge for a contact pad that rests on solid
// stock. The foot sits inboard, the cylinder and its flange stay outboard.
export function clampSites(coords,bores){
  const border=coords.map(([x,y])=>[x,-y])
  const length=Math.max(...border.map(a=>a[0]))-Math.min(...border.map(a=>a[0]))
  const center=length/2+Math.min(...border.map(a=>a[0]))
  return side.flatMap(s=>side.map(sign=>{
    let best
    for(let n=0;n<=32;n++){
      const x=center+s*length*(.12+n*.008)
      const hits=[]
      border.forEach(([ax,az],i)=>{
        const [bx,bz]=border[(i+1)%border.length]
        if((ax<x)===(bx<x))return
        const z=az+(x-ax)*(bz-az)/(bx-ax)
        hits.push({z,slope:(bz-az)/(bx-ax),margin:Math.min(Math.abs(ax-x),Math.abs(bx-x))})
      })
      if(hits.length<2)continue
      const {z,slope,margin}=hits.sort((a,b)=>sign*(b.z-a.z))[0]
      const nz=sign/Math.hypot(1,slope),nx=-nz*slope
      const footX=x-.098*nx,footZ=z-.098*nz
      const mountX=x+.154*nx,mountZ=z+.154*nz
      const clearance=Math.min(...bores.map(([a,b,r])=>Math.hypot(footX-a,footZ-b)-r))
      const penalty=Math.max(0,.085-clearance,.092-margin,Math.abs(mountZ)-1.057,Math.abs(mountX)-1.73,
        .21-Math.abs(z-hits[1].z),.22-(mountX-center)*s)
      const cost=penalty*50+Math.abs(x-center-s*length*.246)
      if(!best||cost<best.cost)best={x:mountX,z:mountZ,yaw:Math.atan2(nx,nz),sign,s,cost}
    }
    return best
  }))
}

function clamp(parent,m,index,compact){
  const jaw=group(parent),body=group(jaw),swing=group(jaw)
  jaw.name='Fixture clamp '+index
  swing.name='Swing arm '+index
  box(body,m.iron,0,.017,0,.328,.034,.254,.009)
  box(body,m.paint,0,.059,0,.316,.061,.246,.015)
  for(const x of side)for(const z of side){
    shaft(body,m.carbon,.123*x,.091,.089*z,.022,.005)
    shaft(body,m.lathe,.123*x,.098,.089*z,.016,.012,'y',true)
  }
  for(const [y,r,h,mat] of [[.098,.112,.04,m.paint],[.146,.096,.082,m.paint],[.183,.099,.009,m.alloy],[.193,.09,.011,m.iron],[.201,.073,.009,m.rubber]])shaft(body,mat,0,y,0,r,h)
  bolts(body,m.alloy,0,.201,0,.081,8,.0065)
  for(const x of side){
    shaft(body,m.copper,x*.098,.126,.022,.02,.045,'x',true)
    tube(body,m.cable,[[x*.119,.126,.022],[x*.152,.122,.025],[x*.153,.071,.087],[x*.119,.046,.151],[x*.057,.026,.15],[x*.054,.016,.125]],.009,16)
  }
  // Raise first, then swing. The pressure screw, pad and locknut all travel
  // with the arm, leaving the locating pin fixed in the bore.
  const ram=shaft(jaw,m.lathe,0,0,0,.058,1)
  box(swing,m.amber,0,0,-.121,.137,.068,.273,.012)
  shaft(swing,m.amber,0,0,0,.079,.068)
  shaft(swing,m.amber,0,0,-.253,.067,.068)
  box(swing,m.caution,0,.036,-.135,.082,.011,.105,.005)
  shaft(swing,m.carbon,0,.037,0,.05,.009)
  shaft(swing,m.lathe,0,.05,0,.039,.021,'y',true)
  shaft(swing,m.iron,0,.062,0,.017,.006,'y',true)
  for(const [y,r,h,mat,hex] of [[.021,.025,.134,m.iron],[.049,.04,.026,m.lathe,true],[.081,.014,.019,m.carbon,true],[-.049,.042,.026,m.alloy,true],[-.096,.023,.092,m.lathe],[-.145,.039,.022,m.iron],[-.16,.054,.013,m.alloy],[-.173,.053,.013,m.carbon]]){
    shaft(swing,mat,0,y,-.252,r,h,'y',hex)
  }
  for(let j=0;j<7;j++)shaft(swing,m.iron,0,-.069-j*.008,-.252,.025,.003)
  const signal=shaft(jaw,m.green,0,.147,.097,.011,.013,'z')
  compact(body);compact(swing)
  return {jaw,swing,fit(site){
    jaw.position.set(site.x,.526,site.z);jaw.rotation.y=site.yaw
  },move(h,open){
    swing.position.y=.1795+h+.057*T.MathUtils.smoothstep(open,0,.34)
    swing.rotation.y=(index===0||index===3?1:-1)*1.54*T.MathUtils.smoothstep(open,.29,1)
    ram.scale.y=Math.max(.006,swing.position.y-.209)
    ram.position.y=.175+ram.scale.y/2
    signal.material=open<.015?m.green:m.glow
  }}
}

export function toolingTable(bench,m,compact,contact){
  const bed=group(bench)
  bed.name='Slotted tooling table'
  contact(bed,0,0,5.0,3.22,false,.011)
  box(bed,m.carbon,0,.117,0,3.75,.178,2.295,.031)
  box(bed,m.base,0,.269,0,3.94,.29,2.46,.038)
  box(bed,m.graphite,0,.405,0,3.96,.045,2.48,.011)
  box(bed,m.iron,0,.454,0,3.9,.067,2.43,.009)
  // Freestanding milled lands, recessed channel bottoms and counterbores.
  for(let i=-9;i<=9;i++){
    const x=i*.202
    box(bed,m.alloy,x,.505,0,.18,.042,2.413,.004)
    if(i<9)box(bed,m.carbon,x+.101,.486,0,.022,.004,2.41)
    for(const z of side)for(let j=0;j<2;j++){
      const a=z*(1.112-j*.197)
      shaft(bed,m.iron,x,.526,a,.031,.002)
      shaft(bed,m.carbon,x,.527,a,.021,.002)
      if(!j)shaft(bed,m.alloy,x,.529,a,.014,.004,'y',true)
    }
  }
  for(const sign of side){
    for(let i=-2;i<=2;i++){
      const x=i*.751
      box(bed,m.graphite,x,.26,sign*1.228,.722,.206,.017,.006)
      box(bed,m.iron,x,.26,sign*1.24,.688,.184,.014,.005)
      for(const a of side)for(const b of side)shaft(bed,m.lathe,x+a*.304,.26+b*.067,sign*1.251,.012,.014,'z',true)
      if(i)for(let j=-2;j<=2;j++)box(bed,m.carbon,x,.26+j*.025,sign*1.25,.462,.012,.006)
    }
    box(bed,m.caution,0,.374,sign*1.235,3.8,.014,.01)
    box(bed,m.iron,sign*1.96,.26,0,.036,.21,2.16)
    for(let j=-7;j<=7;j++)shaft(bed,m.alloy,sign*1.98,.266,j*.139,.021,.018,'x',true)
    for(let i=-80;i<=80;i++)box(bed,i%10?m.graphite:m.amber,i*.022,.528,sign*1.184,.004,.003,i%10?.024:.04)
  }
  decal(bed,'F X    /    0 4',0,.259,1.25,.437,.088,'#dde5e7','front','#192833')
  compact(bed)
  const guides=group(bench)
  const jaws=Array.from({length:4},(_,j)=>clamp(guides,m,j,compact))
  const pins=[0,1].map(i=>{
    const pin=group(guides)
    pin.name='Datum pin '+(i+1)
    for(const [y,rad,height,mat] of [[-.008,.98,.019,m.lathe],[.009,.91,.021,m.copper],[.025,.863,.013,m.alloy],[.032,.696,.005,m.iron],[.036,.612,.006,m.lathe],[.041,.271,.005,m.graphite]])shaft(pin,mat,0,y,0,rad,height)
    shaft(pin,m.iron,0,.044,0,.21,.004,'y',true)
    const shank=shaft(guides,m.iron,0,0,0,1,1)
    return {pin,shank}
  })
  const fences=Array.from({length:3},()=>{
    const support=group(guides)
    box(support,m.iron,0,.043,0,.136,.086,.093,.008)
    box(support,m.lathe,0,.057,-.045,.128,.054,.009)
    shaft(support,m.graphite,0,.092,0,.029,.017,'y',true)
    return support
  })
  const cyan=new T.MeshBasicMaterial({color:0x65ffe0,side:T.DoubleSide})
  const alert=new T.MeshBasicMaterial({color:0xff7542,side:T.DoubleSide})
  const markers=jaws.map(({swing},i)=>{
    const ring=new T.Mesh(new T.RingGeometry(.167,.181,48),cyan)
    ring.rotation.x=-Math.PI/2
    ring.position.set(0,.075,-.112)
    swing.add(ring)
    const badge=decal(swing,String(i+1),0,.044,-.131,.095,.111,'#182837','floor','#ffdb79')
    const points=Array.from({length:48},(_,j)=>new T.Vector3(.18*Math.sin(j*Math.PI/24),0,.18*Math.cos(j*Math.PI/24)))
    const origin=new T.LineLoop(new T.BufferGeometry().setFromPoints(points),new T.LineDashedMaterial({color:0xc8e6f3,dashSize:.04,gapSize:.027}))
    origin.computeLineDistances()
    guides.add(origin)
    const pad=group(guides)
    shaft(pad,m.iron,0,0,0,.092,.035)
    shaft(pad,m.copper,0,.019,0,.081,.009)
    shaft(pad,m.lathe,0,.026,0,.061,.006)
    return {ring,origin,pad,badge}
  })
  let height=0,opening,previous
  return {jaws,guides,
    fit({coords,h,bores,k=1},edgeDatum=false,p={}){
      height=h
      const sites=clampSites(coords,bores)
      jaws.forEach((jaw,i)=>{
        const site=sites[i],dx=clampShift(p,i)*k*site.s
        const {x,z,yaw}=site
        jaw.fit({...site,x:x+dx,z:z-Math.tan(yaw)*dx})
        const {origin,pad,badge}=markers[i]
        badge.rotation.z=site.yaw
        origin.position.set(x,.537,z)
        pad.position.set(x-.2*Math.sin(yaw),.497,z-.2*Math.cos(yaw))
        pad.visible=i<3||!!p.support
      })
      if(edgeDatum)bores=[]
      pins.forEach(({pin,shank},i)=>{
        const bore=bores[i]
        pin.visible=shank.visible=!!bore
        if(!bore)return
        const [x,z,rad]=bore
        pin.position.set(x,.526+h,z);pin.scale.set(rad,1,rad)
        shank.position.set(x,.526+h/2,z);shank.scale.set(rad*.94,h,rad*.94)
      })
      const edges=coords.map(([x,y],i)=>{
        const [a,b]=coords[(i+1)%coords.length]
        return {x,z:-y,dx:a-x,dz:y-b,length:Math.hypot(a-x,b-y)}
      }).sort((a,b)=>b.length-a.length)
      const main=edges[0],end=edges.find(a=>Math.abs(main.dx*a.dz-main.dz*a.dx)>.65*main.length*a.length)
      const sign=Math.sign(edges.reduce((a,e)=>a+e.x*e.dz-e.z*e.dx,0))
      fences.forEach((node,i)=>{
        const edge=i===2?end:main
        node.visible=!!edge&&i<(bores.length===0?3:bores.length===1?1:0)
        if(!node.visible)return
        const nx=sign*edge.dz/edge.length,nz=-sign*edge.dx/edge.length
        const t=bores.length||i===2?.5:i?.61:.39
        node.rotation.y=Math.atan2(nx,nz)
        node.position.set(edge.x+t*edge.dx+nx*.05,.526,edge.z+t*edge.dz+nz*.05)
      })
    },
    move(clamped,time,instant,previewOpen,work){
      const goal=clamped?0:1
      const dt=previous==null?0:Math.abs(time-previous)
      if(previewOpen!=null)opening=previewOpen
      else if(instant||opening==null||dt>.45||!dt)opening=goal
      else opening+=Math.sign(goal-opening)*Math.min(Math.abs(goal-opening),dt*2.65)
      previous=time
      const p=work?.r.p
      jaws.forEach((jaw,i)=>{
        const {ring,origin,badge}=markers[i]
        badge.visible=!!work
        const warn=p&&clearance(p,i)<15
        ring.visible=!!work&&(i===work.selectedJaw||!!warn)
        ring.material=warn?alert:cyan
        origin.visible=!!work&&i===work.selectedJaw&&!!clampShift(p,i)
        jaw.move(height,work?.lockStep!=null?+(clipOrder(p).indexOf(i)>=work.lockStep):opening)
      })
    }}
}
