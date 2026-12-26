// IRB 6700-200/2.60 visual links, adapted from ROS-Industrial.
// Coordinates converted from ROS Z-up to Three Y-up. Dimensions in metres
// before applying the illustration's common cell scale. See ABB-LICENSE.txt.
import * as T from 'three'
import source from './assets/irb6700'
import {vec,group,mesh,shaft,bolts,box,tube,aim,batch,decal} from './workshop'
const cache=new Map()
function link(i,lod){
  const k=i*2+Number(lod)
  if(cache.has(k))return cache.get(k)
  const data=source[i][+lod]
  let bytes
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(data)
  else{
    const decoded=atob(data)
    bytes=new Uint8Array(decoded.length)
    for(let j=0;j<decoded.length;j++)bytes[j]=decoded.charCodeAt(j)
  }
  const [n]=new Uint16Array(bytes.buffer,0,2),g=new T.BufferGeometry()
  const x=new Int16Array(bytes.buffer,4,n*3)
  const positions=new Float32Array(x.length)
  for(let j=0;j<x.length;j++)positions[j]=x[j]/20000
  g.setAttribute('position',new T.BufferAttribute(positions,3))
  g.setAttribute('normal',new T.BufferAttribute(new Int16Array(bytes.buffer,4+6*n,n*3),3,true))
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,4+12*n),1))
  cache.set(k,g)
  return g
}
const pi=Math.PI
export function robot(parent,m,x,z,paint=false,small=false,finish=null){
  const base=group(parent,x,0,z),coating=finish||(paint?m.paint:m.orange)
  const scale=small?1.34:paint?1.48:1.38
  base.scale.setScalar(scale)
  const rotate=group(base,0,.78,0)
  const shoulder=group(rotate,.32),elbow=group(shoulder,0,1.125)
  const forearm=group(elbow,0,.20),wrist=group(forearm,1.1425)
  const flange=group(wrist,.20),cylinder=group(rotate,-.349,-.142,.194)
  ;[base,rotate,shoulder,elbow,forearm,wrist,flange,cylinder].forEach((p,j)=>{
    mesh(p,link(j,small),[m.iron,coating,coating,coating,coating,m.graphite,m.lathe,m.base][j])
  })
  const ram=shaft(rotate,m.lathe,0,0,0,.033,1)
  const length=paint?.295:.35
  if(m.atomizer){
    // The bell lip is the IK datum. Feed, air and return lines follow the wrist.
    for(const [x,r,h,mat] of [[.016,.109,.03,m.iron],[.051,.092,.04,m.alloy],[.126,.069,.112,m.shell],[.193,.06,.031,m.graphite],[.237,.044,.061,m.alloy],[.272,.056,.018,m.carbon],[.288,.048,.014,m.lathe]])
      shaft(flange,mat,x,0,0,r,h,'x')
    for(const s of [-1,1]){
      tube(flange,s>0?m.cable:m.copper,[[-.04,.066,s*.084],[.05,.141,s*.087],[.122,.124,s*.071],[.162,.051,s*.02]],.009)
      tube(forearm,m.cable,[[0,.077,s*.117],[.211,.264,s*.16],[.894,.196,s*.153],[1.18,.071,s*.105]],.019)
    }
    if(m.fineBell){
      for(const x of [.091,.099,.159])shaft(flange,m.graphite,x,0,0,.07,.003,'x')
      shaft(flange,m.carbon,.294,0,0,.032,.002,'x')
      shaft(flange,m.copper,.294,0,0,.014,.0021,'x')
      for(let i=0;i<12;i++){
        const a=i*pi/6
        shaft(flange,m.carbon,.294,.04*Math.sin(a),.04*Math.cos(a),.003,.0022,'x',true)
      }
      batch(flange)
    }
    group(flange,length,0,0).name='Atomizer lip'
  }else if(m.gun){
    group(flange,length,0,0).name='Contact wire'
    // Swaged torch neck, socket rings, shielding cup, copper tip and wire.
    for(const [a,r,d,c] of [[.008,.112,.016,m.graphite],[.032,.091,.032,m.lathe],[.072,.079,.05,m.carbon],[.108,.066,.022,m.lathe],[.135,.049,.036,m.iron],[.155,.052,.008,m.lathe],[.248,.031,.03,m.iron],[.262,.033,.01,m.lathe],[.29,.026,.046,m.copper],[.312,.023,.007,m.lathe],[.321,.011,.017,m.copper],[.34,.002,.02,m.lathe]])
      shaft(flange,c,a,0,0,r,d,'x')
    tube(flange,m.graphite,[[.15,0,0],[.18,-.008,0],[.21,-.019,0],[.24,0,0]],.023)
    tube(flange,m.cable,[[.03,.067,0],[.101,.127,0],[.174,.122,0],[.202,.016,0]],.013)
    for(let k=0;k<6;k++)shaft(flange,m.lathe,.049,.079*Math.sin(k*pi/3),.079*Math.cos(k*pi/3),.009,.014,'x',true)
    for(let j=0;j<3;j++){
      const z=.047*j-.04
      tube(forearm,m.rubber,[[-.09,.128,z],[.118,.248,z],[.49,.218,z],[.90,.186,z],[1.133,.056,z]],.023)
      tube(shoulder,m.carbon,[[.076,-.08,.205],[.26,.23,.202+z],[.21,1.02,.25+z],[.09,1.28,.242+z]],.022)
    }
    for(let i=0;i<4;i++)box(forearm,m.iron,.169+i*.236,.24-i*.019,.012,.029,.061,.17)
  }else for(const [a,r,d,c] of [[.009,.112,.018,m.carbon],[.034,.087,.032,m.alloy],[.086,.071,.072,m.graphite],[.135,.054,.03,m.lathe],[.178,.036,.066,m.copper],[(length+.208)/2,.021,length-.208,m.lathe],[length-.035,.03,.068,paint?m.carbon:m.copper]])shaft(flange,c,a,0,0,r,d,'x')
  tube(forearm,m.cable,[[-.12,.085,.08],[.14,.213,.096],[.34,.203,.106],[.916,.14,.086],[1.09,.055,.135]],.026,14)
  tube(shoulder,m.cable,[[.096,-.1,.21],[.237,.026,.238],[.212,.952,.29],[.15,1.234,.254],[-.075,1.34,.167]],.029,16)
  if(!small){
    box(base,m.graphite,-.125,-.047,0,1.16,.092,.839,.02)
    for(const dx of [-.644,.38])for(const dz of [-.363,.363])shaft(base,m.lathe,dx,.016,dz,.031,.039,'y',true)
    for(let d of [-1,1]){
      tube(forearm,m.cable,[[-.14,.08,.067*d],[-.01,.206,.074*d],[.215,.213,.075*d],[.812,.16,.067*d],[1.017,.1,.052*d],[1.105,.019,.084*d]],.017)
      for(let i=0;i<5;i++)box(forearm,m.carbon,.166+i*.155,.187-i*.012,.064*d,.017,.05,.053)
    }
    shaft(shoulder,m.graphite,0,1.126,.418,.118,.025,'z')
    bolts(shoulder,m.lathe,0,1.126,.435,.097,10,.008,'z')
    shaft(rotate,m.iron,.32,0,-.343,.133,.036,'z')
    bolts(rotate,m.lathe,.32,0,-.366,.103,10,.011,'z')
    if(m.weldBay){
      // Separate parts ride their respective links. The drive, harness
      // guides and wrist must not move the wire's kinematic endpoint.
      // Close the open bore in the source link with a reduction gear,
      // bolted faceplate and grease cover fixed to the shoulder pivot.
      for(const [z,r,h,mat] of [[.24,.152,.203,m.iron],[.343,.163,.021,m.graphite],
        [.356,.14,.009,m.alloy],[.367,.132,.018,m.base],[.38,.083,.019,m.carbon],
        [.391,.064,.006,m.iron],[.396,.057,.005,m.graphite]]){
        shaft(shoulder,mat,0,0,z,r,h,'z')
      }
      bolts(shoulder,m.lathe,0,0,.381,.111,12,.01,'z')
      box(shoulder,m.graphite,.031,.523,.399,.218,.105,.044,.009)
      decal(shoulder,'J2   /   06',.031,.523,.422,.168,.052,'#ebeff1','front','#232832')
      for(const d of [-1,1]){
        shaft(shoulder,m.alloy,.031+.094*d,.523,.422,.006,.006,'z',true)
        for(const y of [.371,.68,.854]){
          shaft(shoulder,m.graphite,.027+.085*d,y,.383,.015,.063,'z')
          shaft(shoulder,m.lathe,.027+.085*d,y,.417,.009,.007,'z',true)
        }
      }
      for(const [z,r,h,mat] of [[.421,.137,.014,m.iron],[.442,.081,.022,m.carbon],[.454,.062,.008,m.iron],[.46,.051,.009,m.graphite]]){
        shaft(shoulder,mat,0,1.126,z,r,h,'z')
      }
      for(const [x,r,mat] of [[.39,.119,m.graphite],[.406,.12,m.iron],[.425,.116,m.carbon],[.913,.135,m.graphite],[.932,.138,m.alloy]]){
        shaft(forearm,mat,x,0,0,r,.016,'x')
      }
      for(const [x,y] of [[.229,.24],[.62,.211],[.906,.185]]){
        box(forearm,m.graphite,x,y+.006,0,.033,.085,.183,.007)
        for(const d of [-1,1])shaft(forearm,m.lathe,x,y+.05,d*.071,.009,.012,'y',true)
        box(forearm,m.iron,x,y*.58,0,.049,y*.77,.082)
      }
      shaft(forearm,m.iron,1.1425,0,.191,.085,.024,'z')
      shaft(forearm,m.graphite,1.1425,0,.205,.071,.009,'z')
      bolts(forearm,m.lathe,1.1425,0,.215,.058,8,.006,'z')
      tube(forearm,m.cable,[[.1,.18,.081],[.18,.146,.129],[.51,.105,.128],[.85,.12,.142],[1.08,.071,.146]],.013)
      tube(flange,m.cable,[[.014,.063,-.045],[.073,.099,-.073],[.141,.081,-.059],[.161,.026,-.017]],.009)
    }else decal(shoulder,'AXIS   02',-.009,.516,.371,.249,.062,'#d9dadb','front','#232832')
    tube(wrist,m.rubber,[[-.067,.025,.099],[.052,.151,.119],[.232,.171,.096],[.306,.046,.011]],.019)
    for(const node of [base,rotate,shoulder,forearm,wrist,flange])batch(node)
  }
  const A=1.125,B=Math.hypot(1.1425,.2),bias=Math.atan2(.2,1.1425)
  const pitch=paint?-pi/2:-1.016,offset=length+.20
  return function solve(tip){
    const dx=(tip.x-x)/scale,dz=(tip.z-z)/scale
    const r=Math.hypot(dx,dz)-.32-offset*Math.cos(pitch),h=tip.y/scale-.78-offset*Math.sin(pitch)
    const joint=-Math.acos(T.MathUtils.clamp((r*r+h*h-A*A-B*B)/(2*A*B),-1,1))
    const a=Math.atan2(h,r)-Math.atan2(B*Math.sin(joint),A+B*Math.cos(joint))
    const b=a+joint-bias
    rotate.rotation.y=-Math.atan2(dz,dx)
    shoulder.rotation.z=a-pi/2
    elbow.rotation.z=b-shoulder.rotation.z
    wrist.rotation.z=pitch-b
    const pivot=vec(.32+.5*Math.cos(a),.5*Math.sin(a),.194)
    cylinder.rotation.z=Math.atan2(pivot.y+.142,pivot.x+.349)-.20897
    aim(ram,cylinder.position,pivot)
  }
}
