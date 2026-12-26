import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {finishGeometry,finishFor} from './productFinish.js'

const tau=Math.PI*2

// Revolve a cross-section around Y. Each land has its own normals and finish,
// so a narrow polished bevel catches the light without smoothing the shoulder.
function turned(palette,path,stock,n){
  const p=[],norm=[],uv=[],color=[],response=[],index=[]
  const circle=Array.from({length:n+1},(_,i)=>[Math.sin(i*tau/n),Math.cos(i*tau/n)])
  for(let j=1;j<path.length;j++){
    const [r0,y0]=path[j-1],[r1,y1,kind=stock]=path[j]
    const dr=r1-r0,dy=y1-y0,len=Math.hypot(dr,dy)
    if(!len||(!r0&&!r1))continue
    const {color:{r:red,g:green,b:blue},roughness:r,metalness:m}=palette[kind]
    for(let i=0;i<=n;i++){
      const k=p.length/3,[x,z]=circle[i]
      p.push(x*r0,y0,z*r0,x*r1,y1,z*r1)
      norm.push(x*dy/len,-dr/len,z*dy/len,x*dy/len,-dr/len,z*dy/len)
      uv.push(i/n,0,i/n,1)
      color.push(red,green,blue,red,green,blue);response.push(r,m,r,m)
      if(i<n){
        if(r0)index.push(k,k+2,k+1)
        if(r1)index.push(k+2,k+3,k+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  for(const [key,values,stride] of [['position',p,3],['normal',norm,3],['uv',uv,2],['color',color,3],['finish',response,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(values,stride))
  g.setIndex(index)
  return g
}

function body(palette){
  const pieces=[]
  const add=(g,kind,x,y,z)=>{
    if(kind)finishGeometry(g,kind,palette)
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    if(x||y||z)g.translate(x,y,z)
    pieces.push(g)
    return g
  }
  const box=(kind,w,h,d,x=0,y=0,z=0,r=0,segments=1)=>add(
    r?new RoundedBoxGeometry(w,h,d,segments,r):new T.BoxGeometry(w,h,d),kind,x,y,z)
  const disc=(kind,r,h,x,y,z,n=12)=>add(new T.CylinderGeometry(r,r,h,n),kind,x,y,z)
  const join=()=>pieces.length===1?pieces[0]:mergeGeometries(pieces)
  return {box,disc,join,add}
}

// Dimensions and bores come from the drawing. All detailing stays on the
// same pickable instance as its parent, including the flange and end caps.
function rotary(row,palette){
  const {id}=row,[d,h,bore=0]=row.dims,R=d/2,H=h/2,B=bore/2
  const {box,disc,join,add}=body(palette)
  const base=finishFor(row)
  const n=row.qty>=10?24:d>=560?64:40
  const cut=(path,kind=base,steps=n)=>add(turned(palette,path,kind,steps))
  const land=(inner,outer,y0,y1,kind,edge=kind,boreKind='gunmetal',fillet=5)=>{
    const a=Math.min(fillet,(y1-y0)*.22,(outer-inner)*.18)
    const r=inner?inner+a:0
    cut([[r,y0],[outer-a,y0],[outer,y0+a,edge],[outer,y1-a],[outer-a,y1,edge],[r,y1],
      [inner,y1-a,edge],[inner,y0+a,boreKind],[r,y0,edge]],kind)
  }
  const radial=(count,action)=>{
    for(let i=0;i<count;i++){
      const a=(i+.5)*tau/count
      action(a,Math.sin(a),Math.cos(a))
    }
  }
  const sockets=(count,pitch,r,y,sign,head=true)=>radial(count,(_a,x,z)=>{
    disc('recess',r,r*.16,pitch*x,y+sign*r*.05,pitch*z,12)
    if(head){
      disc('zinc',r*.78,r*.5,pitch*x,y+sign*r*.28,pitch*z,6)
      disc('gunmetal',r*.37,r*.08,pitch*x,y+sign*r*.54,pitch*z,6)
    }
  })
  const ribs=(count,inner,outer,span,width,kind,y=0)=>radial(count,(a)=>{
    box(kind,width,span,outer-inner,0,y,(outer+inner)/2,width*.19).rotateY(a)
  })
  const both=fn=>{for(const sign of [-1,1])fn(sign)}
  const band=(r0,r1,c,half,kind,edge=kind)=>land(r0,r1,c-half,c+half,kind,edge,kind)
  if(id==='DH-02'||id==='DH-08'){
    const motor=id==='DH-08',core=R*(motor?.78:.87)
    land(B,core,-H*.91,H*.91,base,base,'gunmetal',12)
    if(motor)ribs(20,core*.97,.982*R,H*1.21,R*.066,base)
    both(s=>{
      band(core*.98,R*.935,s*H*.635,H*.04,'frame')
      band(core*.98,R,s*H*.78,H*.105,base,'steel')
      band(core*.98,R*.934,s*H*.902,H*.017,'rubber')
      if(motor&&s>0){
        land(0,R*.852,.893*H,.938*H,base,'aluminium')
      }else band(B,R*.852,s*H*.945,H*.055,base,'aluminium')
      sockets(motor?8:16,R*.925,R*(motor?.055:.038),H*.885*s,s)
    })
    if(motor){
      // Hydraulic side ports and dark gasket seats along the casting.
      for(const y of [-.28*H,.28*H]){
        disc('frame',R*.21,R*.17,0,R*.87,-y,20).rotateX(Math.PI/2)
        disc('bronze',R*.175,R*.045,0,R*.97,-y,6).rotateX(Math.PI/2)
        disc('recess',R*.096,R*.012,0,R*.994,-y,18).rotateX(Math.PI/2)
      }
      band(0,.533*R,.94*H,.01*H,'recess')
      band(0,.48*R,.959*H,.011*H,'aluminium','chrome')
      band(0,.291*R,.976*H,.009*H,'gunmetal','steel')
      band(0,.207*R,.99*H,.01*H,'chrome')
      disc('recess',.11*R,1,0,H,0,6)
      sockets(6,R*.688,.051*R,H*.938,1)
    }
  }else if(id==='DH-05'||id==='DH-09'||id==='TR-10'||id==='LK-08'||id==='KB-04'||id==='KB-06'){
    const paint=id==='TR-10'||id==='LK-08'?'cast':base
    land(B,R,-H*.78,H*.78,paint,'steel','gunmetal',9)
    both(s=>{
      band(B,B+(R-B)*.57,H*.885*s,H*.115,'steel','chrome')
      band(B,B+(R-B)*.22,H*.978*s,H*.023,'bronze')
      sockets(d>720?16:8,B+(R-B)*.79,Math.min((R-B)*.11,H*.33),H*.78*s,s)
    })
  }else if(id==='SF-05'||id==='SF-07'||id==='UP-14'){
    const drum=id==='UP-14'
    const centre=B+(R-B)*.29
    land(B,centre,-H,H,'cast','chrome','bronze',8)
    band(centre*.98,R*.779,0,H*.43,base)
    const path=[[R*.78,-H],[R*.97,-H],[R,-.94*H,'steel']]
    if(drum){
      for(let i=0;i<12;i++)path.push([R*.968,(-.92+(i+.4)*.155)*H,'cast'],[R,(-.92+(i+1)*.155)*H,'steel'])
    }else path.push([R,-H*.68],[R*.845,-H*.39,'steel'],[R*.794,-H*.18,'wear'],[R*.788,0,'steel'],
      [R*.794,H*.18,'steel'],[R*.845,H*.39,'wear'],[R,H*.68,'steel'])
    cut([...path,[R,H*.94],[R*.97,H,'steel'],[R*.78,H],[R*.756,H*.92],[R*.756,-H*.92],[R*.78,-H]],'gunmetal')
    both(s=>ribs(8,centre*.99,R*.765,.25*H,R*.064,base,s*.54*H))
  }else if(id==='SF-09'||id==='TR-02'||id==='TR-03'){
    const a=R-B
    land(B,B+.29*a,-H,H,'steel','chrome','aluminium')
    land(B+.72*a,R,-H,H,'steel','chrome','gunmetal')
    band(B+.27*a,B+.74*a,0,H*.804,'recess')
    both(s=>{
      band(B+.36*a,B+.64*a,s*H*.847,H*.045,'bronze')
      if(d>1000)sockets(32,B+.856*a,.078*a,H*s,s,false)
    })
  }else if(id==='TR-12'||id==='TR-13'||id==='TR-08'){
    const track=id==='TR-08',hub=track?R*.425:R*.65
    land(B,hub,-H,H,'cast','steel','bronze')
    if(track){
      band(hub*.99,R*.95,0,H*.21,'frame')
      band(R*.79,R,0,H*.65,'cast','wear')
      both(s=>{
        ribs(12,hub*.98,R*.805,H*.245,R*.071,'frame',s*H*.327)
        band(R*.87,R*.98,s*H*.69,.04*H,'steel')
        sockets(8,R*.35,.032*R,s*H,s,false)
      })
    }else both(s=>{
      band(hub*.99,R*.855,H*.51*s,H*.288,'wear','steel')
      band(hub*.99,R,H*.78*s,H*.069,'gunmetal','steel')
      band(hub*.98,R*.76,H*.875*s,H*.026,'rubber')
    })
  }else if(id==='KB-11'){
    cut([[0,-H],[.27*R,-.88*H,'chrome'],[.55*R,-.47*H,'wear'],[R,-.21*H,'bronze'],[.87*R,.13*H],
      [.62*R,.21*H,'steel'],[.62*R,H*.89],[.53*R,H,'steel'],[0,H]],'cast')
  }else if(id==='KB-07'||id==='LK-06'||id==='KB-01'||id==='KB-02'||id==='DH-03'){
    const bucket=id==='KB-07',sleeve=id==='DH-03',jack=id==='LK-06'
    const a=R-B,length=Math.min(R*.35,H*.18)
    land(B,R-.35*a,-H,H,base,'aluminium','gunmetal',8)
    both(s=>{
      band(R-.38*a,R,s*(H-length/2),length/2,bucket?'wear':jack?'frame':'steel','chrome')
      band(R-.38*a,R-.14*a,s*(H-1.16*length),.102*length,'gunmetal')
      if(jack||sleeve)band(R-.38*a,R-.12*a,s*(H-1.52*length),.074*length,'bronze')
    })
    if(sleeve)ribs(12,R-.37*a,R-.1*a,H*1.4,R*.085,'cast')
    if(bucket)for(const sign of [-1,1])band(R-.38*a,R+.02*R,sign*.85*H,.048*H,'cast','steel')
  }else if(id==='KB-05'||id==='DH-06'){
    land(B,R*.984,-H,H,'rubber')
    band(R*.98,R,0,H*.22,'recess')
  }else if(id==='DH-11'||id==='WR-03'){
    land(B,R*.74,-H,H,'steel','chrome')
    cut([[R*.72,-H*.32],[R,-H*.32],[R,H*.32],[R*.72,H*.32],[R*.72,-H*.32]],'bronze',6)
    both(s=>{for(let i=0;i<4;i++)band(.73*R,R*.796,s*H*(.49+i*.12),H*.033,'gunmetal','steel')})
  }else if(!B&&h>d){
    const neck=Math.min(H*.22,R*.51)
    cut([[0,-H],[R*.81,-H],[.905*R,-H+.22*neck,'chrome'],[.905*R,-H+.72*neck,'steel'],
      [.858*R,-H+.75*neck,'gunmetal'],[.858*R,-H+.9*neck,'recess'],[R,-H+neck,'aluminium'],
      [R,H-neck],[.87*R,H-.91*neck,'chrome'],[.87*R,H-.63*neck,'gunmetal'],[.94*R,H-.59*neck,'steel'],
      [.94*R,H-.22*neck],[.82*R,H,'chrome'],[0,H,'aluminium']])
  }else{
    const seal=id==='LK-03'||id==='LK-09'||id==='LM-07'||id==='MM-07'||id==='UM-07'
    const a=Math.min(R*.06,(R-B)*.23,H*.18)
    land(B,R,-H,H,base,base==='rubber'?base:'chrome',seal?'bronze':'gunmetal',a)
    if(seal||id==='UP-15'||id==='SF-06'||id==='SF-08')
      both(s=>band(B,B+(R-B)*.4,s*(H-.2*a),.27*a,seal?'bronze':'steel','chrome'))
  }
  const g=join()
  if(row.axis==='x')g.rotateZ(-Math.PI/2)
  if(row.axis==='z')g.rotateX(Math.PI/2)
  return g
}

// The two service doors, catches and grilles are part of the enclosure.
// Mirroring the details keeps both sides readable while orbiting.
function housing(row,palette){
  const {id}=row,[w,h,d]=row.dims,X=w/2,Y=h/2,Z=d/2
  const {box,disc,join}=body(palette)
  const sides=[-1,1]
  if(id==='UP-03'){
    box('bodyPaint',w,h,d-70,0,0,0,172,4)
    box('frame',w-56,106,d-100,0,-Y+72,0,41)
    for(const s of sides){
      box('recess',1670,900,22,-149,17,s*(Z-32),11)
      box('gunmetal',1612,853,16,-149,17,s*(Z-17),7)
      for(let j=0;j<17;j++)box('recess',13,836,12,-895+93*j,17,s*(Z-7))
      box('gunmetal',302,920,27,871,14,s*(Z-33),12)
      box('bodyPaint',282,898,29,871,14,s*(Z-19),14)
      box('frame',54,147,12,799,41,s*(Z-6),6)
      box('steel',18,80,9,795,36,s*(Z-2),4)
      for(const k of sides){
        box('steel',26,109,31,1010,k*296,s*(Z-16),12)
        box('safety',80,24,19,880,k*381,s*(Z-12),6)
      }
      box('gunmetal',24,923,2720,s*(X-6),20,0,10)
      for(const k of sides){
        box('bodyPaint',23,897,1334,s*X,20,k*677,10)
        box('frame',20,64,192,s*(X+10),196,k*195,8)
        box('steel',17,15,139,s*(X+22),206,k*195,6)
        for(const y of [-244,244])box('gunmetal',25,107,29,s*(X+5),y,k*1285,9)
      }
    }
  }else if(id==='UP-02'){
    box('bodyPaint',w,h,d,0,0,0,237,5)
    // Repeat the three amber stripes and dark vents on the line's ballast.
    for(const s of sides){
      for(let j=0;j<3;j++){
        box('safety',76,398,16,0,0,0,4).rotateZ(-.4).translate(-266+180*j,-170,s*(Z+5))
      }
      for(const y of [365,477])box('frame',710,68,16,0,y,s*(Z+4),5)
      box('recess',51,93,278,-X+19,238,s*1280,23,2)
      box('lamp',37,56,218,-X+6,238,s*1280,15)
    }
  }else if(id==='UP-04'||id==='UP-11'){
    box('rubber',w-44,.47*h,d-44,0,-.24*h,0,h*.18)
    box(finishFor(row),w,.77*h,d,0,.115*h,0,h*.365,3)
    if(id==='UP-04'){
      for(const s of sides){
        box('frame',866,12,1600,494*s,Y-5,0,5)
        for(let i=0;i<15;i++)box('cast',805,11,48,494*s,Y,101*i-706,5)
        for(const k of sides)disc('steel',25,12,1055*s,Y,1054*k,6)
      }
    }else box('frame',w*.9,.33*h,82,0,-.24*h,Z-48,25)
  }else if(id==='UP-08'||id==='UP-09'){
    const front=id==='UP-08',span=front?d:w,depth=front?w:d
    box('glass',span-35,h-35,depth*.64,0,0,0,7)
    for(const s of sides){
      box('recess',34,h,depth,s*(span/2-17),0,0,7)
      box('recess',span-68,34,depth,0,s*(Y-17),0,7)
    }
    if(!front)box('frame',28,h-50,depth,-.16*span)
    const g=join()
    return front?g.rotateY(Math.PI/2):g
  }else if(id==='UP-13'){
    box('gunmetal',w*.91,h,d,-.045*w,0,0,31,2)
    box('safety',w*.18,h*.83,d*.89,.4*w,0,0,11)
    for(let j=0;j<6;j++)box('aluminium',9,h*.8,7,.47*w,0,-100+j*40)
  }else if(id==='UP-12'){
    box('blasted',w,h*.79,d,0,-.102*h,0,15)
    box('rubber',w-98,h*.17,d-47,0,.308*h,0)
    for(let j=0;j<24;j++)box('wear',26,9,d-70,j*57-655.5,Y-5)
  }else if(id==='TR-14'){
    box('cast',w*.88,h*.66,d)
    for(const s of sides){
      box('wear',w*.113,h,d*.93,s*.438*w)
      for(const k of sides)disc('steel',19,9,s*49,h*.365,k*151,6)
    }
  }else if(id==='DH-01'||id==='TR-01'||id==='TR-06'||id==='UP-01'||id==='UP-07'||id==='LK-01'||id==='LK-02'){
    const paint=finishFor(row)
    if(id==='DH-01'){
      box(paint,.72*w,h,d,-.14*w,0,0,27)
      for(const s of sides){
        box('cast',w*.31,h,d*.14,w*.327,0,s*d*.395,18)
        box('aluminium',16,h*.96,76,X-8,0,s*d*.39,6)
      }
    }else{
      const arm=id.startsWith('LK')
      box(paint,w,h*.83,d*.79,0,0,0,arm?62:38,2)
      for(const s of sides){
        box(paint,w*.982,h*.146,d,0,s*h*.427,0,16)
        const n=arm?4:7
        for(let j=0;j<n;j++)box(arm||id==='UP-07'?paint:'cast',w*.018,h*.746,d*.092,
          w*.824*(j/(n-1)-.5),0,s*d*.439)
        if(arm)for(const k of sides){
          disc('frame',Y*.96,d*.22,k*(X-Y*1.22),s*d*.39,0,28).rotateX(Math.PI/2)
          disc('steel',Y*.8,d*.16,k*(X-Y*1.22),s*d*.428,0,28).rotateX(Math.PI/2)
          disc('recess',Y*.62,d*.16,k*(X-Y*1.22),s*d*.435,0,28).rotateX(Math.PI/2)
        }
      }
    }
  }else return null
  return join()
}
export function engineeredShape(row,palette){
  if(row.shape==='box')return housing(row,palette)
  // Gears and cut plates keep their extruded outlines and through holes.
  if(row.shape==='shaft'&&!['TR-04','TR-07','DH-04'].includes(row.id))return rotary(row,palette)
  return null
}

// Use the toothed blank for the web, with a turned rim and a separate finish
// at the hub. The main slew ring receives the existing 36-bolt pattern.
export function toothedBlank(row,form,palette){
  const [d,h,t]=row.dims,R=d/2,H=h/2,B=t/2
  const sprocket=row.id==='TR-07',slew=row.id==='TR-04'
  const root=R-Math.min(d*.07,d*1.7/(row.teeth||(slew?72:sprocket?14:48)))
  const shoulder=Math.min(slew?B+170:sprocket?245:B+21,B+(root-B)*.64)
  // The cut web overlaps the shoulder, leaving the turned surface to
  // define the bore all the way through.
  const channel=new T.Path()
  channel.absarc(0,0,(B+shoulder)/2,0,tau,true)
  form.holes.push(channel)
  const count=slew?36:sprocket?7:18
  // Keep the lightening holes inside the web as the bore or tooth count changes.
  const radius=Math.min(slew?35:sprocket?52:19,(root-shoulder)*.36)
  const pitch=Math.min(root-radius-6,Math.max(shoulder+radius+6,slew?1335:sprocket?343:402))
  for(let j=0;j<count;j++){
    const a=tau*j/count,path=new T.Path()
    path.absarc(pitch*Math.cos(a),pitch*Math.sin(a),radius,0,tau,true)
    form.holes.push(path)
  }
  const {add,join}=body(palette)
  const half=sprocket?H*.285:H*.86
  const rim=new T.ExtrudeGeometry(form,{depth:half*2-5,curveSegments:10,bevelEnabled:true,
    bevelThickness:2.5,bevelSize:2.5,bevelSegments:1})
  add(rim.translate(0,0,2.5-half).rotateX(-Math.PI/2),finishFor(row))
  const bevel=sprocket?13:slew?6:5
  add(turned(palette,[[B+bevel,-H],[shoulder-bevel,-H],[shoulder,-H+bevel,'chrome'],
    [shoulder,H-bevel,'gunmetal'],[shoulder-bevel,H,'chrome'],[B+bevel,H],[B,H-bevel,'chrome'],
    [B,-H+bevel,'cast'],[B+bevel,-H,'chrome']],'steel',64))
  if(sprocket)for(const s of [-1,1]){
    const centre=H*.404*s
    add(turned(palette,[[234,centre-35],[269,centre-35],[276,centre-28,'steel'],[276,centre+28],
      [269,centre+35,'steel'],[234,centre+35],[234,centre-35]],'frame',48))
  }
  const g=join()
  return row.axis==='y'?g:g.rotateX(Math.PI/2)
}
