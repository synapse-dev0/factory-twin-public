import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const Pi=Math.PI, up=new T.Vector3(0,1,0)
export const vec=(x,y,z)=>new T.Vector3(x,y,z)
export const ease=(t,a=0,b=1)=>T.MathUtils.smoothstep(t,a,b)
export const ramp=(t,a=0,b=1)=>T.MathUtils.clamp((t-a)/(b-a),0,1)
export const side=[-1,1]
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
export const P=(c,m=.52,r=.33,extra={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...extra})
export function lamp(c,n=1){
  return new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(n)})
}
function load(path,x,y,srgb,ready){
  const tex=new T.TextureLoader().load(path,ready)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(x,y);tex.anisotropy=8
  if(srgb)tex.colorSpace=T.SRGBColorSpace
  return tex
}
export function palette(ready){
  const rough=load('/pbr/metal_plate_02_Rough.jpg',1,1,false,ready)
  const brushed={roughnessMap:rough,bumpMap:rough,bumpScale:.0035}
  const floor=P(0x939da5,.15,.68,{
    map:load('/pbr/hangar_concrete_floor_Diffuse.jpg',6,4,true,ready),
    roughnessMap:load('/pbr/hangar_concrete_floor_Rough.jpg',6,4,false,ready)})
  floor.bumpMap=floor.roughnessMap;floor.bumpScale=.019
  const M={
    floor,rough,alloy:P(0xaab3bf,.84,.49,brushed), lathe:P(0xdbdfe3,.92,.19),
    iron:P(0x515963,.83,.54,brushed), carbon:P(0x25292e,.69,.44), rubber:P(0x101217,.03,.76),
    shell:P(0xbcc2c6,.55,.32), graphite:P(0x373c41,.54,.34), base:P(0x59616b,.46,.54),
    paint:P(0xc6cdd0,.47,.44,brushed), amber:P(0xcc8d34,.49,.32,brushed), caution:P(0xc29949,.4,.42,brushed),
    hot:P(0x953731,.49,.365,brushed), orange:P(0xbe6828,.26,.45,brushed), cable:P(0x141619,.17,.54),
    copper:P(0xb96a40,.77,.26), glass:P(0x384d56,.62,.115),
    glow:lamp(0xffab38,2.4),led:lamp(0xc9e5ff,2.4),green:lamp(0x8cffc5,2.1),screen:lamp(0x2c4a60),
    passive:P(0x5e829d,.39,.37,{transparent:true,opacity:.58,depthWrite:false}),
    selection:P(0xff9611,.12,.25,{emissive:0xe46802,emissiveIntensity:.78,transparent:true,opacity:.65,depthWrite:false}),
    trace:lamp(0xff8407,1.5),blue:lamp(0xb9edff,4)
  }
  return M
}
export function mesh(parent,geo,mat,x=0,y=0,z=0){
  const o=new T.Mesh(geo,mat)
  o.position.set(x,y,z);o.castShadow=!mat.isMeshBasicMaterial&&!mat.transparent;o.receiveShadow=!mat.isMeshBasicMaterial
  parent.add(o);return o
}
const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,32),hex=new T.CylinderGeometry(1,1,1,6)
export function box(p,m,x,y,z,w,h,d,r=0){
  const o=mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):cube,m,x,y,z)
  if(!r)o.scale.set(w,h,d)
  return o
}
export function shaft(p,m,x,y,z,r,h,axis='y',bolt=false){
  const o=mesh(p,bolt?hex:cyl,m,x,y,z);o.scale.set(r,h,r)
  if(axis==='z')o.rotation.x=Pi/2
  if(axis==='x')o.rotation.z=Pi/2
  return o
}
export function aim(o,a,b){const delta=b.clone().sub(a);o.position.lerpVectors(a,b,.5);o.scale.y=Math.max(.00001,delta.length());o.quaternion.setFromUnitVectors(up,delta.normalize());return o}
export function strut(p,m,a,b,w,d){
  const o=d?box(p,m,0,0,0,w,1,d):shaft(p,m,0,0,0,w,1)
  return aim(o,vec(...a),vec(...b))
}
export function tube(p,m,points,r,steps=28){
  return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>vec(...a))),steps,r,8,false),m)
}
export function bolts(p,m,x,y,z,r,count,size=.038,axis='y'){
  for(let i=0;i<count;i++){
    const a=i*2*Pi/count,dx=r*Math.cos(a),dz=r*Math.sin(a)
    shaft(p,m,x+dx,y+(axis==='z'?dz:0),z+(axis==='z'?0:dz),size,size*1.26,axis,true)
  }
}
// Combine static repetitions while retaining separate articulated joints.
export function batch(p){
  const buckets=new Map()
  for(const o of [...p.children]){
    if(!o.isMesh||o.isInstancedMesh||o.material.transparent||o.userData.dynamic)continue
    o.updateMatrix()
    const id=o.material.uuid+'-'+o.geometry.uuid
    if(!buckets.has(id))buckets.set(id,[])
    buckets.get(id).push(o)
  }
  for(const items of buckets.values()){
    if(items.length<3)continue
    const first=items[0],o=new T.InstancedMesh(first.geometry,first.material,items.length)
    items.forEach((v,i)=>{o.setMatrixAt(i,v.matrix);p.remove(v)})
    o.castShadow=first.castShadow;o.receiveShadow=first.receiveShadow;p.add(o)
  }
  return p
}
export function decal(parent,text,x,y,z,width,height,color='#dadfe2',face='front',bg=''){
  const canvas=document.createElement('canvas')
  canvas.height=96;canvas.width=Math.round(width/height*96)
  const ctx=canvas.getContext('2d')
  function write(value){
    ctx.clearRect?.(0,0,canvas.width,96)
    if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,96)}
    ctx.font='600 75px Inter, "Noto SC Twin", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle=color;ctx.fillText(value,canvas.width/2,51,canvas.width-14)
  }
  write(text)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  const m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
  const o=mesh(parent,new T.PlaneGeometry(width,height),m,x,y,z)
  const labels={'MAIN SHOP':'主厂房','ENGINEERING':'制造办公室','MILLING':'机械加工','CNC CUT':'套料切割','BEVEL':'下料件加工','MAST WELD':'结构件焊接','COATING':'涂装','RIG FIT':'主机装调','NESTING':'智能套料','LASER CUT':'数控切割','WELD CELL':'机器人焊接','TRANSFER':'转运区','PAINT LINE':'喷涂固化','ASSEMBLY':'整车总装','PICK':'取料','DROP':'卸料','AXIS':'轴'}
  const term=Object.keys(labels).find(k=>text.includes(k))
  if(term)o.userData.translate=zh=>{write(zh?text.replace(term,labels[term]):text);tex.needsUpdate=true}
  if(face==='floor')o.rotation.x=-Pi/2
  if(face==='right')o.rotation.y=Pi/2
  return o
}
export function conveyor(p,m,x,z,len,w,h=1){
  const g=group(p,x,0,z)
  for(const s of side){
    const b=s*w/2
    box(g,m.graphite,0,h-.2,b,len,.34,.15);box(g,m.alloy,0,h-.045,b,len,.05,.17)
    for(let u=-len/2+.22;u<len/2;u+=1.12){
      box(g,m.iron,u,h/2,b,.12,h,.14)
      box(g,m.alloy,u,.05,b,.3,.1,.32)
      for(let v of [-.11,.11])shaft(g,m.lathe,u+v,.12,b,.035,.046,'y',true)
    }
  }
  for(let u=-len/2+.16;u<len/2;u+=.275){
    shaft(g,m.alloy,u,h-.11,0,.11,w,'z')
    shaft(g,m.lathe,u,h-.11,0,.05,w+.23,'z')
  }
  return batch(g)
}
export function cabinet(p,m,x,z,n=1){
  const g=group(p,x,0,z)
  for(let j=0;j<n;j++){
    const a=j*.94
    box(g,m.iron,a,.13,0,.94,.26,.77)
    box(g,m.shell,a,1.28,0,.934,2.12,.72,.015)
    box(g,m.alloy,a,1.28,.367,.9,2.06,.035)
    box(g,m.carbon,a-.33,1.17,.42,.032,.29,.058)
    for(let i=0;i<8;i++)box(g,m.iron,a,1.84+i*.04,.39,.58,.013,.014)
    for(let i=0;i<3;i++)shaft(g,[m.green,m.amber,m.hot][i],a-.12+i*.12,1.58,.409,.032,.05,'z')
    box(g,m.caution,a+.18,.8,.394,.2,.14,.02)
  }
  return batch(g)
}
export function rail(p,m,x,z,len,h=1.13){
  for(let i=0;i<=len;i+=1.5){
    box(p,m.caution,x+i,h*.5,z,.065,h,.065)
    box(p,m.graphite,x+i,.1,z,.15,.2,.15)
  }
  for(let y of [.58,h])shaft(p,m.caution,x+len/2,y,z,.034,len,'x')
}
export function hall(p,m,mini=false){
  const g=group(p),z=mini?-21:-35
  const w=mini?76:92
  if(!mini){
    box(g,m.floor,0,-.12,0,94,.24,76)
    for(let i=-21;i<=21;i+=3.5){
      box(g,m.base,i,.002,0,.012,.004,40)
      box(g,m.base,0,.002,i,57,.004,.012)
    }
    for(let a of [-6,-5.75,5,5.18])box(g,m.caution,0,.006,a,45,.009,.055)
    for(let k=-14;k<=14;k++)box(g,m.paint,k,.008,6.5,.53,.011,.068)
    for(let s of side){
      for(let j=-2;j<3;j++)cabinet(g,m,s*21,j*6,3)
      rail(g,m,s*8.75-3,-5.4,6)
    }
    cabinet(g,m,-12,-13.9,6);cabinet(g,m,7,-13,5)
    for(let i of [-1,1])for(let j of [-1,1]){
      const a=group(g,i*13.5,0,j*2)
      for(let k=0;k<7;k++)box(a,m.alloy,0,.1+k*.13,0,4,.11,2.4)
      batch(a)
    }
  }
  for(let j=0;j<(mini?1:4);j++){
    const wall=group(g);wall.rotation.y=j*Pi*.5
    const b=j%2?-44:z,H=mini?8:15
    box(wall,m.graphite,0,H/2,b,w,H,.28)
    for(let i=-w/2;i<w/2;i+=.48)box(wall,m.base,i,H/2,b+.16,.048,H,.052)
    for(let i=-w/2;i<=w/2;i+=4){
      box(wall,m.base,i,H/2,b+.31,.25,H,.46)
      box(wall,m.shell,i,H/2,b+.55,.42,H,.07)
      box(wall,m.caution,i,1,b+.54,.46,2,.12)
      for(let k=0;k<4;k++)box(wall,m.carbon,i,.28+.47*k,b+.62,.48,.16,.05)
      if(i+4>w/2+.01)continue
      for(let k=0;k<5;k++)for(let l=0;l<2;l++){
        box(wall,mini?m.glass:m.screen,i+.56+k*.72,H-2.95+l*1.16,b+.24,.67,1.08,.08)
      }
      box(wall,m.led,i+2,H-.9,b+.52,2.8,.062,.1)
    }
    for(let l=0;l<4;l++){
      const y=H-4.6-l*.26
      shaft(wall,l===1?m.hot:m.alloy,0,y,b+.66,.082,w,'x')
      for(let x=-w/2;x<w/2;x+=2)shaft(wall,m.iron,x,y,b+.66,.108,.089,'x')
    }
    for(let y of [H-4.05,H-.45])box(wall,m.iron,0,y,b+.43,w,.22,.5)
    if(!j){
      box(wall,m.graphite,0,H-2.32,b+.62,11,2.42,.22)
      decal(wall,'MAIN SHOP',0,H-2.32,b+.745,8.9,1.73)
    }
    if(!mini)wall.name="wall"+j
    batch(wall)
  }
  if(!mini){
    const roof=group(g);roof.name="roof"
    for(let z of [-33,-27,-21,-15,-9,-4,1,6,11,17,23,29,35]){
      for(let y of [13.3,14.5])box(roof,m.shell,0,y,z,88,.14,.22)
      for(let x=-43;x<43;x++)strut(roof,m.alloy,[x,13.3+(x%2?1.2:0),z],[x+1,13.3+(x%2?0:1.2),z],.095,.1)
      for(let x=-36;x<40;x+=5)box(roof,m.led,x,13.16,z,3.6,.07,.37)
    }
    box(roof,m.base,0,14.86,0,92,.2,73)
    batch(roof);roof.traverse(o=>o.castShadow=false)
    const girder=group(g);girder.name="girder"
    // Repeated structural bays and a second production aisle behind the work cell.
    for(let z of [-10,-22,-32]){
      for(let i=-36;i<=36;i+=12){
        box(girder,m.iron,i,6.66,z,.32,13.32,.47)
        for(let side of [-1,1])box(girder,m.alloy,i,6.66,z+side*.245,.62,13.32,.065)
        box(girder,m.iron,i,.32,z,.83,.64,.83)
        for(let j=0;j<5;j++)box(girder,j%2?m.rubber:m.caution,i,.72+.286*j,z+.29,.625,.28,.036)
        for(let side of [-1,1])strut(girder,m.base,[i,9.44,z],[i+side*2.11,12.92,z],.18,.24)
      }
      for(let j=0;j<4;j++)shaft(girder,j===2?m.hot:m.alloy,0,8.73+j*.24,z+.52,.087,81,'x')
      box(girder,m.iron,0,8.36,z+.29,82,.21,.79)
      for(let i=-38;i<40;i+=2.45)box(girder,m.graphite,i,9.02,z+.576,.063,1.18,.33)
      box(girder,m.base,0,12.46,z,82,1.16,.68)
      for(let x=-38;x<40;x+=1.09)box(girder,m.alloy,x,12.46,z+.385,.068,1.16,.12)
      for(let x of [-24,-12,0,12,24])decal(girder,'32 t',x,12.45,z+.46,1.55,.64)
    }
    for(let x of [-30,-12,12,30]){
      for(let k of [-1,1]){
        box(girder,m.hot,x+.69*k,10.5,-22,.55,.98,25)
        box(girder,m.alloy,x+.69*k,11.02,-22,.64,.067,25)
        shaft(girder,m.cable,x+.55*k,7.88,-18,.029,5.18)
      }
      box(girder,m.amber,x,5.39,-18,1.41,.59,.98)
    }
    for(let x of [-27,-15,-3,9,21]){
      for(let z of [-28,-18]){
        conveyor(girder,m,x,z,10.41,2.46)
        for(let a of [-3.4,0,3.4]){
          box(girder,m.graphite,x+a,1.39,z,2.7,.77,2.3)
          for(let k=0;k<5;k++)box(girder,m.alloy,x+a,1.91+.105*k,z,2.56,.074,2.09)
        }
        for(let k of [-1,1]){
          box(girder,m.shell,x+4.5*k,2.25,z,.65,4.5,1.3)
          box(girder,m.iron,x+4.5*k,2.36,z+.69,.36,4.23,.088)
          shaft(girder,m.green,x+4.5*k,4.76,z,.048,.38)
        }
        box(girder,m.base,x,4.04,z,9.4,.61,1.26)
        box(girder,m.led,x,3.71,z+.52,8.5,.047,.13)
        box(girder,m.iron,x-1.65,3.39,z,1.34,.79,1.98)
        rail(girder,m,x-5,z+2.12,10.5)
      }
    }
    // Segmented wire screens, safety posts and workshop services.
    for(let i=-5;i<=5;i++){
      const x=i*2.55
      box(girder,m.graphite,x,1.17,-7.72,.104,2.34,.113)
      box(girder,m.caution,x,1.88,-7.72,.112,.53,.125)
      box(girder,m.iron,x,.087,-7.72,.284,.174,.26)
      if(i===5||i===-2||i===2)continue
      for(let y of [.27,1.18,2.22])box(girder,m.iron,x+1.275,y,-7.72,2.55,.05,.073)
      for(let k=1;k<22;k++)box(girder,m.graphite,x+k*2.55/22,1.23,-7.72,.013,1.94,.013)
      for(let k=1;k<16;k++)box(girder,m.graphite,x+1.275,.27+k*.121,-7.72,2.5,.012,.012)
    }
    for(let i of [-9,5]){
      cabinet(girder,m,i,-9.4,3)
      box(girder,m.caution,i,2.46,-9.44,.41,.24,.06)
      shaft(girder,m.green,i+1,2.68,-9.41,.05,.36)
    }
    for(let x of [-34,-23,22,34])for(let k=0;k<3;k++){
      const z=-6+k*6
      box(girder,m.iron,x,3.25,z,6,6.5,2.9)
      for(let j=0;j<5;j++)box(girder,m.alloy,x,1.23+j*1.19,z+1.5,6,.18,.28)
    }
    batch(girder)
  }
  return batch(g)
}
