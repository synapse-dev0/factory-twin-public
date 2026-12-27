// This is a compressed visual station rehearsal. The stock and contours
// come from the released drawing and the cutter reads its frozen NC blocks.
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {studioEnvironment} from './productFinish'
import {ncAt} from './ncPlan'
import {bindContextGuard,disposeSceneResources} from './webglGuard.js'

const sprayTarget=new T.Color(0xffb319)

export function mountLinkedCell(host,o,step){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.04,90)
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  let lost=false
  const unbindContext=bindContextGuard(renderer.domElement,{
    onLost:()=>{lost=true},
    onRestored:()=>{lost=false;draw()}
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65))
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.08
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  scene.environment=studioEnvironment()
  host.appendChild(renderer.domElement)
  const orbit=new OrbitControls(camera,renderer.domElement)
  orbit.maxPolarAngle=1.46;orbit.enablePan=false;orbit.minDistance=2;orbit.maxDistance=21
  const code=step.code,cut=code==='CUT',sheet=cut||code==='STOCK'
  const board=o.layout?.boards[o.pieces[0]?.sheet||0],entry=board?.items.find(a=>a.row.id===o.doc)||board?.items[0]
  const milled=o.route.findIndex(a=>a.code==='MILL'||a.code==='OUT')
  const row=milled>=0&&o.route.indexOf(step)>milled&&o.part?.outline?o.part:entry?.row||o.part
  const [w,d,h]=sheet?[o.layout.w,o.layout.h,o.thick]:row?.dims||[500,360,50]
  const scale=5/Math.max(w,d),W=w*scale,D=d*scale,H=Math.max(.035,Math.min(.75,(h||60)*scale))
  const xyz=([x,z],y=0)=>new T.Vector3(x*scale-W/2,y,D/2-z*scale)
  const group=new T.Group();scene.add(group)
  function metal(color,roughness=.34,metalness=.79){return new T.MeshStandardMaterial({color,roughness,metalness})}
  const blue=metal(0x2a465d),rail=metal(0xb2c3cd,.26),edge=metal(0x61798a),steel=metal(0x87959f,.44),gold=metal(0xec9c19,.31,.42),rubber=metal(0x101d27,.63,.31),copper=metal(0xd37d44,.25)
  const green=new T.MeshBasicMaterial({color:0x72efdf}),amber=new T.MeshBasicMaterial({color:0xffab46})
  function mesh(g,m,x,y,z,parent=group){
    const a=new T.Mesh(g,m)
    a.position.set(x,y,z);a.receiveShadow=true;a.castShadow=true;parent.add(a);return a
  }
  const box=(x,y,z,a,b,c,m,p)=>mesh(new T.BoxGeometry(a,b,c),m,x,y,z,p)
  const shaft=(x,y,z,r,l,m,p,n=32)=>mesh(new T.CylinderGeometry(r,r,l,n),m,x,y,z,p)
  function chamfer(points,holes,m){
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x*scale-W/2,z*scale-D/2)))
    shape.closePath()
    for(const [x,z,r] of holes||[]){
      const path=new T.Path()
      path.absarc(x*scale-W/2,z*scale-D/2,r*scale,0,Math.PI*2,true)
      shape.holes.push(path)
    }
    const bevel=Math.min(.009,H*.14)
    const part=mesh(new T.ExtrudeGeometry(shape,{depth:H-2*bevel,bevelEnabled:true,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:38}),m,0,bevel,0)
    part.rotation.x=-Math.PI/2
    return part
  }
  function path(points,material,r=.008,y=H+.015){
    const curve=new T.CurvePath()
    const pts=points.map(p=>xyz(p,y))
    for(let i=1;i<pts.length;i++)if(pts[i].distanceTo(pts[i-1])>.00001)curve.add(new T.LineCurve3(pts[i-1],pts[i]))
    if(!curve.curves.length)return
    const geo=new T.TubeGeometry(curve,Math.max(44,points.length*2),r,6,false)
    return mesh(geo,material,0,0,0)
  }
  const base=W+.92,depth=D+.78
  box(0,-.36,0,base,.43,depth,blue)
  box(0,-.58,0,base+.09,.08,depth+.09,rubber)
  box(0,-.13,0,base-.02,.055,depth-.03,rail)
  for(let n=0;n<20;n++)box(base*((n+.5)/20-.5),-.055,0,base/20-.026,.105,depth-.04,edge)
  for(let n=0;n<9;n++)for(const side of [-1,1]){
    const x=(base-.38)*(n/8-.5),z=side*(depth/2-.105)
    shaft(x,0,z,.054,.017,rail);shaft(x,.02,z,.037,.032,rubber,group,6)
    shaft(x,-.33,side*depth/2,.042,.021,rail,group,6).rotation.x=Math.PI/2
  }
  for(const side of [-1,1]){
    box(0,-.21,side*(depth/2+.002),base*.93,.025,.01,rubber)
    box(-base*.36,-.21,side*(depth/2+.01),base*.17,.024,.012,gold)
  }
  const outline=row?.outline||[[0,0],[w,0],[w,d],[0,d]]
  const loops=sheet?[[0,0],[w,0],[w,d],[0,d]]:outline
  const part=chamfer(loops,sheet?[]:row?.holes,steel)
  if(code==='PAINT'&&o.file.coating&&row?.holes)for(const [x,y,r] of row.holes){
    const plug=shaft(0,0,0,r*scale,.025,rubber)
    plug.position.copy(xyz([x,y],H+.005))
  }
  const marks=[]
  if(cut){
    for(const block of board.blocks){
      const g=new T.BufferGeometry().setFromPoints(block.points.map(v=>xyz(v,H+.009)))
      const line=new T.Line(g,new T.LineBasicMaterial({color:0x425765}));group.add(line)
      marks.push([line,block])
    }
  }
  if(!sheet&&['WELD','PREP','MILL','ROUGH','SEMI'].includes(code)){
    for(const i of [-1,1])for(const j of [-1,1]){
      const pad=(i>0?2:0)+(j>0?1:0)
      const x=(W*.32+(step.offsets?.[pad]||0)*scale)*i,z=(D/2+.134)*j
      box(x,.09,z,.23,.18,.216,blue)
      shaft(x,H/2+.072,z,.055,H+.14,rail)
      box(x,H+.07,z-.17*j,.164,.08,.5,gold)
      shaft(x,H+.14,z,.085,.086,rubber,group,6)
      shaft(x,H+.016,z-.35*j,.052,.04,rail)
    }
  }
  const mobile=new T.Group();group.add(mobile)
  const lifter=['STOCK','SORT','PICK','BUF'].includes(code),weld=code==='WELD',paint=code==='PAINT',qc=['QC','FIRST','IPQC','OUT'].includes(code)
  if(lifter){
    box(0,.52,0,W*.79,.15,.28,gold,mobile)
    for(const side of [-1,1]){
      const x=side*W*.29
      box(x,.4,0,.145,.09,D*.66,blue,mobile)
      for(const j of [-1,1]){
        shaft(x,.24,j*D*.245,.042,.32,rail,mobile)
        shaft(x,.067,j*D*.245,.112,.115,rubber,mobile)
        shaft(x,.124,j*D*.245,.099,.036,copper,mobile)
      }
    }
    shaft(0,.76,0,.124,.36,rail,mobile)
  }else{
    const mill=['MILL','ROUGH','SEMI'].includes(code)
    for(const [y,r,l,m] of [[.12,.036,.175,copper],[.24,.08,.14,rail],[.34,.098,.09,rubber],[.51,.134,.25,mill?rail:gold],[.676,.149,.074,edge],[.82,.109,.24,rail]]){
      shaft(0,y,0,r*(mill?1.32:1),l,m,mobile)
    }
    for(let j=0;j<4;j++)shaft(0,.405+j*.042,0,.14,.009,rubber,mobile)
    box(0,.96,0,.37,.24,.33,blue,mobile)
    box(0,.965,.17,.21,.024,.015,green,mobile)
    const hose=new T.CatmullRomCurve3([new T.Vector3(.1,.5,0),new T.Vector3(.27,.7,.12),new T.Vector3(.21,1.23,0),new T.Vector3(0,1.07,-.12)])
    mesh(new T.TubeGeometry(hose,32,.026,10,false),rubber,0,0,0,mobile)
  }
  const scanner=qc&&box(0,H+.024,0,.022,.016,D,green)
  const spray=paint&&mesh(new T.CylinderGeometry(.015,.29,.36,26),new T.MeshBasicMaterial({color:0xffbc43,transparent:true,opacity:.22,depthWrite:false}),0,-.15,0,mobile)
  const hot=cut||weld||code==='PREP'
  const sparks=hot?Array.from({length:36},(_,i)=>shaft(0,0,0,.004,.02,i%3?amber:green,mobile,4)):[]
  const arc=new T.PointLight(weld?0x64d6ff:0xffaa55,0,.82)
  mobile.add(arc)
  const loop=[...outline,outline[0]]
  const bead=weld&&path(loop,rail,.021)
  if(weld)path(loop,edge,.028,.009)
  const key=new T.DirectionalLight(0xfff7ed,2.75)
  key.position.set(3,8,4);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,far:22})
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.008
  scene.add(key,new T.HemisphereLight(0xecf6ff,0x616975,1.1))
  const shadow=mesh(new T.PlaneGeometry(22,22),new T.ShadowMaterial({opacity:.38}),0,-.624,0)
  shadow.rotation.x=-Math.PI/2;shadow.castShadow=false
  function draw(){if(!lost)renderer.render(scene,camera)}
  function reset(){
    camera.position.set(3.8,6.6,8.4).normalize().multiplyScalar(Math.max(10.1,12.1/camera.aspect))
    orbit.target.set(0,.15,0);orbit.update();draw()
  }
  function resize(){
    const w=host.clientWidth||1,h=host.clientHeight||1
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();reset()
  }
  const obs=new ResizeObserver(resize);obs.observe(host);resize()
  orbit.addEventListener('change',draw)
  function update({progress:u}){
    const nc=cut&&ncAt(board,u)
    const n=u*(loop.length-1),i=Math.min(Math.floor(n),loop.length-2)
    const a=xyz(loop[i]),b=xyz(loop[i+1])
    if(nc){
      mobile.position.copy(xyz([nc.x,nc.y]))
      for(const [line,block] of marks)line.material.color.set(nc.t>=block.end?0x62dfc3:block===nc.block?0xffbb48:0x455260)
    }else if(lifter){
      const lift=(code==='STOCK'||code==='PICK'?1-u:Math.sin(u*Math.PI))*.66
      part.position.y=.006+lift;mobile.position.set(0,lift,0)
    }else if(['MILL','SEMI'].includes(code)&&row?.holes?.length){
      const holes=row.holes,f=u*holes.length,j=Math.min(holes.length-1,Math.floor(f)),hole=holes[j]
      const angle=f*2*Math.PI
      mobile.position.copy(xyz([hole[0]+hole[2]*.92*Math.cos(angle),hole[1]+hole[2]*.92*Math.sin(angle)]))
      mobile.rotation.y=angle*6
    }else if(qc||paint){
      mobile.position.set(W*(u-.5),0,paint?D*.42*Math.sin(12*Math.PI*u):0)
      if(scanner)scanner.position.x=mobile.position.x
      if(spray){steel.color.setHex(0x87959f).lerp(sprayTarget,u);steel.metalness=.79-.45*u}
    }else mobile.position.lerpVectors(a,b,n-i)
    if(bead)bead.geometry.setDrawRange(0,Math.round(bead.geometry.index.count*u/6)*6)
    mobile.position.y=H+(lifter?mobile.position.y:((qc||paint) ? .36 : 0))
    const burning=hot&&u>0&&u<1&&(!nc||nc.phase==='cut'||nc.phase==='pierce')
    arc.intensity=burning?1.6:0
    sparks.forEach((s,k)=>{
      const v=(u*23+k*.173)%1
      s.visible=burning
      s.position.set(Math.cos(k*2.4)*v*.32,v*(1-v)*.54,Math.sin(k*2.4)*v*.32)
      s.rotation.z=Math.cos(k)*1.3
    })
    draw()
  }
  return {reset,update,dispose(){
    obs.disconnect();unbindContext();orbit.dispose();key.shadow.dispose()
    disposeSceneResources(scene,{skip:new Set([scene.environment])})
    scene.environment?.dispose();renderer.dispose();renderer.forceContextLoss?.();renderer.domElement.remove()
  }}
}
