import {lightHalls,envelope,handoffs} from './site'
import {district} from './district'
import {group,box as block,shaft as rod,batch,decal,vec} from './workshop'
import {robot as articulated} from './manipulator'
import {pumpTruck} from './product'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'

// Cutaway of six manufacturing halls, with separate freight and assembly aisles.
export const centers=[[-74,-33],[-74,32],[-8,32],[-8,-33],[62,-33],[62,32]]
// Installation datums shared by the floor plan, moving equipment and camera.
export const stationsXZ=[[-74,-14.1],[-80,25.9],[-5,24.6],[-16.77,-18.6],[51,-18.45],[56.7,25.09]]
export const pins=stationsXZ.map(([x,z],i)=>[x,[3,3.5,2.4,4,5,6][i],z])
const white=0xbac4ce,mid=0x8895a1,steel=0x596776,dark=0x353f4d,black=0x202731,
red=0x8e5042,orange=0xc38548,gold=0xc19953,blue=0x78929e,line=0xbba678,green=0x67dcb7
const Y=new T.Vector3(0,1,0), V=T.Vector3, PI=Math.PI
const sides=[-1,1]
export function buildFactory(site,m,rig=false){
  if(!rig)district(site)
  const root=group(site)
  root.name="Workshop"
  const shapes={box:new T.BoxGeometry(),pipe:new T.CylinderGeometry(1,1,1,16),bolt:new T.CylinderGeometry(1,1,1,8)}
  const paint=new T.MeshStandardMaterial({roughness:.63,metalness:.68,roughnessMap:m.rough,bumpMap:m.rough,bumpScale:.0026})
  const coat=new T.MeshStandardMaterial({roughness:rig?.53:.46,metalness:rig?.23:.43,roughnessMap:m.rough})
  shapes.cast=new RoundedBoxGeometry(1,1,1,1,.045)

  const detail=group(root)
  if(rig){paint.metalness=.48;paint.roughness=.69}
  const deck=m.floor.clone()
  deck.color.set(rig?0xa5aaab:0xa1acb8)
  const floor=block(detail,deck,0,-.055,0,216,.11,128)
  floor.geometry=floor.geometry.clone()
  const uv=floor.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*19/6,uv.getY(i)*3)
  const light=new T.MeshBasicMaterial()
  const batches=new Map(), movers=[], flashes=[], carts=[]
  const dummy=new T.Object3D()
  const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 st; void main(){ vec2 p=abs(st*2.-1.); float alpha=(1.-smoothstep(.5,1.,p.x))*(1.-smoothstep(.5,1.,p.y));gl_FragColor=vec4(.025,.045,.09,alpha*.72);}`})
  shapes.shadow=new T.PlaneGeometry()
  let frame=root
  // Group identical primitives so the entire plant only needs a few dozen draws.
  function part(kind,c,x,y,z,w,h,d,rotation,lit=false){
    const enamel=[orange,red,gold,line,white].includes(c)
    if(rig&&!lit){
      // Separate traffic paint, powder coated guards and structural steel.
      if(c===line)c=0xf0b728
      else if(c===gold)c=0xf6ab16
      else if(c===orange)c=0xe77824
      else if(c===white)c=0xdde2e3
      else if(c===blue)c=0x497aa1
    }
    if(kind==='box'&&Math.min(w,h,d)>.46&&Math.max(w,h,d)<6.7)kind='cast'
    const id=frame.id+'-'+kind+lit+enamel
    if(!batches.has(id))batches.set(id,{parent:frame,kind,lit,enamel,parts:[]})
    dummy.position.set(x+dx,y,z+dz);dummy.scale.set(w,h,d)
    if(rotation?.isQuaternion)dummy.quaternion.copy(rotation)
    else dummy.rotation.set(...(rotation||[0,0,0]))
    dummy.updateMatrix()
    batches.get(id).parts.push([dummy.matrix.clone(),c])
  }
  function box(c,x,y,z,w,h,d,r,lit){part('box',c,x,y,z,w,h,d,r,lit)}
  function pipe(c,x,y,z,r,h,axis='y',fine=true){
    part(fine?'pipe':'bolt',c,x,y,z,r,h,r,axis==='z'?[PI/2,0,0]:axis==='x'?[0,0,PI/2]:null)
  }
  function beam(c,a,b,w,d=w,round=false){
    const dir=new V(...b).sub(new V(...a)),len=dir.length()
    const q=new T.Quaternion().setFromUnitVectors(Y,dir.normalize())
    part(round?'bolt':'box',c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,len,d,q)
  }
  function shadow(x,z,w,d,y=.035){part('shadow',white,x,y,z,w, d,1,[-PI/2,0,0])}
  function moving(fn,animate,bed){
    const prev=frame; frame=new T.Group();prev.add(frame)
    const x=dx,z=dz;dx=dz=0;fn();const obj=frame;frame=prev;dx=x;dz=z
    movers.push((t,camera,work)=>{animate(obj,work&&bed!=null?(bed<work.busy[0]?work.clocks[0]:0):t);obj.position.x+=x;obj.position.z+=z})
    return obj
  }
  function railing(x,z,n,depth=false,h=1.25){
    const px=i=>x+(depth?0:i),pz=i=>z+(depth?i:0)
    for(let i=0;i<=n;i+=1) {
      box(gold,px(i),h/2,pz(i),.085,h,.085)
      box(black,px(i),.18,pz(i),.105,.35,.105)
    }
    for(const y of [h,h*.55])beam(gold,[x,y,z],[px(n),y,pz(n)],.065)
  }
  function cabinet(x,z,count=1,h=2.25){
    shadow(x+(count-1)*.57,z,count*1.5,1.9)
    for(let i=0;i<count;i++){
      const a=x+i*1.14
      box(dark,a,.14,z,1.14,.28,.97);box(white,a,h/2+.17,z,1.11,h,.95)
      box(dark,a,h*.5+.17,z+.481,1.057,h-.067,.022)
      box(0xabb4bf,a,h*.5+.17,z+.497,1.032,h-.095,.021)
      box(black,a-.39,h*.57,z+.54,.05,.26,.068)
      for(let k=0;k<3;k++)box(steel,a+.51,.36+(h-.36)*k/2,z+.522,.039,.119,.063)
      for(let k=0;k<7;k++)box(steel,a,h-.036*k,z+.512,.58,.019,.014)
      box(dark,a,h*.736,z+.526,.54,.151,.044)
      for(let j=0;j<3;j++)pipe([red,gold,green][j],a-.157+j*.157,h*.736,z+.568,.034,.075,'z',false)
      box(gold,a+.17,h*.45,z+.514,.166,.138,.014)
      box(black,a+.17,h*.45,z+.524,.018,.076,.009,[0,0,-.37])
    }
  }
  function conveyor(x,z,len,d=2.5){
    shadow(x,z,len+1,d+1)
    for(const s of sides){
      box(steel,x,.8,z+s*d/2,len,.34,.16)
      box(line,x,.98,z+s*d/2,len,.065,.19)
      for(let i=.3;i<len;i+=2)box(dark,x-len/2+i,.44,z+s*d/2,.19,.88,.2)
    }
    for(let a=-len/2+.2;a<len/2;a+=.39)pipe(mid,x+a,.87,z,.156,d,'z',false)
  }
  function plates(x,z,w,d,n,y=0){
    shadow(x,z,w*1.18,d*1.3)
    const base=y+.108,top=base+n*.052
    for(const k of [-.36,0,.36])box(0x906e4f,x+w*k,y+.054,z,.156,.108,d+.089)
    for(let i=0;i<n;i++){
      const jitter=.016*Math.sin(31*i+x)
      box(i%3?steel:mid,x+jitter,base+.025+i*.052,z-jitter,w,.049,d)
    }
    for(let s of sides){
      const u=x+s*w*.31
      box(black,u,top+.001,z,.059,.009,d+.013)
      for(let r of sides)box(black,u,(top+base)/2,z+r*(d*.5+.014),.059,n*.052,.012)
      box(mid,u,top+.011,z+d*.34,.074,.012,.155)
    }
    box(white,x+w*.175,top+.003,z+d*.366,.444,.006,.235)
    for(let k=0;k<13;k++)box(dark,x+w*.175+(k-6)*.028,top+.007,z+d*.366,k%3?.012:.022,.004,.141)
  }
  // Storage frames
  function rack(x,z,n=3,levels=4){
    shadow(x,z,n*3.6,4)
    for(let j=0;j<=n;j++){
      const xx=x+(j-n/2)*3
      for(const s of sides){
        box(0x465979,xx,levels*.69,z+s*1.33,.125,levels*1.38,.139)
        box(dark,xx,.051,z+s*1.33,.353,.102,.404)
        box(gold,xx,.45,z+s*1.424,.226,.85,.095)
        for(let y of [.32,.62])box(black,xx,y,z+s*1.477,.225,.083,.016)
      }
      for(let k=0;k<levels;k++)beam(mid,[xx,k*1.36,z-1.33],[xx,k*1.36+1.33,z+1.33],.065)
    }
    for(let k=0;k<levels;k++){
      const y=.32+k*1.36
      box(dark,x,y,z,n*3,.15,2.72)
      for(const s of sides)box(orange,x,y,z+s*1.36,n*3,.19,.1)
      for(let j=0;j<n;j++){
        if((k*2+j*3)%7===0)continue
        const a=x+(j-(n-1)/2)*3
        const count=2+((k+3*j)%4),top=y+.205+count*.142
        for(let t of [-.86,.86])box(0x917157,a+t,y+.15,z,.173,.109,2.44)
        for(let u=0;u<count;u++)box(u%2?steel:mid,a,y+.27+u*.142,z,2.61,.133,2.38)
        for(let t of [-.65,.65]){
          box(black,a+t,top,z,.048,.013,2.41)
          box(black,a+t,(top+y+.205)*.5,z+1.197,.048,top-y-.205,.017)
        }
        box(white,a+.26,y,z+1.415,.45,.127,.013)
        box(dark,a+.26,y,z+1.429,.29,.063,.017)
      }
    }
  }

  let dx=0,dz=0
  function place(x,z,fn){
    const a=dx,b=dz;dx+=x;dz+=z;fn();dx=a;dz=b
  }
  function consoleBank(){
  // Nesting and dispatch console with production displays
  shadow(-27,-8.5,19,8)
  box(dark,-27,.17,-8.6,17,.32,6.6)
  box(mid,-27,.38,-8.6,16.9,.12,6.5)
  box(white,-28,2.6,-11.05,14.75,4.55,.62)
  box(black,-28,2.92,-10.7,14.28,3.27,.14)
  for(let j=0;j<5;j++){
    const x=-33.6+j*2.8
    box(0x263845,x,2.93,-10.6,2.74,3.10,.069,null,true)
    for(let k=0;k<6;k++){
      const h=.35+((k*3+2*j)%7)*.192
      box(0x8ea4b1,x-1.08+k*.42,1.72+h/2,-10.54,.24,h,.045,null,true)
      box(0xd2dbdf,x,4.25-k*.108,-10.54,2.1-k*.17,.044,.035,null,true)
    }
  }
  for(let i=0;i<4;i++){
    const x=-33+i*3.46
    box(white,x,1,-8,3.3,1.15,1.48)
    box(steel,x,1.61,-8,3.36,.08,1.6)
    for(let s of sides){
      box(black,x+s*.78,2.26,-8.35,1.49,.96,.13)
      box(blue,x+s*.78,2.26,-8.27,1.36,.83,.04,null,true)
      box(dark,x+s*.78,1.74,-8.35,.12,.3,.12)
    }
    pipe(black,x,.78,-6.5,.12,.64)
    box(dark,x,1.14,-6.5,.94,.18,.87);box(dark,x,1.52,-6.07,.93,.85,.19)
  }
  cabinet(-19,-8.5,2,3.3);railing(-35,-4.4,8);cabinet(-35,-3.85,3,1.7)

  }
  function cuttingLine(x,z,index){
    shadow(x,z,22,8)
    box(dark,x,.56,z,17.75,1.1,5.4)
    for(let i=-8.4;i<=8.4;i+=.31)box(steel,x+i,1.21,z,.075,.29,5.05)
    for(let s of sides){
      box(white,x,1.03,z+s*2.74,18,.75,.34)
      box(red,x,1.16,z+s*2.93,18,.14,.03)
      box(mid,x,1.45,z+s*2.74,18,.14,.2)
    }
    box(mid,x,1.39,z,14,.06,4.55)
    for(let i=0;i<5;i++)for(let j=0;j<2;j++){
      const a=x-5.4+i*2.71,b=z-.99+j*2
      box(steel,a,1.43,b,2.67,.03,1.94)
      box(mid,a,1.45,b,2.56,.04,1.82)
      for(let s of sides)pipe(dark,a+s*.91,1.47,b,.16,.02)
    }
    moving(()=>{
      for(let s of sides)box(white,0,2.02,s*2.71,1.5,1.17,.66)
      box(white,0,2.98,0,1.07,.91,6.37)
      box(dark,.54,3.06,0,.075,.44,5.4)
      box(red,0,3.47,0,1.1,.12,6.39)
      box(dark,.66,2.8,0,.69,1.23,1)
      pipe(orange,.67,1.94,0,.21,.56)
      box(0xeeffff,.67,1.61,0,.145,.28,.15,null,true)
    },(o,t)=>o.position.set(x+Math.sin(t*.32+index*3)*5,0,z),index)

  }
  function cart(x,z,angle,speed,range,phase){
    const vehicle=moving(()=>{
      shadow(0,0,6,3.6)
      box(black,0,.32,0,4,.62,2.1);box(gold,0,.55,0,4.22,.58,2.19)
      box(steel,0,.91,0,3.94,.16,2.06)
      for(const s of sides){
        box(dark,2.13*s,.46,0,.068,.35,1.8)
        for(let i of sides)box(0xbde6fd,2.17*s,.55,i*.7,.055,.15,.32,null,true)
        for(let k=-1;k<=1;k++)pipe(black,k*1.36,.34,s*1.01,.29,.22,'z')
      }
      plates(0,0,3.3,1.83,3,1)
    },(o,t)=>{o.position.set(x+Math.cos(angle)*Math.sin(t*speed+phase)*range,0,z+Math.sin(angle)*Math.sin(t*speed+phase)*range);o.rotation.y=-angle})
    carts.push(vehicle)
  }

  function robot(x,z,s,tilt,c=orange){
    const gx=dx+x,gz=dz+z,paint=gx>24
    const frame=group(root,gx,.36,gz)
    const move=articulated(frame,m,0,0,paint,true,c===white?m.shell:m.orange)
    box(steel,x,.175,z,1.9,.35,1.73)
    shadow(x,z,3.7,3.1)
    const phase=gz*1.37+gx
    movers.push((t,camera,work)=>{
      if(work&&paint)t=work.busy[4]?work.clocks[4]:0
      const a=.31*Math.sin(t*.84+phase)
      move(paint?vec(a*2.2,1.9,Math.sign(-10.25-z)*2.88):vec(s*(2.31+a*.31),1.56+tilt*.24,a))
    })
  }
  function weldLine(){
  for(let x of (dz===-7.6?[-7.9]:[-7.9,.36])){
    shadow(x,-11,8,17)
    box(dark,x,.18,-11,7.6,.35,12.6)
    for(let s of sides){
      box(steel,x+s*2.99,.39,-11,1.72,.26,12.2)
      box(mid,x+s*3,.59,-11,.14,.16,12.28)
      for(let i=0;i<3;i++)robot(x+3.12*s,-14.7+i*3.94,-s,.4*Math.sin(i*4+s),i===1?white:orange)
    }
    for(let i=0;i<3;i++){
      const z=-14.7+i*3.94
      pipe(black,x,.87,z,1.42,1.01)
      pipe(mid,x,1.43,z,1.52,.27)
      pipe(steel,x,1.68,z,1.19,.24)
      pipe(black,x,1.81,z,.68,.04)
      for(let k=0;k<12;k++)pipe(dark,x+.95*Math.cos(k*PI/6),1.82,z+.95*Math.sin(k*PI/6),.083,.09,'y',false)
      flashes.push([dx+x,1.94,dz+z])
    }
    cabinet(x-2.8,-18.1,5);railing(x-3.5,-3.68,7)
  }

  }
  function finishLine(){
  // Coating room with open spray bay, oven, ductwork and fans
  shadow(21,-11,28,19)
  conveyor(15.35,-10.24,13.7,3.8)
  for(let s of sides)for(let i=0;i<2;i++)robot(10.65+4.22*i,-10.25+s*3.2,1,.36,white)
  for(let i=0;i<3;i++)box(red,10+i*2.96,1.46,-10.2,2.36,.72,1.65)
  for(let s of sides){
    box(white,24.7,2.93,-10.3+s*4.54,13.53,5.86,.41)
    for(let x=18.6;x<31.5;x+=1.63){
      box(steel,x,2.96,-10.3+s*4.76,.077,5.77,.07)
      box(black,x+.68,2.96,-10.3+s*4.78,1.07,1.76,.08)
      box(0xf59a48,x+.68,2.96,-10.3+s*4.83,.84,1.55,.03,null,true)
    }
    box(red,24.7,5.02,-10.3+s*4.81,13.6,.32,.08)
  }
  box(mid,24.7,5.96,-10.3,13.78,.29,9.88)
  for(let x=18;x<=31.2;x+=.47)box(white,x,6.12,-10.3,.062,.052,9.84)
  for(let x of [18.27,31.12]){
    box(steel,x,2.66,-10.3,.25,5.34,8.96);box(black,x,2.17,-10.3,.31,4.34,6.73)
    for(const s of sides)box(orange,x,2.1,-10.3+s*3.28,.38,4.2,.18,null,true)
  }
  for(let x of [20,23.4,26.8,30]){
    box(steel,x,6.55,-11.7,2.48,.84,2.7)
    pipe(mid,x,7,-11.7,1.07,.29);pipe(black,x,7.17,-11.7,.94,.14)
    for(let j=0;j<6;j++)box(steel,x,7.27,-11.7,.15,.045,1.69,[0,j*.523,0])
  }
  for(let z of [-8.6,-7.42]){
    pipe(mid,25.8,6.85,z,.45,15.55,'x')
    pipe(mid,33.6,3.64,z,.45,7.18)
    for(let x=18.2;x<33.7;x+=2.1)pipe(white,x,6.85,z,.49,.16,'x')
  }
  cabinet(22,-4.38,7);cabinet(10,-17.25,5,3)
  for(let x of [18,21,24,27,30,33]){
    pipe(steel,x,2.3,-17.31,1.17,4.6)
    for(let h of [.35,3.95,4.62])pipe(white,x,h,-17.31,1.21,.19)
    pipe(mid,x,5,-17.31,.33,.75)
  }
  pipe(mid,25.5,5.3,-17.31,.33,15.4,'x')

  }
  // Overhead runway beams, trussed steel columns, cranes, lifting cables
  function pillar(x,z,h){
    shadow(x,z,2,2)
    box(steel,x,.42,z,.94,.84,.92)
    box(white,x,h/2,z,.23,h,.59)
    for(let s of sides)box(white,x,h/2,z+.31*s,.66,h,.09)
    box(gold,x,1.06,z,.72,1.16,.76)
    for(let k=0;k<3;k++)box(black,x,.69+k*.36,z,.73,.12,.77)
    box(mid,x,h-.35,z,1.03,.54,1.19)
    for(let s of sides)beam(white,[x,h-1.85,z],[x+s*1.14,h-.32,z],.17)
  }
  function truss(x1,x2,z,h){
    for(const y of [h,h+.83])box(mid,(x1+x2)/2,y,z,x2-x1,.16,.43)
    const n=Math.round((x2-x1)/.9)
    for(let i=0;i<n;i++)beam(white,[x1+i*(x2-x1)/n,h+(i%2)*.83,z],[x1+(i+1)*(x2-x1)/n,h+((i+1)%2)*.83,z],.105)
    box(white,(x1+x2)/2,h-.13,z,x2-x1,.09,.2,null,true)
  }
  // Main circulation spine, cross aisles and isolated machine foundations.
  box(0x252b34,0,-.98,0,216,1.76,128)
  box(steel,0,-.24,0,216.18,.15,128.18)
  for(let x=-108;x<=108;x+=6)box(0x303844,x,.006,0,.036,.009,128)
  for(let z=-63;z<=63;z+=6)box(0x303844,0,.006,z,216,.009,.039)
  const street=rig?0x697678:0x515960
  box(street,0,.016,0,214,.02,11.3)
  for(let sign of sides){
    if(rig){
      const gaps=sign<0?[-42,12]:[-42,26,86]
      let lo=-108
      for(const hi of [...gaps.map(x=>x-4.7),108]){
        box(mid,(lo+hi)/2,.08,sign*63.8,hi-lo,.16,.32)
        lo=hi+9.4
      }
    }else box(mid,0,.08,sign*63.8,216,.16,.32)
    box(mid,107.8*sign,.08,0,.32,.16,128)
    box(line,0,.034,5.55*sign,214,.02,.14)
    box(white,0,.034,6.91*sign,214,.024,.081)
    for(let x=-103;x<104;x+=2.8)box(mid,x,.033,sign*.23,1.52,.012,.094)
    for(let x of [-42,26]){
      box(street,x,.018,34.3*sign,9.55,.02,57)
      for(let j of sides)box(line,x+4.69*j,.04,34.3*sign,.109,.03,57)
      for(let z=9;z<61;z+=3)box(mid,x,.037,z*sign,.11,.016,1.55)
      for(let j=-7;j<=7;j++){
        box(white,x+j*.61,.052,sign*8.17,.3,.024,2.27)
        box(white,x+sign*6.54,.051,j*.64,2.1,.02,.323)
      }
    }
    for(let x of [-97,-80,-61,-22,-6,11,43,65,91]){
      const z=2.66*sign
      box(white,x,.037,z,2.8,.018,.13)
      for(let k of sides)beam(white,[x+1.5*sign,.04,z],[x+.7*sign,.04,z+k*.57],.164,.055)
    }
  }
  for(const [x,z] of centers){
    const w=x>20?68:53
    for(const k of sides){
      box(mid,x,.026,z+23.5*k,w,.02,.086)
      box(mid,x+w/2*k,.026,z,.086,.02,47)
      for(let a of sides)box(line,x+(w/2-2)*a,.033,z+23.5*k,4,.021,.17)
    }
  }
  // Goods-in, high-bay automated plate library, dispatch stations
  for(let z of [-53,-46,-39]){
    rack(-90,z,7,7);rack(-61.5,z,8,7)
    for(let x of [-90,-62])for(let k of sides)box(steel,x,10,z+k*1.28,24,.19,.19)
  }
  if(!rig)place(-47,-14,consoleBank)
  for(let x of [-95,-53])for(let z of [-29,-21,-13])plates(x,z,9.35,3.6,9)
  for(let x of [-81,-68])conveyor(x,-31,11.5,3.4)
  for(let x of [-88,-62])plates(x,-12.5,8.5,3.7,5)
  // Two banks of nested plate beds with infeed and discharge lanes.
  for(let i=0;i<4;i++){
    const z=14.55+11.35*i
    plates(-96,z,8.1,4.23,7+i)
    for(let j=0;j<2;j++)if(i!==1||j!==0)cuttingLine(-79.83+j*20.38,z,i*2+j)
    cabinet(-88,z+4.16,4,1.79);cabinet(-63,z+4.16,3,1.82)
    railing(-78,z+4.25,11)
  }
  // Independent transfer docks with cross-aisle clearance.
  for(let i=0;i<4;i++){
    const z=14.2+i*7.06
    for(let x of [-24,-5,11]){
      if(x===-5&&(i===1||i===2))continue
      conveyor(x,z,13.6,3.01)
      plates(x+(i%2?2.9:-2.9),z,5.8,2.59,5,1.04)
      cabinet(x-6,z+2.41,2,1.46)
    }
  }
  for(let z of [42,49.1])for(let x of [-21,6])rack(x,z,8,4)
  for(let i=0;i<3;i++){
    const x=-31.5+i*17.9
    cart(x,38.4,0,.15,5.1,i*.8)
  }
  cart(-58,-2.67,0,.089,37.2,-.43);cart(46,-2.67,0,.092,43,.7)
  cart(-38,2.67,0,.081,47,1.12);cart(60,2.67,0,.096,36,2.95)
  for(let x of [-42,26])for(let sign of sides)cart(x+1.73*sign,sign*34,PI/2,.119,22.5,x*.52+sign)
  // Weld bays. Multiple flexible cells with buffer tables and service aisles.
  for(let z of (rig?[]:[-31.2,-7.6])){
    place(-17.13,z,weldLine)
    for(let x of [-3.2,6.22,14.7]){
      conveyor(x,z-10.45,7.32,3.1)
      for(let a of sides){
        const y=z-10.46+a*5.93
        pipe(black,x,.46,y,2.03,.91);pipe(steel,x,1.07,y,1.93,.31)
        for(let i=0;i<4;i++)pipe(i%2?dark:mid,x,1.54+i*.54,y,1.52,.5)
        pipe(dark,x,3.47,y,1.1,.08)
        shadow(x,y,6,6)
      }
    }
    for(let x of [-30,-11,-1,10])cabinet(x,z-1.95,5,2.14)
  }
  // Parallel spray lines with ovens, exhaust headers and return ductwork.
  for(let z of [-32,-8.2]){
    if(z===-32)place(34,z,finishLine)
    for(let x of [37,72,86]){
      conveyor(x,z-10.25,x===37?12:11,3.75)
      for(let u of sides)plates(x+u*2.75,z-10.25,4.36,3.3,5,1.05)
    }
    for(let x of [77,82,87,92]){
      pipe(mid,x,3.125,z-17.34,1.64,6.25)
      for(let y of [.36,4.79,6.15])pipe(steel,x,y,z-17.34,1.701,.135)
      pipe(white,x,7,z-17.34,.272,1.48)
      for(let s of sides){
        pipe(steel,x+s*.32,3.32,z-15.612,.031,6.6,'y',false)
        pipe(dark,x+s*.962,.49,z-15.9,.131,.94)
      }
      for(let k=0;k<21;k++)pipe(mid,x,.39+k*.302,z-15.607,.021,.67,'x',false)
      for(let y of [6.42,7.47])pipe(dark,x,y,z-17.34,.372,.079)
      pipe(dark,x+1.01,3.35,z-15.93,.071,6.7)
      pipe(white,x+1.01,6.66,z-16.63,.069,1.41,'z')
      pipe(steel,x+1.01,1.217,z-15.84,.172,.152,'z')
      pipe(red,x+1.01,1.217,z-15.748,.132,.03,'z')
      shadow(x,z-17.34,5.8,5.6)
    }
    pipe(mid,81,7.66,z-17.34,.29,23,'x')
    cabinet(71,z-4.26,12)
  }
  // Three final assembly lines, a separate inspection apron and finished inventory.
  if(rig){
    for(let z of [14,36,50]){
      conveyor(48,z,26,3.1)
      for(let s of sides)box(line,60,.039,z+3.1*s,61,.027,.12)
      for(let x of [65,79,93]){
        box(black,x,.52,z,5.32,1.04,3.31)
        for(let s of sides){
          box(dark,x,.59,z+1.51*s,5.71,1.18,.84)
          for(let q=-2.4;q<2.6;q+=.39)pipe(steel,x+q,.59,z+1.941*s,.188,.06,'z')
        }
        pipe(mid,x,1.21,z,1.22,.27)
        if(x>65){box(red,x-1.58,2.08,z,2.66,1.49,3.23);box(blue,x+1.07,2.46,z+.8,2.2,2.3,1.47)}
        if(x>79){box(red,x+.84,3.75,z-1,11.35,.76,.7);pipe(steel,x+.92,4.23,z-.9,.16,10.5,'x')}
        shadow(x,z,8,5.3)
      }
    }
  }else{
  const lorry=pumpTruck(new T.Group(),m,false), fleet=new Map()
  lorry.truck.updateMatrixWorld(true)
  function vehicle(x,z,level,yaw=0){
    const offset=new T.Matrix4().makeRotationY(yaw).setPosition(x,.075,z)
    for(const [i,unit] of lorry.units.entries())if(i<=level)unit.traverse(o=>{
      if(!o.isMesh)return
      const key=o.geometry.uuid+o.material.uuid
      if(!fleet.has(key))fleet.set(key,{o,transforms:[]})
      for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
        const a=new T.Matrix4()
        if(o.isInstancedMesh)o.getMatrixAt(k,a)
        fleet.get(key).transforms.push(a.premultiply(o.matrixWorld).premultiply(offset))
      }
    })
    shadow(x,z,yaw?5.36:16,yaw?16:5.36)
  }
  for(let i=0;i<3;i++){
    const z=14.15+i*10.94
    if(i===1)continue
    for(let s of sides){
      box(white,57,.033,z+s*2.84,49,.028,.083)
      for(let j=34;j<80;j+=.85)box(mid,j,.043,z+s*2.6,.41,.02,.137)
      box(dark,57,.035,z+s*.923,49,.069,.165)
    }
    for(let j=0;j<3;j++){
      const x=40.14+16.55*j
      vehicle(x,z,[1,3,5][j])
      cabinet(x-5,z+4,3,1.79)
      railing(x+1,z+3.71,5)
      for(let k=0;k<5;k++)box(steel,x+k*.67,.17+.28*k,z+4.22,.65,.24,1.54)
    }
  }
  for(let x of [86,91,96])for(let z of [18.7,35.5])vehicle(x,z,5,PI/2)
  for(let x of [40,57,74,91])vehicle(x,51,5)
  for(const {o,transforms} of fleet.values()){
    const inst=new T.InstancedMesh(o.geometry,o.material,transforms.length)
    inst.castShadow=inst.receiveShadow=true
    transforms.forEach((a,i)=>inst.setMatrixAt(i,a));root.add(inst)
  }
  }
  // Open roof bays supported on runway I-sections. Leave the central road clear.
  for(let sign of sides){
    for(let [a,b] of [[-103,-46.99],[-36,20],[32,99.5]]){
      const n=4,h=13.42,z1=sign*8,z2=sign*56.24
      for(let z of [z1,z2]){
        for(let j=0;j<=n;j++)pillar(a+(b-a)*j/n,z,h)
        truss(a,b,z,h)
        for(let y of [h-.4,h-.76,h-1.12]){
          pipe(steel,(a+b)/2,y,z+.52,.112,b-a,'x',false)
          for(let x=a;x<b;x+=2.68)pipe(mid,x,y,z+.52,.16,.145,'x',false)
        }
      }
      const z=sign*32.06
      for(let j of [0,2,4]){
        const x=a+(b-a)*j/n
        if(!(a===-36&&j===2&&sign>0))pillar(x,z,h)
        for(let side of sides)box(mid,x+side*.224,h+.63,z,.103,.117,48.4)
        box(steel,x,h+.179,z,.17,.685,48.5)
        for(let k=-23;k<24;k+=4)box(0xa6c2ce,x,h-.38,z+k,.237,.1,2.51,null,true)
      }
      const x=a+(b-a)*(sign>0?.18:.71),t=sign>0?22:41
      for(let s of sides){
        box(rig?0xc78635:red,x+s*.86,h+1.53,z,.68,1.29,49.8)
        box(white,x+s*.86,h+2.21,z,.734,.089,49.86)
        for(let k=-24;k<=24;k+=1.47)box(steel,x+s*1.225,h+1.51,z+k,.075,1.34,.086)
        for(let k=-24;k<=24;k+=2)box(white,x+s*1.2,h+2.65,z+k,.055,.97,.055)
        box(mid,x+s*1.2,h+3.19,z,.071,.089,48)
        for(let j of sides)pipe(black,x+s*.565,h-2.99,t*sign+j*.593,.046,9.88,'y',false)
      }
      box(steel,x,h+2.38,sign*t,3.58,.395,3.95)
      box(gold,x,h+2.94,sign*t,2.63,.848,2.8)
      box(gold,x,h-7.82,sign*t,1.46,.817,1.52)
      shadow(x,t*sign,5,4)
    }
  }
  // Walkways, service feeds and inspection boundaries, all in the same
  // production hall. Clearances stay open toward the operator side.
  stationsXZ.forEach(([cx,cz],i)=>{
    if(rig&&i===3)return
    const span=[11,12,16,12,16,32][i], depth=[3.36,3.65,6.24,3.47,4,4.88][i]
    const far=cz-depth
    const side=cx-span*.5
    for(const s of sides){
      box(line,cx,.022,cz+s*depth,span,.009,.068)
      box(mid,cx+s*span*.5,.02,cz,.054,.009,depth*2)
      for(let k=0;k<7;k++)box(line,cx+s*(span*.5-.25-k*.26),.027,cz+depth+.22,.10,.012,.41,[0,-.65,0])
    }
    if(i!==0){
      const len=Math.floor(span/2)
      for(let k=0;k<=len;k++){
        const x=side+2*k
        box(black,x,1.16,far,.108,2.32,.108)
        box(gold,x,1.92,far,.118,.48,.118)
        box(steel,x,.056,far,.266,.11,.266)
        if(k===len||k===1)continue
        for(let y of [.24,1.2,2.21])box(dark,x+1,y,far,2,.053,.065)
        for(let n=1;n<16;n++)box(black,x+n*.125,1.22,far,.014,2,.014)
        for(let n=1;n<11;n++)box(black,x+1,.24+n*.18,far,2,.014,.014)
      }
    }
    if(i!==0&&i!==5)cabinet(side+.55,far-.83,2,1.96)
    const name=rig?['MILLING','CNC CUT','BEVEL','MAST WELD','COATING','RIG FIT'][i]:['NESTING','LASER CUT','TRANSFER','WELD CELL','PAINT LINE','ASSEMBLY'][i]
    decal(detail,'0'+(rig?[4,1,2,3,5,6][i]:(i+1))+'    /    '+name,cx,.052,cz+depth+.68,3.81,.43,'#b7bdc0','floor')
    if(i===3||i===4||i===1){
      const x=side+span-1.3
      box(dark,x,2.22,far+.09,2.56,.58,.09)
      decal(detail,'0'+(rig?[4,1,2,3,5,6][i]:(i+1))+'    '+name,x,2.23,far+.146,2.35,.375)
      box(0xf0cd82,x,2.535,far+.13,2.62,.055,.12,null,true)
    }
  })
  // Building envelope and continuous utilities
  for(let x=-106;x<106;x+=4){
    if(rig&&[12,-42].some(cx=>Math.abs(x-cx)<=4))continue
    box(steel,x,7.33,-63.5,3.99,14.66,.24)
    box(dark,x,10.15,-63.288,3.85,4.63,.187)
    box(mid,x-1.92,7.5,-63.1,.22,15,.36)
    for(let k=-1;k<=1;k++)box(0x6b8498,x+k*1.24,10.2,-63.167,1.16,4.27,.076)
    box(white,x,10.73,-63.07,4,.068,.094)
    for(let k=0;k<3;k++)box(mid,x,5.73+k*.32,-62.93,4,.146,.23)
  }
  const bays=rig?['MILLING','MAST WELD','RIG FIT']:['NESTING','WELD CELL','ASSEMBLY']
  for(const [i,x] of [-75,-8,60].entries()){
    box(dark,x,10.4,-62.93,17,4.67,.29)
    decal(detail,bays[i],x,10.43,-62.755,14,2.5)
  }
  for(let s of sides){
    const x=105*s
    for(let i=0;i<4;i++)pipe(i===1?dark:mid,x+s*i*.448,1.84,0,.174,124,'z')
    for(let z=-61;z<=61;z+=3){
      box(steel,x+.624*s,.866,z,.33,1.73,.25)
      box(mid,x+.624*s,1.55,z,2.16,.17,.29)
    }
    for(let x=-105;x<104;x+=7){
      if(rig&&[-42,26,86].some(cx=>Math.abs(x+3-cx)<7))continue
      railing(x,63,6)
      box(black,x+3,.045,62.37,6.84,.09,.422)
    }
  }
  batch(detail)
  for(const {parent,kind,lit,enamel,parts} of batches.values()){
    const mesh=new T.InstancedMesh(shapes[kind],kind==='shadow'?shadowMat:lit?light:enamel?coat:paint,parts.length)
    parts.forEach(([mat,c],i)=>{mesh.setMatrixAt(i,mat);if(kind!=='shadow')mesh.setColorAt(i,new T.Color(c))})
    mesh.receiveShadow=kind!=='shadow'&&!lit
    mesh.castShadow=parent===root&&mesh.receiveShadow
    parent.add(mesh)
  }
  const glow=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 st;void main(){float d=length(st-.5);float a=pow(max(1.-2.*d,0.),3.);gl_FragColor=vec4(vec3(.35,.67,1.)+pow(a,6.),min(a*2.,1.));}`})
  flashes.forEach(([x,y,z],i)=>{
    const g=new T.Mesh(shapes.shadow,glow);root.add(g);g.position.set(x,y+.26,z)
    movers.push((t,camera)=>{g.quaternion.copy(camera.quaternion);g.scale.setScalar(Math.sin(t*2+i)>0?3.65+Math.sin(t*35+i):.05)})
  })

  const lighting=lightHalls(root,centers,rig)
  const shell=rig?()=>{}:envelope(site)
  const routeOrder=[1,2,3,0,4,5]
  const routes=handoffs(root,rig?routeOrder.map(i=>stationsXZ[i]):stationsXZ)
  let focus=-1,flow=false,cover=0
  const animate=(time,camera,dt=.1,work,flowTime=time)=>{
    if(cover>=1)return
    movers.forEach(move=>move(time,camera,work))
    lighting.update(dt)
    routes(flowTime,flow,rig?routeOrder.indexOf(focus):focus)
  }
  animate.highlight=i=>{lighting.focus(i);focus=i}
  animate.schedule=on=>carts.forEach(o=>o.visible=!on)
  animate.flow=on=>{flow=on}
  animate.shell=v=>{cover=v;root.visible=v<1;shell(v)}
  animate.measure=lighting.measure
  animate.inside=lighting.inside
  return animate
}
