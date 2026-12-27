import {studyJoints} from './weldStudy.js'
import {contacts} from './shopDetails'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {excavatorBook} from './excavatorBook'
import {excavatorView} from './excavatorView'
import {assemblyPalette,studioEnvironment} from './productFinish'
import {ids} from './simulation'
import {box,group,shaft,vec,batch,P,lamp,decal} from '../workshop'
import {bindContextGuard} from './webglGuard.js'

const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)
const center=o=>new T.Box3().setFromObject(o).getCenter(vec())
function shopSet(parent,unit){
  const wall=P(0x455664,.42,.58),steel=P(0x758692,.61,.58),gold=P(0xe1a337,.32,.43),light=lamp(0xdaf6ff,1.5)
  const hall=group(parent)
  box(hall,wall,0,5,-8,42,11,.14)
  for(let j=-19;j<=19;j++)box(hall,steel,j,5,-7.88,.044,11,.045)
  for(let j=-2;j<=2;j++){
    const x=j*7
    box(hall,steel,x,5,-7.65,.29,10,.32)
    box(hall,gold,x,1,-7.5,.3,2,.31)
    box(hall,light,x,7.6,-7.2,4,.09,.1)
    for(let n=0;n<6;n++)box(hall,wall,x+n*.7,1.1,-6.1,.68,2.2,.83,.03)
  }
  for(const z of [-4,4]){
    box(hall,steel,0,8.8,z,39,.48,.43)
    box(hall,gold,0,.014,z,19,.012,.046)
    for(const x of [-9,9])box(hall,wall,x,4.4,z,.32,8.8,.36)
  }
  for(const x of [-7,7]){
    for(let k=0;k<14;k++)box(hall,gold,x,.008,(k-6.5)*.54,.68,.01,.21).rotation.y=.48
    box(hall,steel,x,.62,-3.21,.98,1.23,.72,.05)
    box(hall,wall,x,.86,-2.83,.75,.39,.04)
    box(hall,light,x,.86,-2.807,.56,.22,.016)
  }
  decal(hall,'PILOT   /   01',0,5.35,-7.37,4.78,.84,'#d7efee','front','#123244')
  batch(hall);hall.scale.setScalar(unit)
}
// Only the rig uses the factory's borrowed meshes. Each excavator uses the
// same drawing geometry, pivots and materials as the product workbench.
export function mountProject(host,tag,info,shop,snapshot,pick,reduced){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.035,180)
  const gl=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const canvas=gl.domElement
  host.appendChild(canvas);gl.setPixelRatio(Math.min(devicePixelRatio,1.55))
  let lost=false
  const unbindContext=bindContextGuard(canvas,{
    onLost:()=>{lost=true},
    onRestored:()=>{lost=false;gl.shadowMap.needsUpdate=true;dirty=true;schedule()}
  })
  gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.13
  gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap
  scene.background=new T.Color(0x0c1925)
  const env=studioEnvironment()
  scene.environment=env;scene.environmentIntensity=.84
  const rig=info.model===0,asset=rig?snapshot():null
  let root,view,part,unit,anchor,plate,compare
  if(rig){
    root=asset.root
    scene.add(root)
    unit=root.getObjectByName(ids[6]);part=unit
    root.traverse(o=>{
      if(o.material){
        const source=o.material
        o.material=source.clone();o.material.onBeforeCompile=source.onBeforeCompile
      }
    })
  }else{
    view=excavatorView(scene,excavatorBook(info.model),assemblyPalette())
    view.sync({selected:info.part,explode:0,spread:0,scope:0,occurrence:0,drawing:info.doc},null,cam)
    root=view.root;unit=view.units[info.part];part=root.getObjectByName(info.doc)
  }
  root.updateMatrixWorld(true)
  const bounds=new T.Box3().setFromObject(root),size=bounds.getSize(vec()),mid=bounds.getCenter(vec())
  const baseY=bounds.min.y,scale=Math.max(size.y/7,size.x/12)
  anchor=rig?center(unit):part.userData.poses.at(-1).centre.clone()
  const base=group(scene,mid.x,baseY-.025,mid.z)
  scene.fog=new T.FogExp2(0x0c1925,.018/scale)
  const deck=P(shop?0x888d90:0x414b54,.12,.54)
  box(base,deck,0,-.09,0,100*scale,.12,100*scale)
  const grid=new T.GridHelper(60*scale,60,0x4d8291,0x426475)
  grid.position.y=-.02;grid.material.transparent=true;grid.material.opacity=shop?0:.085;base.add(grid)
  const footprint=group(base)
  // The boom shifts the centre of the whole machine well beyond the track bed.
  if(rig)contacts(footprint,[[0,0,8.2*scale,4.7*scale]],-.024)
  else{
    const chassis=new T.Box3().setFromObject(view.units[0])
    const at=chassis.getCenter(vec()).sub(mid),span=chassis.getSize(vec())
    contacts(footprint,[-1,1].map(s=>[at.x,at.z+s*.36*span.z,span.x*1.17,span.z*.45]),-.024)
  }
  if(shop)shopSet(base,scale)
  else{
    const ink=lamp(0x697d89),fine=lamp(0x445460)
    for(const [r,w] of [[5.95,.012],[6.06,.015],[6.49,.021]]){
      const ring=meshRing(r,w,r===5.95?ink:fine)
      base.add(ring)
    }
    function meshRing(r,w,m){
      const ring=new T.Mesh(new T.RingGeometry((r-w)*scale,r*scale,192),m)
      ring.rotation.x=-Math.PI/2;return ring
    }
    for(let j=0;j<120;j++){
      const a=j*Math.PI/60
      box(base,j%10?fine:ink,6.27*scale*Math.cos(a),.002,6.27*scale*Math.sin(a),(j%10?.085:.28)*scale,.003,.016*scale).rotation.y=-a
    }
    batch(base)
  }
  const key=new T.DirectionalLight(0xfff6ed,2.81)
  key.position.copy(mid).addScaledVector(vec(6,12,8),scale)
  key.target.position.copy(mid);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-10*scale,right:10*scale,top:10*scale,bottom:-10*scale,near:.1,far:40*scale})
  key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.012;key.shadow.bias=-.00012
  const rim=new T.DirectionalLight(0xe6f3ff,1.86);rim.position.set(-3,6,-7)
  scene.add(key,key.target,rim,new T.HemisphereLight(0xeef6ff,0x575f68,1.12))
  const tint=new T.Color(),unitStart=unit.position.clone()
  const line=new T.MeshBasicMaterial({color:0xf8b75e,transparent:true,opacity:.95,depthTest:false})
  const halo=new T.Mesh(new T.RingGeometry(.085*scale,.105*scale,32),line)
  halo.renderOrder=20;scene.add(halo)
  const materials=[]
  root.traverse(o=>{
    if(!o.material||!o.isMesh)return
    let k=o
    while(k&&k!==unit)k=k.parent
    materials.push({o,m:o.material,belongs:!!k,light:o.material.emissive?.clone(),alpha:o.material.opacity,write:o.material.depthWrite,transparent:o.material.transparent})
  })
  if(info.model===2){
    plate=part.userData.poses
    compare=group(scene,anchor.x,anchor.y,anchor.z+1.05)
    for(const side of [-1,1]){
      const c=new T.Mesh(part.geometry,part.material.clone())
      c.material.onBeforeCompile=part.material.onBeforeCompile
      c.position.x=.91*side;c.rotation.y=-.68
      c.scale.set(.001,.001,.001*(side===1?info.thick/info.base:1))
      c.material.color.set(side<0?0x93aebd:0xffe8c0)
      if(side<0){c.material.vertexColors=false;c.material.roughness=.5}
      compare.add(c)
    }
    compare.visible=false
  }
  const edges=plate?new T.EdgesGeometry(part.geometry,24):null
  const outline=plate?.map(()=>{
    const stroke=new T.LineSegments(edges,new T.LineBasicMaterial({color:0xffc072,toneMapped:false,depthTest:false,transparent:true,opacity:.87}))
    stroke.matrixAutoUpdate=false;stroke.renderOrder=12;scene.add(stroke)
    return stroke
  })
  // Put inspection marks in the part's drawing frame. The seam coordinates
  // come from the same profile and hole clearances as the automation study.
  const guides=[]
  if(plate&&!shop){
    const {L,W,holes,outline}=info.file
    const mark=(row,points,color)=>{
      const geometry=new T.BufferGeometry().setFromPoints(points.map(([x,y])=>vec(x-L/2,y-W/2,info.base/2+2)))
      const path=new T.Line(geometry,new T.LineBasicMaterial({color,toneMapped:false,transparent:true,depthTest:false}))
      path.renderOrder=16;path.matrixAutoUpdate=false;path.visible=false
      scene.add(path);guides.push({row,path})
    }
    for(const [x,y,radius] of holes){
      mark(1,[[x-radius-65,y],[x+radius+65,y]],0x8ae7ff)
      mark(1,[[x,y-radius-65],[x,y+radius+65]],0x8ae7ff)
    }
    mark(2,[...outline,outline[0]],0x82fce4)
    const {joints,span}=studyJoints(info.file),k=Math.min(1.6/L,.79/W)
    for(const j of joints)if(j){
      // Fixture Z points down the drawing while the mesh uses Y up.
      const x=L/2+j.x/k,y=W/2-j.z/k
      for(const off of [-3,0,3])mark(3,[[x-span/(2*k),y+off],[x+span/(2*k),y+off]],0xffbd61)
    }
  }
  const orbit=new OrbitControls(cam,canvas)
  orbit.enableDamping=true;orbit.enablePan=false;orbit.minDistance=1.2;orbit.maxDistance=70*scale;orbit.maxPolarAngle=1.54
  let nowState,aim,eye,frame=0,dirty=true,disposed=false,offset=0,mouse,dragging=false,updating=false
  function schedule(){if(!disposed&&!frame)frame=requestAnimationFrame(draw)}
  const onVisibility=()=>{if(!document.hidden&&(dirty||eye))schedule()}
  document.addEventListener?.('visibilitychange',onVisibility)
  function compose(mode,instant=false){
    const focus=mode==='focus',pair=mode==='compare'&&compare
    const views=[[.48,.315,1],[-.65,.22,1],[.04,.05,1],[.83,.62,.83]]
    const dir=vec(...(focus?views[nowState?.row]||views[0]:rig?[.87,.315,1]:views[0])).normalize()
    const height=focus?(rig?4.8:info.model===2?2.55:3.36):Math.max(size.y*(shop?1.42:1.46),size.x*1.31/cam.aspect)
    aim=pair?compare.position.clone():focus?anchor.clone().add(vec(0,0,rig?0:1.09)):mid.clone()
    if(!focus&&!pair)aim.y-=size.y*(rig?.01:.055)
    eye=aim.clone().addScaledVector(pair?vec(.035,.2,1).normalize():dir,(pair?Math.max(2.12,4.42/cam.aspect):height)/.573)
    if(instant||reduced){cam.position.copy(eye);orbit.target.copy(aim);eye=null}
    dirty=true
    schedule()
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h)return
    gl.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()
    compose(nowState?.mode||'whole',true)
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize()
  orbit.addEventListener('change',()=>{dirty=true;if(!updating)schedule()})
  orbit.addEventListener('start',()=>{eye=null;dragging=true;schedule()})
  orbit.addEventListener('end',()=>{dragging=false;schedule()})
  canvas.onpointerdown=e=>{mouse=[e.clientX,e.clientY]}
  canvas.onpointerup=e=>{
    if(!mouse||shop||Math.hypot(mouse[0]-e.clientX,mouse[1]-e.clientY)>4)return
    const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},cam)
    const hit=ray.intersectObject(root,true)[0]?.object
    pick(hit&&root.visible?'focus':'whole')
  }
  const spot=vec(),scratch=new T.Matrix4(),pos=vec(),loc=vec(),scaleZ=vec(1,1,info.thick/info.base)
  let lastPose=null,lastMode=null
  // Assembly moves from a lifted position to the journal, then the two
  // doublers travel to opposite seats. The inspection marker follows the part.
  function updatePose(s){
    const progress=s.progress||0
    const raise=shop?1-smooth(progress,.06,.5):0
    unit.position.copy(unitStart)
    unit.position.y+=raise*(rig?1:1.06)
    unit.position.z+=raise*.48
    const moved=shop||lastPose!==offset||lastMode!==s.mode
    if(plate&&moved){
      for(const [j,pose] of plate.entries()){
        scratch.copy(pose.transform)
        scratch.scale(scaleZ)
        pos.copy(pose.centre)
        pos.z+=Math.sign(pos.z)*(offset+(info.thick-info.base)/2000)
        part.setMatrixAt(j,scratch.setPosition(pos))
        const stroke=outline[j]
        stroke.visible=root.visible&&(s.mode==='focus'||j===plate.length-1)
        stroke.material.color.copy(tint)
        stroke.matrix.copy(scratch.setPosition(pos.add(unit.position)))
        stroke.matrixWorldNeedsUpdate=true
        if(j===plate.length-1)for(const {path} of guides){
          path.matrix.copy(stroke.matrix);path.matrixWorldNeedsUpdate=true
        }
      }
      part.instanceMatrix.needsUpdate=true;part.computeBoundingSphere()
    }else if(!rig&&!plate)part.position.z=offset
    if(moved)gl.shadowMap.needsUpdate=true
    lastPose=offset;lastMode=s.mode
    spot.copy(anchor).add(unit.position).sub(unitStart);spot.z+=offset
    halo.position.copy(spot);halo.quaternion.copy(cam.quaternion)
    loc.copy(spot).project(cam)
    tag.hidden=!!compare?.visible||loc.z>1||Math.abs(loc.x)>.99||Math.abs(loc.y)>.98
    tag.style.left=(loc.x+1)*50+'%';tag.style.top=(1-loc.y)*50+'%'
    tag.dataset.flip=loc.x>.09?'yes':loc.x<-.09?'no':tag.dataset.flip??'no'
    tag.dataset.low=loc.y>.38?'yes':'no'
    tag.dataset.focus=s.mode==='focus'?'yes':'no'
  }
  function update(s){
    const frameChanged=!nowState||s.mode!==nowState.mode||s.mode==='focus'&&nowState.row!==s.row
    const restyle=!nowState||s.mode!==nowState.mode||s.risk!==nowState.risk
    nowState=s
    for(const {row,path} of guides)path.visible=s.mode==='focus'&&row===s.row
    if(frameChanged)compose(s.mode)
    dirty=true
    schedule()
    if(!restyle)return
    gl.shadowMap.autoUpdate=false
    gl.shadowMap.needsUpdate=true
    if(compare){compare.visible=s.mode==='compare';root.visible=!compare.visible}
    footprint.visible=root.visible&&s.mode!=='focus'
    halo.visible=root.visible
    tint.set(s.risk?0xff913e:0x54ebd4);line.color.copy(tint)
    const glow=tint.clone().multiplyScalar(.17)
    for(const stroke of outline||[])stroke.material.color.copy(tint)
    for(const {m,o,belongs,alpha,write,transparent,light} of materials){
      const highlighted=o===part||rig&&belongs
      const faded=s.mode==='focus'&&!highlighted
      o.castShadow=!faded&&!transparent
      o.receiveShadow=!transparent
      if(light){m.emissive.copy(light);if(highlighted)m.emissive.add(glow)}
      m.opacity=faded?(belongs?.22:.065):alpha
      m.depthWrite=faded?false:write
      if(m.transparent!==(faded||transparent)){m.transparent=faded||transparent;m.needsUpdate=true}
    }
    dirty=true
    schedule()
  }
  function draw(){
    frame=0
    if(disposed||lost||!nowState||document.hidden)return
    const target=shop?(1-smooth(nowState.progress,.35,.76))*.92:nowState.mode==='focus'?1.09:0
    if(Math.abs(offset-target)>.001){offset=reduced||shop?target:offset+.15*(target-offset);dirty=true}
    else if(offset!==target){offset=target;dirty=true}
    if(eye){
      cam.position.lerp(eye,.15);orbit.target.lerp(aim,.15)
      if(eye.distanceTo(cam.position)<.003){cam.position.copy(eye);orbit.target.copy(aim);eye=null}
      dirty=true
    }
    updating=true
    const moved=orbit.update()
    updating=false
    if(dirty){
      updatePose(nowState);gl.render(scene,cam);dirty=false
    }
    if(eye||offset!==target||dragging||moved||dirty)schedule()
  }
  schedule()
  return {update,reset:()=>compose(nowState.mode),dispose(){
    disposed=true;cancelAnimationFrame(frame);frame=0;document.removeEventListener?.('visibilitychange',onVisibility);unbindContext();observer.disconnect();orbit.dispose()
    const used=new Set([env,key.shadow])
    scene.traverse(o=>{
      if(o.geometry&&!asset?.borrowed.has(o.geometry))used.add(o.geometry)
      if(o.isInstancedMesh)used.add(o)
      if(o.material){used.add(o.material);if(!rig&&o.material.map)used.add(o.material.map)}
    })
    for(const item of used)item.dispose()
    gl.dispose();gl.forceContextLoss?.();canvas.remove()
  }}
}
