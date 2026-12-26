import {highBay} from './architectural'
import {roofServices} from './finishes'
import * as T from 'three'
import {decal,group,side,vec} from '../workshop'
import {stores} from './sitePlan'
import {structures,surfacing,random} from './siteKit'

const zinc=0x9b9fa7,edge=0xc0c3c4,beam=0x535a63,seal=0x313941,glass=0x26333d,warm=0xf4cf9c
const slope=.102
// Factory coordinates are unchanged at the equipment level. The exterior
// follows spans, logistics doors and crane heights instead of six equal rooms.
function span(k,x,z,w,d,h,r,monitor=true){
  const {box,slab,pane,glow}=k
  const rise=d*slope*.5
  for(const s of side){
    const middle=z+s*d/4,roof=h+rise/2,tilt=s*Math.atan(slope)
    box(0x737881,x,roof-.23,middle,w,.54,d*.503,0,tilt)
    // Wide sheets sit flush to avoid sub-pixel slits; analytical seams live in exteriorFinish.
    const n=Math.ceil(w/5.5),pitch=w/n
    for(let i=0;i<n;i++){
      const a=x-w/2+pitch*(i+.5)
      box([0x999ea5,0x92979f,0xa1a5ad,0x9a9da3][Math.floor(4*r())],a,roof+.075,middle,pitch+.01,.1,d*.502,0,tilt)
    }
    box(beam,x,h-.24,z+s*d/2,w,.73,.34)
    box(edge,x,h+.18,z+s*d/2,w,.22,.42)
    // Close each sloping gable with a stepped fascia beneath the roof.
    for(let i=0;i<d/2;i++){
      const dh=rise-(i+.5)*slope
      slab(0x777f87,x,h+dh*.5-.2,z+s*(i+.5),w-.19,dh+.35,1.01)
    }
  }
  if(!monitor){box(edge,x,h+rise+.21,z,w,.22,.77);return}
  const y=h+rise
  box(seal,x,y+.47,z,w-4,1.28,3.85)
  box(beam,x,y+1.16,z,w-3.8,.17,4.13)
  box(zinc,x,y+1.35,z,w-3.4,.25,4.31)
  for(let i=-w/2+3.2;i<w/2-3.1;i+=2.45){
    for(const s of side){
      pane(glass,x+i,y+.72,z+s*1.94,2.31,.66,.06)
      box(zinc,x+i-1.15,y+.71,z+s*1.98,.14,.78,.12)
      if(r()>.48)glow(r()>.4?0xad9b86:0x827768,x+i,y+.67,z+s*1.979,1.94,.28,.05)
    }
  }
}
function elevation(k,x,z,w,h,doors=[],sideAngle=0,plain=false,through=false){
  const {slab,pane,box,glow}=k
  const cos=Math.cos(sideAngle),sin=Math.sin(sideAngle)
  const lay=(fn,c,u,v,y,b,l,d)=>fn(c,x+u*cos+v*sin,y,z-u*sin+v*cos,b,l,d,sideAngle)
  const n=Math.ceil(w/1.65),b=w/n
  for(let i=0;i<n;i++){
    const a=(i+.5)*b-w*.5,open=doors.some(p=>Math.abs(a-p)<4.55)
    const lift=open?Math.min(6.1,h*.68):0
    lay(box,i%7===1?0x7f858c:0x757b83,a,0,(h+lift)*.5,b+.006,h-lift,.35)
    if(!open){
      lay(slab,0x535962,a,.13,1.36,b,2.72,.25)
      lay(slab,seal,a,.24,.31,b,.62,.26)
    }
    if(!plain&&Math.abs(a)<w/2-2.7){
      lay(pane,glass,a,.29,h*.75,b-.11,h*.112,.123)
      lay(box,seal,a,.356,h*.75,b,.074,.05)
      if((i*17)%23<10){
        lay(glow,i%3?0xc6b59d:0xebcca1,a,.371,h*.74,b*.87,.27,.04)
        lay(glow,0x817766,a,.372,h*.775,b*.87,.09,.04)
      }
    }
  }
  for(let i=-w/2+1;i<w/2;i+=13.5){
    if(doors.some(p=>Math.abs(i-p)<5))continue
    lay(box,beam,i,.39,h*.5,.28,h,.18)
    for(let j=1;j<h;j+=3.1)lay(box,edge,i,.41,j,.29,.079,.24)
  }
  lay(box,seal,0,.225,h-.25,w,.45,.39)
  for(const a of doors){
    const y=Math.min(6.1,h*.68)
    if(!through)lay(box,seal,a,-.07,y/2,9,y,.19)
    if(!through)for(let i=0;i<7;i++)lay(box,0x414950,a,.012,y*(i+.5)/7,7.63,y/7-.04,.16)
    for(const s of side){
      lay(box,beam,a+s*4.28,.32,y/2,.38,y,.83)
      for(let j=0;j<4;j++)lay(slab,j%2?0x252727:0xd59b36,a+s*4.3,1.26,j*.34+.17,.28,.34,.28)
    }
    lay(box,beam,a,1.36,y+.12,9.87,.33,3.26)
    lay(box,zinc,a,1.36,y+.32,10.05,.11,3.35)
    lay(glow,warm,a,.74,y-.32,6.12,.12,.13)
    if(!through)for(const j of [-2.8,-1.4,0,1.4,2.8])lay(pane,0x212a31,a+j,.15,2.28,1.17,.49,.21)
  }
}
function extract(k,x,z,y,n){
  const {box,pipe}=k
  for(let i=0;i<n;i++){
    const a=x+i*4.5,h=6.8+i%2*1.17
    box(beam,a,y+.18,z,3.87,1.21,4.7)
    box(zinc,a,y+1.61,z,3.53,2.42,4.36)
    for(let j=0;j<8;j++)box(seal,a,y+1.13+j*.173,z+2.2,2.67,.106,.12)
    pipe(0x747980,a,y+2.92,z,1.27,.25)
    pipe(seal,a,y+3.09,z,1.04,.14)
    pipe(0xa2a4a6,a,y+h*.5,z-3.34,.6,h)
    pipe(0x939799,a,y+2.32,z-2.4,.67,2.2,'z')
    for(let j of [2.1,h-.22,h])pipe(edge,a,y+j,z-3.34,.71,.15)
    pipe(seal,a,y+h+.1,z-3.34,.54,.083)
  }
  const half=2.25*(n-1),spanPipe=4.5*n+3
  pipe(zinc,x+half,y+1.02,z+3.56,.51,spanPipe,'x')
  for(let j=half-spanPipe/2+1.2;j<=half+spanPipe/2-1.2+.01;j+=2.05){
    pipe(beam,x+j,y+1.02,z+3.56,.57,.11,'x')
    box(beam,x+j,y+.1,z+3.56,.18,1.28,1.39)
  }
}
export function buildings(parent){
  const services=roofServices(parent,structures)
  const shell=group(parent)
  shell.name='Main plant shell'
  const walls=structures(shell,'Main plant walls')
  const roof=structures(shell,'Main plant roof')
  const support=structures(parent,'Receiving, finishing and loading wings'),rear=structures(parent,'Annex roof')
  const r=random()
  // North high bay, shared crane aisle, two lower production spans and
  // a raised eastern erection bay on its own column spacing.
  // Leave the north and south roof ribbons, side elevations and the
  // step in eaves height intact. Each opening follows the real bay pitch.
  function southApron(k,left,right,zNorth,zSouth,h,r){
    const {box}=k
    const w=right-left,x=(left+right)/2,d=zSouth-zNorth,zMid=(zNorth+zSouth)/2
    const tilt=Math.atan(slope),yMid=h+(zSouth-zMid)*slope,len=d/Math.cos(tilt)
    box(0x737881,x,yMid-.23,zMid,w,.54,len,0,tilt)
    const n=Math.ceil(w/5.5),pitch=w/n
    for(let i=0;i<n;i++){
      const a=left+pitch*(i+.5)
      box([0x999ea5,0x92979f,0xa1a5ad,0x9a9da3][Math.floor(4*r())],a,yMid+.075,zMid,pitch+.01,.1,len,0,tilt)
    }
    box(beam,x,h-.24,zSouth,w,.73,.34)
    box(edge,x,h+.18,zSouth,w,.22,.42)
    box(zinc,x,h+d*slope-.18,zNorth,w,.51,.29)
  }
  highBay(walls,roof)
  const cuts=[]
  const rows=[
    [-108,26,-64,-38,20],[26,108,-64,-38,24.7],
    [-108,-69,-38,-8,18.3,[[-102,-72,3,'Machining']]],
    [-69,26,-38,-8,18.3,[[-69,26,2,'Weld']]],
    [26,108,-38,-8,21.8,[[35,98,4,'Coating']]],
    [-108,-69,-8,18,17.7,[[-98,-73,null,'West aisle']]],
    [-69,26,-8,18,17.7,[[-69,26,null,'Transfer']]],
    [26,108,-8,18,19.4,[[38,87,null,'East aisle']]],
    [-108,26,18,41,17.1,[[-96,-47,0,'Cutting'],[-35,19,1,'Preparation']]],
    [-108,26,41,64,17.1],
    [26,108,18,64,23.5,[[46,97,5,'Assembly',53]]]
  ]
  for(const [l,q,a,b,h,windows=[]] of rows){
    const g=walls
    let cursor=l
    for(const [u,v,stage,name,southEnd] of windows){
      if(u>cursor)span(roof,(cursor+u)/2,(a+b)/2,u-cursor,b-a,h,r)
      cuts.push(cutaway(name+' cutaway',u,v,(a+b)/2,b-a,h,stage,southEnd))
      if(southEnd!=null){
        southApron(roof,u,v,southEnd,b,h,r)
        const openDepth=southEnd-a
        for(const x of [u,v])roof.box(zinc,x,h-.18,a+openDepth/2,.29,.51,openDepth)
      }else{
        for(const x of [u,v])roof.box(zinc,x,h-.18,(a+b)/2,.29,.51,b-a)
      }
      cursor=v
    }
    if(cursor<q)span(roof,(cursor+q)/2,(a+b)/2,q-cursor,b-a,h,r)
    if(l===-108)elevation(g,l,(a+b)/2,b-a,h,a===-38||a===18?[0]:[],-Math.PI/2,true)
    if(q===108)elevation(g,q,(a+b)/2,b-a,h,a===18?[6]:[],Math.PI/2)
    if(a===-64){
      // Rear face is open at the two AGV crossings when production is visible.
      const u=(l+q)/2
      elevation(g,u,a,q-l,h,l===-108?[u+42,u-12]:[],Math.PI,false,true)
    }
    if(b===64)elevation(g,(q+l)/2,b,q-l,h,q===26?[-1,30]:[19])
  }
  for(const [x,z,w,h,y] of [[67,-38,82,2.9,21.8],[67,-8,82,2.4,19.4],[67,18,82,4.1,19.4],[-41,-38,134,1.7,18.3]]){
    roof.box(beam,x,y+h/2,z,w,h,.31)
    for(let k=-w/2+2;k<w/2;k+=4)roof.box(0x8c9197,x+k,y+h/2,z,4.01,h,.36)
  }
  for(const [z,w,h,y] of [[-51,26,4.7,20],[-23,30,3.5,18.3],[5,26,1.7,17.7],[41,46,6.4,17.1]]){
    roof.box(0x737881,26,y+h/2,z,.29,h,w)
  }
  // Twin air handling headers at the coating and machining ends.
  for(const [x,z,w,y] of [[-94,-58,27,20.94],[40,-59,45,25.7],[29,55,15,24.65]]){
    for(let k of side){
      roof.pipe(0xb6b6b4,x+w/2,y+.92,z+k*.68,.43,w,'x')
      for(const u of [x,x+w])roof.pipe(zinc,u,y+.31,z+k*.68,.49,1.54)
      for(let i=0;i<w;i+=2.84)roof.pipe(beam,x+i,y+.92,z+k*.68,.467,.102,'x')
    }
    for(let i=1;i<w;i+=6.2)roof.box(beam,x+i,y+.24,z,.31,.61,2.77)
  }
  for(let j=0;j<5;j++){
    const x=61+7.1*j
    roof.box(beam,x,25.51,-45,5.4,1.42,4.17)
    roof.box(zinc,x,26.43,-45,5.58,.51,4.29)
    for(const s of side){
      roof.pipe(0xbdbebe,x+s*1.33,26.77,-45,1.19,.21)
      roof.pipe(seal,x+s*1.33,26.94,-45,1.01,.12)
      for(let k=0;k<4;k++)roof.box(0x65696f,x+s*1.33,27.03,-45,1.95,.05,.08,k*Math.PI/4)
    }
  }
  // Projecting utility wing on the west gable and its duct connections.
  // The loading aisle stays clear to the outside of the equipment.
  support.slab(0x555e68,-110.7,4.6,10,5.4,9.2,42)
  support.box(zinc,-110.9,9.3,10,6,.35,42.5)
  for(let z=-9;z<=30;z+=3.5){
    support.box(0x414b55,-113.46,5,z,.22,4.8,3.2)
    for(let i=0;i<5;i++)support.box(0x84888c,-113.63,3.1+i*.88,z,.21,.16,3.1)
  }
  for(const z of [-6,2,25]){
    support.pipe(0xa9aaab,-111,16.5,z,.66,14.6)
    support.pipe(0x999da2,-108,15.2,z,.72,6.1,'x')
    for(let y of [10,15.1,20,23.8])support.pipe(edge,-111,y,z,.75,.18)
    support.pipe(seal,-111,23.94,z,.63,.06)
  }
  // A covered link to the planning office and a recessed entrance.
  support.box(beam,-81,6.8,65.8,15,.39,5.1)
  for(let x of [-88,-74])support.pane(glass,x,3.32,65.8,.16,6.65,4.8)
  for(let j=0;j<=6;j++)support.box(zinc,-88+j*2.33,7.04,65.8,.094,.12,5.18)
  // The stack bank straddles a retained service platform.
  roof.box(beam,-85,18.84,-11,32,.59,5.32)
  for(const x of [-100,-70])roof.box(beam,x,9.3,-11,.47,18.6,.53)
  // Individual exhaust risers and silenced fan boxes on the visible gable.
  for(let j=0;j<4;j++){
    const x=-93+j*6.5,z=-11
    roof.box(beam,x,20.12,z,4.36,2.17,3.98)
    roof.box(zinc,x,21.29,z,4.53,.29,4.13)
    roof.pipe(0xb4b8b9,x,23.15,z,.91,4.1)
    const length=4+j%2*2
    roof.pipe(zinc,x,25.2+length/2,z,.73,length)
    for(let a=0;a<=length;a+=2)roof.pipe(edge,x,25.2+a,z,.83,.16)
    roof.pipe(seal,x,25.34+length,z,.65,.08)
    for(let a=-1.5;a<=1.5;a+=1)roof.box(0x292e33,x+.82*a,20.1,z+2,.38,1.51,.037)
  }
  for(let i=0;i<7;i++){
    const x=-101+i*17.4
    walls.glow(0xffdda6,x,7.32,64.45,2.5,.19,.13)
    walls.box(beam,x,7.54,64.47,2.94,.16,.5)
  }
  const name=decal(walls.root,'MAIN SHOP',-108.46,12.5,-24,16,4.3,'#faf8f4')
  name.rotation.y=-Math.PI/2
  extract(roof,-63,-44.8,20.85,3);extract(roof,33,-44.8,25.35,2)
  extract(roof,-100,45.8,17.65,2);extract(roof,-41,36.2,17.52,1)
  for(const [x,z,w,d,h,doors] of [[-12,71,36,14,7.85,[-11,0,13]],[51,71,34,14,10.4,[-9,7]],[71,-82,58,18,12,[-20,-8,4,16]]]){
    const g=support
    span(g,x,z,w,d,h,r,false)
    elevation(g,x,z+d/2,w,h,doors)
    if(z>0){
      const dz=z+d/2,doorH=Math.min(6.1,h*.68)
      for(const a of doors){
        const dx=x+a,occupied=x<0&&(a===-11||a===13)
        for(const s of side){
          g.box(0x21262c,dx+s*3.92,doorH*.5,dz+.36,.52,doorH,.72)
          g.box(0x1b2025,dx+s*1.65,1.12,dz+.68,.36,.76,.32)
          g.beam(beam,[dx+s*4.25,doorH+.32,dz+2.65],[dx+s*4.25,Math.min(h-.55,doorH+1.8),dz+.18],.14,.14)
        }
        g.box(0x21262c,dx,doorH-.32,dz+.36,8.36,.64,.72)
        g.box(seal,dx+4.35,doorH-.45,dz+.52,.32,.56,.24)
        g.glow(occupied?0xffa64d:0x56e0b4,dx+4.35,doorH-.45,dz+.66,.2,.36,.08)
      }
    }
    for(const s of side)elevation(g,x+s*w/2,z,d,h,[],s*Math.PI/2)
    if(z<0)elevation(g,x,z-d/2,w,h,[],Math.PI)
  }
  extract(support,50,-79,12.94,3)
  for(const [x,z,w,d] of stores){
    const inner=w/2-4
    for(const sign of side)span(rear,x+sign*(inner+2),z,4.15,d+.63,8.15,r,false)
    for(const sign of side)rear.box(zinc,x,8.21,z+sign*(d/2-.55),w-8,.35,1.14)
    cuts.push(cutaway((x<0?'Stores':'Finishing')+' cutaway',x-inner,x+inner,z,d-2,8.24,x<0?0:2))
    elevation(rear,x,z-d/2,w,8,x<0?[12]:[],Math.PI)
    for(const s of side)elevation(rear,x+s*w/2,z,d,8,[],s*Math.PI/2)
  }
  // Trace the roof pitch with light trusses above the working equipment.
  function cutaway(name,left,right,z,depth,y,stage,southEnd=z+depth/2){
    const wire=group(parent),pts=[]
    wire.name=name
    const line=(a,b)=>pts.push(vec(...a),vec(...b))
    const half=depth/2,ridge=y+slope*half,width=right-left,n=Math.round(width/9.5)
    for(const s of side){
      const reach=s>0?Math.min(half,southEnd-z):half
      const edge=z+s*reach,edgeY=ridge-slope*reach
      for(let j=1;j<=3;j++)line([left,ridge-slope*reach*j/3,z+s*reach*j/3],[right,ridge-slope*reach*j/3,z+s*reach*j/3])
      for(let i=0;i<=n;i++){
        const x=left+width*i/n
        line([x,ridge,z],[x,edgeY,edge])
        line([x,y-.5,z],[x,y-.5,edge])
        line([x,edgeY,edge],[x,y-3.8,edge])
        for(let j=0;j<4;j++)
          line([x,j%2?y-.5:ridge-slope*reach*j/4,z+s*reach*j/4],
            [x,j%2?ridge-slope*reach*(j+1)/4:y-.5,z+s*reach*(j+1)/4])
      }
    }
    line([left,ridge,z],[right,ridge,z])
    const northEdge=z-half,actualSouth=Math.min(z+half,southEnd)
    const glass=new T.MeshBasicMaterial({depthWrite:false,transparent:true,opacity:.045})
    const sheet=surfacing(wire,glass)
    sheet.rect((left+right)/2,(northEdge+actualSouth)/2,width,actualSouth-northEdge,y+.03,0xffffff)
    sheet.finish()
    const stroke=new T.LineBasicMaterial({transparent:true,depthWrite:false})
    wire.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),stroke))
    // The highlight follows the actual eaves, never a screen-space rectangle.
    const outline=[]
    for(const s of [-1,1]){
      const reach=s>0?Math.min(half,southEnd-z):half
      const edge=z+s*reach,edgeY=ridge-slope*reach
      outline.push(vec(left,edgeY+.03,edge),vec(right,edgeY+.03,edge))
      for(const x of [left,right])outline.push(vec(x,edgeY+.03,edge),vec(x,ridge+.03,z))
    }
    const neon=new T.LineSegments(new T.BufferGeometry().setFromPoints(outline),new T.LineBasicMaterial({color:0x95ffe0,transparent:true,depthWrite:false}))
    wire.add(neon)
    return {wire,update(focus){
      const active=stage!=null&&focus===stage
      stroke.color.set(active?0x80ffda:0xaeccd4)
      neon.visible=active
      stroke.opacity=active?.64:stage==null?.05:.055
      glass.color.set(active?0x36efc1:0xabc2cb)
      glass.opacity=active?.095:.008
    }}
  }
  const wallMesh=walls.finish(),roofMesh=roof.finish(),annex=rear.finish()
  support.finish()
  const sweep=new T.Plane(vec(0,0,-1))
  const capClip=new T.Plane(vec(0,-1,0),34)
  for(const root of [wallMesh,...cuts.map(c=>c.wire)]){
    root.traverse(o=>{
      if(!o.material)return
      o.material.clippingPlanes=[sweep]
      o.material.clipShadows=true
    })
  }
  roofMesh.traverse(o=>{
    if(!o.material)return
    o.material.clippingPlanes=[sweep,capClip]
    o.material.clipShadows=true
  })
  return (s,d,amount,time,roofCap=1)=>{
    sweep.constant=158*amount-93
    capClip.constant=15.5+18.5*roofCap
    const home=s.page===0&&!s.top
    services(d>42&&!s.top&&roofCap>.5&&(!s.route||s.spot===2),time)
    shell.visible=amount>.001
    roofMesh.visible=amount>.001&&roofCap>.001
    support.root.visible=d>45||s.office||s.route
    for(const cut of cuts){
      cut.wire.visible=shell.visible&&home&&roofCap>.05
      if(cut.wire.visible)cut.update(s.focus)
    }
    annex.visible=d>115&&!s.route&&!s.top&&s.page!==2
  }
}
