import {stagedPrograms,drawBatches,paceUploads} from './programWarmup.js'
import {stockOf,heightOf,sheetSize,geometry as plateGeometry} from './plateNesting.js'
import {batchDisplay} from './batchDisplay.js'
import {projectDisplay} from './projectDisplay'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {tourCamera} from './floorCamera'
import {phaseMs,overviewSteps} from './floorOrientation'
import {floorCutPreview} from './floorCutPreview'
import {bindContextGuard} from './webglGuard.js'
import {rdPixelBudget} from './frames.js'
import {floorCues,workSamples} from './floorCues'
import {buildTransferPaths,terminals} from './transferPaths'
import {transferDuration} from './floorTransfers'
import {buildStudios,mountPlatter,platterHeight} from './officeStudios'
import {deskIndicators,deskPoints} from './deskIndicators'
import {simulationScreens} from './simulationScreens'
import {deskFocus} from './deskFocus.js'
import {toolingStudy} from './toolingStudy'
import {drawNcSheet,drawOrderBrief,ncTarget} from './ncMachine.js'
import {processFinishes} from './processTooling'
import {stationX} from './processLine'
import {engineeringStage} from './engineeringStage'
import {engineeringFleet} from './engineeringFleet'
import {engineeringFinish,drawing} from './engineeringFinish'
import {localLighting} from './photometry'
import {perimeter,stations as pos,toolingDisplay,sectionAt,designDesks} from './engineeringPlan'
import {furnishOffice} from './officeArchitecture'
import {bakeOfficeLight,receiveOfficeLight,officeSun} from './officeDaylight'
import {officeDistrict} from './officeDistrict'
import {officePeople} from './officePeople'
import {profiles,colours,boardNo,labelFor} from './engineeringBatch'

const v=(...args)=>new T.Vector3(...args)
const teal=0x36a9a3,coal=0x162331,metal=0x8497a1,white=0xe6e8e4,wood=0xbe9063,ruby=0xdb4127
const fov=21.5
const vertical=2*Math.tan(fov*Math.PI/360)
const tau=2*Math.PI
function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z);parent.add(g);return g
}
function texture(w,h,paint){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  paint(c.getContext('2d'))
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=8
  return t
}
// Build in bounded batches. The controller owns the canvas, even between visits.
export function* buildFloor(snapshot){
  let host,inputs,pins,select,pause
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(fov,1,.18,960)
  let surfaceSeed=12057
  const finish=yield* engineeringFinish(scene,snapshot,texture,()=>((surfaceSeed=surfaceSeed*16807%2147483647)/2147483647))
  const {contact}=finish
  const hemi=new T.HemisphereLight(0xf3f8ff,0x8c919a,1.02)
  scene.add(hemi)
  const sun=new T.DirectionalLight(0xfff6ec,2.72)
  sun.position.set(...officeSun);scene.add(sun)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-33,right:33,top:31,bottom:-31,near:1,far:92})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.014;sun.shadow.bias=-.00028;sun.shadow.radius=3
  const fill=new T.DirectionalLight(0xddeeff,.98);fill.position.set(1,3,-4);scene.add(fill)
  const taskLight=localLighting(scene)
  scene.background=new T.Color(0x11161b);scene.fog=new T.FogExp2(0x222d36,.0056)
  const cube=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,32),soft=new RoundedBoxGeometry(1,1,1,2,.105)
  const mats=finish.materials
  function material(c){
    if(c?.isMaterial)return c
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.59,metalness:c===metal?.42:.09}))
    return mats.get(c)
  }
  const ink=c=>new T.MeshBasicMaterial({color:c})
  const ice=ink(0x92fff4),warm=ink(0xffdfa5)
  const glass=new T.MeshStandardMaterial({color:0x729bad,transparent:true,opacity:.16,depthWrite:false,roughness:.1,metalness:.54,envMapIntensity:1.65})
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float glassEdge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      diffuseColor.a+=.43*glassEdge;
      outgoingLight+=vec3(.23,.34,.4)*glassEdge;
      #include <opaque_fragment>`)
  }
  function obj(p,geo,c,x,y,z,w=1,h=1,d=1){
    const o=new T.Mesh(geo,material(c))
    o.position.set(x,y,z);o.scale.set(w,h,d);p.add(o)
    o.receiveShadow=true;o.castShadow=!o.material.transparent&&!o.material.isMeshBasicMaterial
    return o
  }
  const box=(p,c,...a)=>obj(p,cube,c,...a),pod=(p,c,...a)=>obj(p,soft,c,...a)
  const cyl=(p,c,x,y,z,r,h)=>obj(p,round,c,x,y,z,r,h,r)
  function link(p,c,a,b,w,d=w){
    const u=v(...a),l=v(...b).sub(u)
    const bar=box(p,c,...u.addScaledVector(l,.5).toArray(),w,l.length(),d)
    bar.quaternion.setFromUnitVectors(v(0,1,0),l.normalize())
    return bar
  }
  // Batch only siblings with a shared geometry and finish. Keep moving pivots independent.
  function compact(p,loose=null){
    const batch=new Map()
    for(const o of loose||p.children){
      if(o.isGroup)compact(o)
      if(!o.isMesh||(o.material.transparent&&!o.material.map?.isDataTexture)||o.userData.moving){
        if(loose)p.add(o)
        continue
      }
      const k=o.material.uuid+o.geometry.uuid
      if(!batch.has(k))batch.set(k,[])
      batch.get(k).push(o)
    }
    for(const objects of batch.values()){
      if(objects.length<2){if(loose)p.add(objects[0]);continue}
      const first=objects[0],m=new T.InstancedMesh(first.geometry,first.material,objects.length)
      objects.forEach((o,j)=>{o.updateMatrix();m.setMatrixAt(j,o.matrix);if(!loose)p.remove(o)})
      m.castShadow=first.castShadow;m.receiveShadow=true;p.add(m)
    }
  }
  // The flight and the cutaway share a stepped facade and the factory background.
  let seed=5152
  const rand=()=>((seed=(seed*16807)%2147483647)/2147483647)
  const district=yield* officeDistrict({scene,group,texture,box,cyl,ink,compact,rand})
  yield
  const art=['PRODUCT  /  CAD','PROCESS  /  FIXTURE','NESTING  /  CAM','VIRTUAL  /  ROBOT','REVIEW  /  PROJECTS'].map((title,i)=>{
    const map=texture(768,432,g=>{
      g.fillStyle='#0b1b25';g.fillRect(0,0,768,432)
      g.fillStyle='#5dddc7';g.fillRect(0,0,768,6)
      g.font='600 26px sans-serif';g.fillStyle='#e5f5fa';g.fillText(title,24,49)
      g.lineWidth=1;g.strokeStyle='#234051'
      for(let j=0;j<28;j++)g.strokeRect(24+j*26,68,26,260)
      for(let j=0;j<10;j++)g.strokeRect(24,68+j*26,728,26)
      if(i!==2&&i!==4){g.save();g.translate(0,35);drawing(g,i,profiles(0)[0]);g.restore()}
    })
    return new T.MeshBasicMaterial({map,toneMapped:false})
  })
  function screen(p,x,y,z,i,w){
    const h=w*9/16
    box(p,coal,x,y,z,w+.054,h+.054,.076)
    obj(p,new T.PlaneGeometry(w,h),art[i],x,y,z+.041)
  }
  const architecture=group(scene)
  architecture.name='Engineering floor plate'
  yield* furnishOffice({parent:architecture,finish,box,cyl,pod,link,glass,warm,ice,screen,texture,material})
  yield
  const daylight=yield* bakeOfficeLight(finish.partitions,finish.pendants)
  finish.owned.add(daylight)
  compact(architecture)
  yield
  const deskSeats=[],meetingSeats=[]
  // A shared key bed resolves individual keycaps up close without adding
  // thousands of small meshes to the shadow pass.
  const keyMap=texture(768,288,g=>{
    g.fillStyle='#12191f';g.fillRect(0,0,768,288)
    for(let row=0;row<6;row++){
      const widths=row===5?[1,1,1,6,1,1,1,1,1,1]:[1,1.5,1.75,2,2.4][row]
      let x=0
      for(let k=0;x<14.99;k++){
        const units=row===5?widths[k]:k===0?widths:15-x<2?15-x:1
        const y=row*48+3,w=units*51.2-5
        g.fillStyle='#60707b';g.fillRect(x*51.2+2,y,w,41)
        g.fillStyle='#303b46';g.fillRect(x*51.2+3,y+3,w-2,38)
        if(units<4){
          g.fillStyle='#cfdbdf';g.fillRect(x*51.2+12,y+11,7+k%4*2,4)
        }
        x+=units
      }
    }
  })
  const keys=new T.MeshStandardMaterial({map:keyMap,bumpMap:keyMap,bumpScale:.00075,roughness:.62})
  const desks=group(scene)
  desks.name='Engineering workstations'
  function workstation(x,z,i,row,angle){
    const bench=group(desks,x,0,z)
    bench.rotation.y=angle;bench.scale.x=.93
    contact(bench,0,0,4.16,1.84)
    // Two 1510 x 800 mm desks with a 740 mm worktop. The front edge
    // and chair centres share the same datum as the keyboard animation.
    box(bench,wood,0,.721,.1,3.25,.038,.8)
    box(bench,metal,0,.689,.1,3.21,.026,.77)
    box(bench,coal,0,.62,-.18,3.1,.1,.127)
    for(const x of [-1.43,1.43])box(bench,coal,x,.025,.1,.169,.05,.772)
    for(const k of [-1,1]){
      box(bench,white,k*1.45,.36,.1,.1,.67,.71)
      const centre=k*.76
      box(bench,coal,centre,.926,-.161,.047,.358,.051)
      box(bench,metal,centre,.749,-.131,.277,.018,.194)
      box(bench,coal,centre,1.074,-.152,.739,.047,.061)
      // Pair of 27 inch CAD monitors on a shared arm, slightly toed in.
      for(const side of [-1,1]){
        const mx=centre+side*.333
        const frame=box(bench,coal,mx,1.08,-.101,.657,.356,.038)
        frame.rotation.y=-side*.143
        const plane=obj(bench,new T.PlaneGeometry(.64,.335),art[side<0?i:[1,0,4,2][i]],mx-side*.003,1.08,-.08)
        plane.rotation.y=frame.rotation.y
        plane.name=side<0?'Engineering workstation':'Reference monitor'
      }
      box(bench,coal,centre,.751,.34,.47,.022,.163)
      box(bench,keys,centre,.764,.34,.456,.005,.152)
      contact(bench,centre,.34,.54,.205,false,.741)
      contact(bench,centre,-.126,.41,.263,false,.741)
      pod(bench,0x2b404b,centre,.409,1.05,.514,.102,.49)
      pod(bench,0x2f4751,centre,.737,1.32,.507,.664,.084).rotation.x=.12
      cyl(bench,coal,centre,.248,1.05,.04,.259)
      const seat=k*.76
      const point=bench.localToWorld(v(seat,0,1.05))
      deskSeats.push({x:point.x,z:point.z,yaw:angle,side:k,area:i})
      if(k===1&&row===1){
        cyl(bench,metal,seat+.55,.811,.099,.042,.142)
        cyl(bench,coal,seat+.55,.884,.099,.039,.012)
      }
      contact(bench,seat,1.05,1.09,1.09,true)
      for(let n=0;n<5;n++){
        const px=seat+.34*Math.sin(n*tau/5),pz=1.05+.34*Math.cos(n*tau/5)
        link(bench,coal,[seat,.16,1.05],[px,.092,pz],.044)
        cyl(bench,coal,px,.05,pz,.047,.063).rotation.z=Math.PI/2
      }
      for(const side of [-1,1]){
        const px=seat+side*.281
        box(bench,metal,px,.491,1.095,.03,.227,.054)
        pod(bench,coal,px,.616,1.04,.064,.044,.28)
        link(bench,metal,[px,.402,1.19],[seat+side*.17,.88,1.352],.026)
      }
      for(let l=0;l<4;l++){const slat=box(bench,coal,seat,.56+.098*l,1.372+l*.012,.381,.026,.018);slat.castShadow=false}
      box(bench,metal,seat,1.097,1.36,.066,.13,.02)
      pod(bench,coal,seat,1.166,1.36,.3,.13,.1).rotation.x=.12
      box(bench,coal,seat+.41,.742,.342,.218,.004,.234)
      pod(bench,white,seat+.41,.761,.331,.069,.034,.112)
      box(bench,coal,seat+.41,.78,.305,.006,.013,.032)
      for(let j=0;j<3;j++)box(bench,j?white:teal,seat-.5,.742+j*.003,.273,.226,.003,.297).rotation.y=.12+j*.07
      box(bench,coal,seat-.55,.758,.289,.011,.011,.148).rotation.y=.42
      // Each workstation has a tower in a hanging cradle, clear of the knees.
      const pc=seat+k*.49
      box(bench,coal,pc,.429,.182,.208,.452,.438)
      box(bench,metal,pc,.188,.182,.244,.03,.44)
      for(const side of [-1,1])box(bench,metal,pc+side*.112,.438,.127,.016,.503,.103)
      const vent=box(bench,0x3a4a54,pc,.358,.404,.147,.21,.006);vent.castShadow=false
      box(bench,ice,pc+.043,.598,.406,.045,.009,.009)
    }
    // Shelf screen and a thin acoustic fin at the back of each row.
    box(bench,0x426471,0,.907,-.294,3.22,.366,.038)
    box(bench,metal,0,1.092,-.294,3.23,.016,.044)
    box(bench,row===0?teal:white,-1.39,1.009,-.27,.29,.06,.014)
  }
  for(const [i,x,z,angle,paired] of designDesks){
    for(const side of paired?[-1,1]:[1]){
      const offset=paired?side*.562:0
      workstation(x+offset*Math.sin(angle),z+offset*Math.cos(angle),i,side,angle+(side===1?0:Math.PI))
    }
    yield
  }
  // Instance the desks together, including repeated hardware across rows.
  // Do not reparent thousands of pieces only to remove them individually
  // from a single long children array during instancing.
  const loose=[]
  for(const row of [...desks.children]){
    row.updateMatrix()
    for(const item of [...row.children]){
      item.applyMatrix4(row.matrix)
      loose.push(item)
    }
    desks.remove(row)
  }
  yield
  compact(desks,loose)
  loose.length=0
  // Shared project room. Leave the forward approach to the review table clear.
  yield
  const room=group(scene,-7.54,0,-10.58)
  room.name='Engineering conference table'
  contact(room,0,0,6.12,3.23)
  pod(room,wood,0,.752,0,5.16,.099,1.53)
  pod(room,coal,0,.806,0,3.82,.017,.189)
  for(const side of [-1,1]){
    pod(room,coal,1.73*side,.35,0,.17,.69,1.02)
    pod(room,metal,1.73*side,.055,0,.46,.08,1.23)
    for(const x of [-1.74,-.57,.57,1.74]){
      const seat=group(room,x,0,side*1.135)
      meetingSeats.push({x:room.position.x+x,z:room.position.z+side*1.135,yaw:side<0?Math.PI:0})
      contact(seat,0,0,.93,.93,true)
      cyl(seat,metal,0,.054,0,.274,.05)
      cyl(seat,coal,0,.256,0,.053,.409)
      pod(seat,0x34464c,0,.46,0,.51,.096,.48)
      pod(seat,0x51626a,0,.725,side*.217,.5,.59,.074).rotation.x=.09*side
      for(const k of [-1,1])link(seat,metal,[k*.214,.448,.02],[k*.214,.79,side*.214],.029)
      if(x*side<1){
        box(room,coal,x,.816,side*.452,.41,.027,.28)
        obj(room,new T.PlaneGeometry(.382,.25),art[side<0?4:2],x,.834,side*.452).rotation.x=-Math.PI/2
      }else box(room,white,x,.813,side*.41,.31,.013,.37).rotation.y=.16
    }
  }
  compact(room)
  const base=group(scene)
  base.name='Demonstration furniture'
  const {monitors,processSheet}=yield* buildStudios(base,{group,box,pod,cyl,obj,art,texture,contact,compact,keys})
  // Keep the plant's borrowed alloys, separate render targets and workbench
  // materials untouched. Only local, opaque office finishes receive the bake.
  const litFinishes=new Map()
  for(const root of [architecture,desks,room,base]){
    root.traverse(o=>{
      const m=o.material
      if(!m?.isMeshStandardMaterial||m.transparent||snapshot.borrowed.has(m))return
      if(!litFinishes.has(m)){
        const lit=m.clone()
        receiveOfficeLight(lit,daylight)
        litFinishes.set(m,lit)
      }
      o.material=litFinishes.get(m)
    })
  }
  yield
  const crews=group(scene)
  const updateStaff=yield* officePeople(crews,deskSeats,meetingSeats,contact)
  // Kinematic scale models for the design and review tables.
  yield
  const table=group(scene,pos[0][0],platterHeight,pos[0][1]),review=group(scene,pos[4][0],.8005,pos[4][1])
  mountPlatter(table,{obj,texture})
  yield
  const fleet=yield* engineeringFleet(table,review,snapshot)
  // Resolve the small track contact patches independently of the shadow
  // map covering the entire floor. Keep them off the workbench models.
  const tracks=fleet.map(({track,copy})=>{
    track.updateWorldMatrix(true,true)
    const bounds=new T.Box3().setFromObject(track)
    const centre=table.worldToLocal(bounds.getCenter(v())),size=bounds.getSize(v())
    const turn=contact(table,centre.x,centre.z,size.x*1.26,size.z*1.28,false,.001)
    const sample=contact(review,copy.position.x,copy.position.z,1,1,false,.001)
    return {turn,sample,size,centre}
  })
  const display=group(scene,pos[4][0],0,pos[4][1]-1.72)
  display.name='Project schedule display'
  for(const x of [-1.08,1.08]){
    box(display,coal,x,.69,0,.075,1.36,.085)
    box(display,coal,x,.04,0,.32,.07,.64)
    contact(display,x,0,.61,.96,false,.034)
  }
  box(display,coal,0,1.83,0,3.22,1.49,.104)
  const projectMap=texture(1280,576,()=>{}),refreshProjects=projectDisplay(projectMap)
  const projectScreen=obj(display,new T.PlaneGeometry(3.14,1.413),new T.MeshBasicMaterial({map:projectMap,toneMapped:false}),0,1.83,.053)
  projectScreen.name='Project schedule surface'
  const inspection=deskFocus(table,fleet,snapshot.palette)
  yield
  // A telescoping pin below the slew bearing carries the upper structure
  // while the tabletop demonstrator opens. Review models stay assembled.
  const spindle=cyl(table,metal,0,.096,0,.014,.04)
  spindle.name='Display lift'
  const finishes=processFinishes(snapshot.plant)
  const fixture=toolingStudy({finishes,palette:snapshot.palette,texture,contact,compact,sheet:processSheet})
  yield
  const boardMap=texture(1189,841,()=>{})
  const drawStudy=batchDisplay()
  const planSurface=obj(scene,new T.PlaneGeometry(1.189,.841),new T.MeshBasicMaterial({map:boardMap}),pos[2][0]-.064,.895,pos[2][1])
  planSurface.name='A0 nesting sheet'
  planSurface.rotation.x=-Math.PI/2
  const tool=new T.Group()
  tool.name='Digital welding robot'
  const axis=group(tool,0,0,-.65)
  cyl(axis,metal,0,.12,0,.38,.24);cyl(axis,0xdb6231,0,.29,0,.29,.17)
  box(tool,metal,0,.14,.47,3.15,.28,.584)
  for(let k=0;k<7;k++)box(tool,0x416070,k*.453-1.35,.313,.47,.068,.076,.61)
  const joints=[0,1,2].map(i=>{
    const b=group(axis)
    cyl(b,coal,0,0,0,i===2?.118:.183,.26).rotation.x=1.57
    cyl(b,white,0,0,0,i===2?.076:.133,.268).rotation.x=1.57
    const len=[.95,.95,.36][i]
    pod(b,i===2?coal:0xe77834,0,len/2,0,i===2?.087:.236,len,i===2?.087:.206)
    box(b,metal,.094,len/2,0,.054,len*.66,.128)
    return b
  })
  for(const k of [-1,1]){
    for(let i=0;i<2;i++){
      const p=joints[i]
      link(p,0x30383e,[.05,.09,.1*k],[.14,.68,.103*k],.042)
      for(const y of [.08,.88])for(let n=0;n<6;n++){
        cyl(p,metal,Math.sin(tau*n/6)*.093,y+.09*Math.cos(tau*n/6),k*.14,.012,.018).rotation.x=Math.PI/2
      }
    }
    box(tool,metal,.0,.29,.47+.27*k,3.18,.062,.043)
  }
  for(const z of [.25,.469]){
    box(tool,0x46657a,0,.324,z,3.05,.1,.082)
    box(tool,metal,0,.382,z,3.08,.018,.105)
  }
  const spot=cyl(tool,ice,0,.408,.47,.046,.027)
  spot.name='TCP cursor'
  const traced=box(tool,ice,0,.402,.47,1,.013,.014)
  // Two-link inverse kinematics, with the torch following the seam.
  function weld(u,raise=0){
    const x=(u*2-1)*1.36
    const dx=Math.hypot(x,1.12)
    axis.rotation.y=Math.atan2(x,1.12)
    const low=.39,high=.74+raise
    const phi=Math.atan2(high-low,dx),a=Math.acos(Math.hypot(dx,high-low)/1.9)
    const angles=[a+phi,phi-a,-Math.PI/2]
    const p=v(0,low,0)
    joints.forEach((j,i)=>{
      j.position.copy(p);j.rotation.x=Math.PI/2-angles[i]
      p.addScaledVector(v(0,Math.sin(angles[i]),Math.cos(angles[i])),.95)
    })
    spot.position.set(x,.408+raise,.47)
    traced.position.x=(x-1.36)/2
    traced.scale.x=Math.max(.001,x+1.36)
  }
  const studies=simulationScreens(monitors,fixture,tool,scene.environment,texture,{...finishes,blue:finishes.led})
  const interior=group(scene)
  interior.name='Office equipment'
  const illuminate=deskIndicators(interior)
  const cue=floorCues(interior)
  const samples=workSamples(interior,[art[0].map,monitors[0].material.map,art[2].map,monitors[1].material.map,art[4].map])
  interior.add(architecture,base,desks,room,crews,planSurface,table,review,display)
  // No WebGL context or DOM listeners to clean up on an abandoned build.
  yield
  const workspace=engineeringStage({scene,group,box,pod,cyl,link,obj,compact,ink,material,fleet,table,tool,weld,palette:snapshot.palette,finishes,contact})
  yield
  const cutPreview=floorCutPreview(workspace,scene.environment,texture)
  const transfers=buildTransferPaths(scene)
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
  const orbit=new OrbitControls(cam,renderer.domElement)
  orbit.screenSpacePanning=false;orbit.enableDamping=true;orbit.dampingFactor=.14
  orbit.minPolarAngle=.19;orbit.maxPolarAngle=1.43
  let current,aspect,w,h,last=0,anim=0,frame,prevPlan,prevRow,prevCut,lastLight=-600,lastPose='',lost=false
  const unbindContext=bindContextGuard(renderer.domElement,{
    onLost:()=>{lost=true},
    onRestored:()=>{lost=false;renderer.shadowMap.needsUpdate=true;lastPose='';if(host)resize()}
  })
  const from=v(),to=v(),aim=v(),startAim=v(),delta=v()
  let ease=1,drag=false,separation=0,selection=-1,rest=0
  const viewStart=new T.Vector2(),viewEnd=new T.Vector2(),limited=v()
  let beginYaw=0,turn=0,inspectionMove=false,pullback=0
  let rise=0,stageMode='',director=null,focusDesk=-1
  let closeBay=null,processPose=null,tracking=false
  const headPoint=v()
  const detailOf=state=>state.workspace?.mode==='route'&&state.workspace.r.cycle[state.workspace.station]?
    stationX(state.workspace.r,state.workspace.station):null
  const sceneOf=state=>!state.travel&&state.section>=0&&state.workspace?.mode||''
  function offset(t){
    const dx=T.MathUtils.lerp(viewStart.x,viewEnd.x,t)
    const dy=T.MathUtils.lerp(viewStart.y,viewEnd.y,t)
    if(dx||dy)cam.setViewOffset(w,h,dx,dy,w,h)
    else if(cam.view?.enabled)cam.clearViewOffset()
  }
  function fit(instant=false,refocus=false){
    director=null
    const i=inputs.current.section
    const [x,z]=pos[i]||[0,0]
    const small=w<=760
    const pane=T.MathUtils.clamp(w*.405,386,640)
    const pad=T.MathUtils.clamp(.021*w,18,42)
    const available=i<0?1:small?.61:1-(pane+pad)/w
    viewStart.set(cam.view?.enabled?cam.view.offsetX:0,cam.view?.enabled?cam.view.offsetY:0)
    viewEnd.set(i>=0&&!small?(1-available)*w/2:0,i>=0&&small?h*(inspection.active||sceneOf(inputs.current)?.275:.187):0)
    const study=inputs.current.workspace
    processPose=study?.process||study?.nc?study.topView:null
    tracking=!!study?.nc?.follow
    if(study?.process||study?.nc)viewEnd.set(0,0)
    if(instant)offset(1)
    const overview=i<0
    aim.set(x,overview?1.38:[1.3,toolingDisplay.centre,.92,1.465,1.39][i],overview?.32:z+[0,0,0,-.22,0][i])
    let scale
    stageMode=sceneOf(inputs.current)
    // The independent inspection bench retains its original studio lighting.
    if(stageMode)sun.position.set(-18,40,23)
    else sun.position.set(...officeSun)
    closeBay=stageMode?detailOf(inputs.current):null
    if(inspection.active){
      beginYaw=table.rotation.y
      turn=Math.atan2(Math.sin(inspection.yaw-beginYaw),Math.cos(inspection.yaw-beginYaw))
      if(instant)table.rotation.y=inspection.yaw
      const fraction=small?.35:1
      scale=inspection.frame(aim,delta,aspect*(small?.94:available)/fraction,vertical*fraction)
    }else if(study?.nc){
      aim.set(0,1.25,0)
      if(tracking)ncTarget(study.nc,aim)
      scale=(tracking?Math.max(1.87/aspect,1.53):Math.max(5.83/aspect,4.04))/vertical
      delta.set(...(study.topView?[0,1,.002]:tracking?[.47,.66,1]:[.28,1.35,1])).normalize()
    }else if(study?.process){
      const fixture=stageMode==='fixture',part=stageMode==='supply'
      const span=fixture?5.15:part?4.98:4.25
      aim.set(0,.98+(part?1:.27),0)
      scale=Math.max(span/aspect,span*(part?1.1:.94))/vertical
      if(study.topView)delta.set(0,1,.002).normalize()
      else delta.set(.36,part?.54:fixture?1.05:1.22,1).normalize()
    }else if(closeBay!=null){
      aim.set(closeBay,1.405,-.19)
      scale=Math.max(1.43/(small?.38:1),1.53/(aspect*(small?.92:available)))/vertical
      delta.set(.365,.65,1).normalize()
    }else if(stageMode){
      const high=['design','bom'].includes(stageMode),flat=['program','fixture'].includes(stageMode)
      const span=high?5.28:flat?4.14:['line','route'].includes(stageMode)?3.87:4.93
      aim.set(0,.98+(high?1.39:flat?.62:['line','route'].includes(stageMode)?.42:1.03),0)
      scale=Math.max(span/(small?.37:1),(flat?5.13:5.67)/(aspect*(small?.92:available)))/vertical
      const production=stageMode==='line'||stageMode==='route'
      delta.set(flat?.30:production?.20:.34,flat?1.15:production?.791:high?.32:.49,1).normalize()
    }else if(i===1){
      // Include the full plinth and the header of the freestanding display.
      aim.set(x,small?1.25:1.136,z)
      const span=Math.max((toolingDisplay.centre+toolingDisplay.height/2+.61)/(small?.57:1),
        (toolingDisplay.width+.53)/(aspect*(small?.91:available)))
      scale=span/vertical
      // Long shots on narrow screens look over the front glass partition.
      const pitch=T.MathUtils.lerp(.172,.44,T.MathUtils.smoothstep(scale,9,11))
      delta.set(-.084,pitch,1).normalize()
    }else if(overview){
      // Fit the actual silhouette with room for the header and foreground.
      // Do not zoom all the way out to the district on narrow screens.
      const pitch=T.MathUtils.clamp(.961-(aspect-1.66)*.44,.62,1.055)
      delta.set(.087,Math.sin(pitch),Math.cos(pitch)).normalize()
      const right=v(0,1,0).cross(delta).normalize(),up=delta.clone().cross(right)
      scale=0
      for(const [px,pz] of perimeter)for(const y of [-.62,3.47]){
        const point=v(px,y,pz).sub(aim)
        const u=point.dot(right),height=point.dot(up)
        const bound=Math.max(Math.abs(u)/(.925*aspect),Math.abs(height)/(height<0?.914:.821))
        scale=Math.max(scale,point.dot(delta)+2*bound/vertical)
      }
    }else{
      const span=Math.max([1.65,1.918,1.41,2.03,2.65][i]/(small?.58:1),[2.08,2.82,2.34,2.83,3.74][i]/(small?aspect*.89:aspect*available))
      scale=span/vertical
      delta.set([.25,.152,.032,-.167,.09][i],[.41,.32,.947,.298,.32][i],i===2?.348:.89).normalize()
    }
    delta.multiplyScalar(scale)
    to.copy(aim).add(delta)
    if(instant){cam.position.copy(to);orbit.target.copy(aim);ease=1}
    else{from.copy(cam.position);startAim.copy(orbit.target);ease=0}
    // Between two close-ups, back away just enough to see the move across
    // the machine instead of skimming through its panels.
    pullback=refocus&&!instant?Math.min(1.5,startAim.distanceTo(aim)*1.2):0
    // Cross the circulation spine above partitions when following the tour.
    rise=current>=0&&!overview&&!inspectionMove?Math.min(10,startAim.distanceTo(aim)*.32):0
    orbit.enablePan=overview||!!study?.nc&&!tracking
    orbit.minDistance=overview?9:1.35;orbit.maxDistance=scale*(overview?1.46:1.82)
    orbit.minAzimuthAngle=overview?-.48:-1.33;orbit.maxAzimuthAngle=overview?.52:1.33
    if(inspection.active){
      orbit.minDistance=Math.max(.035,scale*.32)
      orbit.maxDistance=Math.max(4.5,scale*1.8)
    }
    if(stageMode||inspection.active){orbit.minAzimuthAngle=-Infinity;orbit.maxAzimuthAngle=Infinity}
    orbit.minPolarAngle=(study?.process||study?.nc) ? .001:overview?.5:inspection.active?.025:.06
    orbit.maxPolarAngle=overview?1.05:inspection.active?1.52:1.45
    if(current!==i&&i===0)selection=-1
    if(adjusted)inputs.current.setAdjusted?.(false)
    current=i;drag=false;adjusted=false
    if(instant)orbit.update()
  }
  const resBudget=rdPixelBudget()
  function sizeBuffer(force=false){
    const ratio=resBudget.ratio(window.devicePixelRatio,w,h)
    if(!force&&renderer.getPixelRatio()===ratio)return
    renderer.setDrawingBufferSize(w,h,ratio)
    Object.assign(renderer.domElement.style,{width:w+'px',height:h+'px'})
  }
  function resize(){
    const sameSize=host.clientWidth===w&&host.clientHeight===h
    w=host.clientWidth||1;h=host.clientHeight||1;aspect=w/h
    resBudget.reset()
    sizeBuffer(!sameSize)
    cam.aspect=aspect;cam.updateProjectionMatrix()
    fit(true)
  }
  const watcher=new ResizeObserver(()=>{
    if(host&&(host.clientWidth!==w||host.clientHeight!==h))resize()
  })
  let down,adjusted=false
  function pointer(e){
    down=null
    if(e.button!==0||e.isPrimary===false)return
    // Pointer-down also stops the tour. Preserve the visible sample's owner
    // before its preview disappears and exposes a different desk behind it.
    const r=host.getBoundingClientRect()
    const sample=current<0?samples.pick(e.clientX-r.left,e.clientY-r.top):null
    down=[e.clientX,e.clientY,sample]
  }
  // Resolve the actual object on the desk. A drag still belongs to OrbitControls.
  function orderHit(ray){
    const s=inputs.current
    if(ease<1||current!==s.section||s.travel)return null
    if(current===0)return ray.intersectObject(fleet[s.model].stand,true).length?0:null
    if(current===1||current===3)return ray.intersectObject(monitors[current===1?0:1]).length?0:null
    if(current===2){
      const hit=ray.intersectObject(planSurface)[0]
      if(!hit?.uv)return null
      if(s.nestTrial)return 0
      const y=(1-hit.uv.y)*841-102
      return y>=0&&y<643?Math.floor(y*s.rows.length/643):null
    }
    if(current===4){
      const hit=ray.intersectObject(projectScreen)[0]
      if(hit?.uv){
        const y=(1-hit.uv.y)*576-186
        if(y>=0&&y<297)return Math.floor(y/99)
      }
      for(const [i,o] of fleet.entries())if(ray.intersectObject(o.copy,true).length)return i
    }
    return null
  }
  function indicateSample(e){
    if(inputs.current.orderPick&&!down){
      const r=host.getBoundingClientRect(),ray=new T.Raycaster()
      ray.setFromCamera({x:2*(e.clientX-r.left)/w-1,y:1-2*(e.clientY-r.top)/h},cam)
      renderer.domElement.style.cursor=orderHit(ray)==null?'':'pointer'
      return
    }
    if(!inputs.current.overviewClock)return
    const r=host.getBoundingClientRect()
    renderer.domElement.style.cursor=samples.pick(e.clientX-r.left,e.clientY-r.top)!=null?'pointer':''
  }
  function click(e){
    const start=down;down=null
    if(!start||inputs.current.travel||Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>5)return
    if(start[2]!=null&&current<0)return select(start[2])
    const r=host.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera({x:2*(e.clientX-r.left)/w-1,y:1-2*(e.clientY-r.top)/h},cam)
    if(current>=0){
      // Protect the desk, models and monitor from accidental exits. Active
      // workspaces own their own hit area and keep the panel close button.
      if(stageMode){
        const work=inputs.current.workspace
        if(work?.pick&&work.mode===stageMode){
          const id=workspace.pick(work,ray)
          if(id>=0||stageMode==='route'&&closeBay!=null)work.pick(id<0?null:id)
        }
        return
      }
      if(inputs.current.orderPick){
        const n=orderHit(ray)
        if(n!=null)inputs.current.orderPick(n)
        return
      }
      if(inspection.active||ease<1||inputs.current.batch)return
      if(current===4&&inputs.current.projectOpen){
        for(const [i,asset] of fleet.entries())if(ray.intersectObject(asset.copy,true).length)return inputs.current.projectSelect(i)
        if(ray.intersectObject(projectScreen).length)return inputs.current.projectOpen()
      }
      const point=ray.ray.intersectPlane(new T.Plane(v(0,1,0),-.8),v())
      const [x,z]=pos[current]
      const [dx,dz]=[[1,1],[1.24,.7],[1.21,.68],[1.24,.7],[1.54,.78]][current]
      if(current===4&&inputs.current.projectOpen&&point&&Math.abs(point.z-z+.087)<.32){
        const model=Math.round((point.x-x)/.73)+1
        if(fleet[model]&&Math.abs(point.x-x-(model-1)*.73)<.34)return inputs.current.projectSelect(model)
      }
      if(point&&Math.abs(point.x-x)<dx&&Math.abs(point.z-z)<dz)return
      const focus=[table,monitors[0].parent,planSurface,monitors[1],review][current]
      if(!ray.intersectObject(focus,true).length)select(-1)
      return
    }
    // Pick the actual scale models before the floor directly behind them.
    for(const [stand,id] of [[table,0],[review,4]]){
      if(stand.visible&&ray.intersectObject(stand,true).some(hit=>{
        for(let o=hit.object;o;o=o.parent)if(!o.visible)return false
        return true
      }))return select(id)
    }
    const point=ray.ray.intersectPlane(new T.Plane(v(0,1,0),-1.03),v())
    if(!point)return
    const zone=sectionAt(point.x,point.z)
    if(zone!==-1)select(zone)
  }
  orbit.addEventListener('start',()=>{
    if(ease<1&&inspectionMove){
      cam.position.copy(to);orbit.target.copy(aim)
      if(inspection.active)table.rotation.y=inspection.yaw
    }
    if(director){
      director=null;adjusted=true;inputs.current.setAdjusted?.(true)
    }
    drag=true;ease=1;offset(1);rest=performance.now()+4200;pause?.()
  })
  orbit.addEventListener('change',()=>{
    if(drag&&!adjusted&&inputs){adjusted=true;inputs.current.setAdjusted?.(true)}
  })
  let travelPose=null
  function draw(now){
    if(!host)return
    frame=requestAnimationFrame(draw)
    const active=!!inputs.current.travel||drag||ease<1||!!stageMode||inspection.active||!!director
    if(lost||document.hidden||(!active&&now-last<32))return
    const dt=Math.min(.085,(now-last)/1000);last=now
    const state=inputs.current
    const travel=state.travel
    if(!state.overviewClock&&!state.orderPick&&renderer.domElement.style.cursor)renderer.domElement.style.cursor=''
    if(travel?.covered)return
    // Ignore transitions, drags and isolated stalls. Downshift only after
    // sustained slow windows under the idle throttle, and recover when fast.
    if(!travel&&!stageMode&&ease>=1&&!drag&&resBudget.sample(dt,w,h,renderer.getPixelRatio())){
      sizeBuffer()
    }
    // At altitude maintain the same visibility across portrait and landscape.
    const climb=travel?T.MathUtils.smoothstep(travel.lift,.66,1):0
    const range=1.35+climb*(4.5*Math.max(1,1.36/cam.aspect)-1.35)
    scene.fog.density=.0056/range
    const check=!travel&&state.section===0?state.inspection:null
    const refocus=inspection.active&&!!check
    if(check&&stageMode&&!sceneOf(state))workspace.update(null,0)
    const changed=inspection.sync(check)
    if(changed){
      inspectionMove=true
      renderer.shadowMap.needsUpdate=true
      rest=now+1150
    }
    if(stageMode!==sceneOf(state)){
      const samePlate=state.workspace?.process&&['process','fixture'].includes(stageMode)&&['process','fixture'].includes(sceneOf(state))
      fit(!samePlate||state.reduced||!state.motion)
      renderer.shadowMap.needsUpdate=true;lastPose=''
    }
    else if(current!==state.section||changed)fit(state.reduced,refocus)
    else if(tracking!==!!state.workspace?.nc?.follow)fit(state.reduced||!state.motion)
    else if(processPose!==(state.workspace?.process||state.workspace?.nc?state.workspace.topView:null))fit(state.reduced||!state.motion)
    else if(stageMode==='route'&&detailOf(state)!==closeBay)fit(state.reduced||!state.motion,true)
    if(state.motion)anim+=dt
    const tour=current<0&&state.orientation&&!travel&&!state.reduced&&!state.flow&&state.overviewClock
    if(director&&!tour){
      director=null
      if(!travel&&cam.position.distanceToSquared(to)>.00001)fit(false)
    }
    if(tour){
      if(!director){
        drag=false;adjusted=false;state.setAdjusted?.(false)
        ease=1;offset(1)
        director=tourCamera(cam,orbit,to,aim)
      }
      director(tour)
    }else if(ease<1){
      ease=Math.min(1,ease+dt*(inspectionMove?1.35:1.16))
      const t=ease*ease*(3-2*ease)
      if(inspection.active)table.rotation.y=beginYaw+turn*t
      cam.position.lerpVectors(from,to,t);orbit.target.lerpVectors(startAim,aim,t)
      cam.position.y+=rise*4*t*(1-t)
      if(pullback)cam.position.addScaledVector(delta,pullback*4*t*(1-t)/delta.length())
      offset(t)
      cam.lookAt(orbit.target)
    }else if(!travelPose){
      orbit.update()
      if(current<0&&drag){
        limited.copy(orbit.target)
        limited.x=T.MathUtils.clamp(limited.x,-22,22)
        limited.z=T.MathUtils.clamp(limited.z,-10,11)
        cam.position.sub(orbit.target).add(limited)
        orbit.target.copy(limited)
      }
    }
    if(tracking&&!travel&&ease>=1){
      ncTarget(state.workspace.nc,headPoint).sub(orbit.target)
      if(!state.reduced&&state.motion)headPoint.multiplyScalar(1-Math.exp(-dt*18))
      cam.position.add(headPoint);orbit.target.add(headPoint)
    }
    if(ease>=1){
      inspectionMove=false
      if(inspection.active)table.rotation.y=inspection.yaw
    }
    if(selection!==state.model){
      if(!inspection.active)table.rotation.y=-.38
      selection=state.model
      if(current===0)rest=now+1050
    }
    if(state.motion&&!inspection.active&&now>=rest){
      table.rotation.y+=dt*.23
    }
    const pose=cue(state.tourPlan?.valid===false?null:tour||null)
    const target=state.split&&current===0?1:pose.split
    separation=state.reduced?target:T.MathUtils.damp(separation,target,7,dt)
    const travelY=separation*.39/(16*fleet[state.model].scale)
    spindle.visible=travelY>.0001
    spindle.position.set(fleet[state.model].axisX,.096+travelY/2,0)
    spindle.scale.y=.05+travelY
    refreshProjects(state)
    fleet.forEach(({stand,lift,scale,copy},i)=>{
      const target=(current===4&&i===(state.batch?state.model:state.pmModel)?1.21:1)/(32*scale)
      copy.scale.setScalar(state.reduced?target:T.MathUtils.damp(copy.scale.x,target,9,dt))
      const {sample,turn,centre,size}=tracks[i],factor=copy.scale.x*16*scale
      turn.visible=i===state.model
      sample.position.x=copy.position.x+centre.x*factor
      sample.position.z=copy.position.z+centre.z*factor
      sample.scale.set(size.x*1.26*factor,size.z*1.28*factor,1)
      stand.visible=i===state.model
      lift.position.y=separation*.39/scale
    })
    if(travel&&!travelPose)travelPose={eye:cam.position.clone(),aim:orbit.target.clone(),offset:cam.view?.enabled?{...cam.view}:null}
    if(travel){
      const q=travelPose.offset
      if(q){
        const k=1-T.MathUtils.smoothstep(travel.lift,0,.52)
        cam.setViewOffset(w,h,k*q.offsetX,k*q.offsetY,w,h)
      }
      district.update(cam,1-travel.lift,travelPose.eye,travelPose.aim)
    }else{
      if(travelPose){travelPose=null;fit(true)}
      district.update(cam,null,to,aim,!!(state.workspace?.process||state.workspace?.nc))
    }
    // The rug sits 14 mm above the slab, with 2 mm joints. A fixed
    // close-up near plane loses that separation at the overview distance.
    // Use the final eye height (including the flight), leaving the first
    // ten metres clear for the models, team, controls and raised camera.
    const near=inspection.active||inspectionMove?
      T.MathUtils.clamp(cam.position.distanceTo(orbit.target)*.12,.004,.18):Math.max(.18,(cam.position.y-10)*.46)
    const far=travel?960*range:Math.max(180,cam.position.distanceTo(orbit.target)*5.5)
    if(cam.near!==near||cam.far!==far){
      cam.near=near;cam.far=far;cam.updateProjectionMatrix()
    }
    taskLight(current>=0&&!travel ? .5 : 0,orbit.target,cam.position,0)
    // The descending camera cannot see inside until the roof starts to lift.
    const detailShadow=stageMode==='nc'||stageMode==='process'||stageMode==='fixture'||stageMode==='route'||stageMode==='line'
    if(detailShadow!==(sun.shadow.camera.right===3.4)){
      const span=detailShadow?3.4:33
      Object.assign(sun.shadow.camera,{left:-span,right:span,top:detailShadow?3.4:31,bottom:detailShadow?-3.4:-31})
      sun.shadow.camera.updateProjectionMatrix()
      renderer.shadowMap.needsUpdate=true
    }
    workspace.update(stageMode?state.workspace:null,anim)
    if(stageMode&&(now-lastLight>145||lastPose!==stageMode)){
      lastLight=now;lastPose=stageMode;renderer.shadowMap.needsUpdate=true
    }
    interior.visible=!stageMode&&(!travel||travel.lift<.37)
    illuminate(state,anim)
    if(interior.visible)updateInterior(state,now,pose)
    const transfer=current<0&&!travel&&ease>=.98?state.flow:null
    if(transfer){
      const {packet,clock,paused,meter}=transfer
      if(clock.key!==packet.key){
        clock.key=packet.key
        clock.progress=0
      }
      if(!paused&&clock.progress<1){
        clock.progress+=dt*1000/transferDuration
        if(clock.progress>=1){clock.progress=1;transfer.next()}
      }
      meter?.current?.style.setProperty('--phase',String(clock.progress))
    }
    transfers.update(transfer?{packet:transfer.packet,progress:transfer.clock.progress}:null,cam)
    if(current<0&&!travel){
      cam.updateMatrixWorld()
      placePins(transfer?.meter?.current)
    }else samples.display(state,cam,w,h,[])
    renderer.render(scene,cam)
    if(check?.tag)inspection.annotate(check.tag,cam,w,h,w-2*viewEnd.x,ease)
    if(stageMode==='nc')workspace.annotateNc(state.workspace.ncLabels,cam,w,h)
    if(stageMode&&state.workspace.marks)workspace.annotateProcess(state.workspace,cam,w,h)
    if(stageMode&&state.workspace.tag)workspace.annotate(state.workspace,cam,w,h,w-2*viewEnd.x)
    if(stageMode==='design'&&state.anchor)workspace.projectDrawing(state.workspace,state.anchor,cam,w,h,w-2*viewEnd.x-24)
  }
  function updateInterior(state,now,pose){
    // The camera approaches the tooling display through a busy aisle.
    // Clear it on entry, and restore people only after pulling away.
    if(state.travel)focusDesk=-1
    else if(current===1||ease>.45)focusDesk=current
    updateStaff(anim,current>=0||cam.position.distanceTo(orbit.target)<39,false,focusDesk)
    const shape=[state.model,state.open,state.split,focusDesk].join('/')
    if(lastPose!==shape||now-lastLight>650&&state.motion){
      lastLight=now;lastPose=shape;renderer.shadowMap.needsUpdate=true
    }
    const d=state.batch&&current===1?0:fixture.update(state,anim,pose.fixture)
    // Preserve per-frame scrubbing in the active simulation. Distant
    // office monitors only need a low refresh rate while on the overview.
    const progress=current===3?state.u:pose.weld??(.5+.47*Math.sin(Math.floor(anim*10)*.123))
    weld(progress)
    studies.update(renderer,d,progress,state,anim)
    const studyChanged=boardMap.userData.study!==state.study
    if(studyChanged||boardMap.userData.intake!==state.intake||boardMap.userData.nc!==state.ncDrawing?.layout||prevPlan!==state.rows||prevRow!==state.row||prevCut!==state.coversFirst||boardMap.userData.batch!==state.batch){
      boardMap.userData.study=state.study
      boardMap.userData.intake=state.intake
      boardMap.userData.nc=state.ncDrawing?.layout
      boardMap.userData.batch=state.batch
      const g=boardMap.image.getContext('2d')
      const rows=state.rows
      g.fillStyle='#e6e6de';g.fillRect(0,0,1189,841)
      g.strokeStyle='#495d63';g.lineWidth=2;g.strokeRect(19,19,1151,803)
      g.fillStyle='#213845';g.font='bold 26px monospace'
      g.fillText(state.batch?'03A  /   CAM     +     MX-03     '+(state.coversFirst?'COVERS FIRST':'WALLS FIRST'):'03A   /    CAM     +     CUTTING LIBRARY',43,59)
      g.font='19px monospace';g.fillText('NESTING PLAN     A0',914,57)
      const k=Math.min(867/state.width,655/(rows.length*180))
      rows.forEach((row,j)=>{
        const y=87+j*690/rows.length
        g.save();g.translate(46,y)
        g.scale(k,k)
        g.fillStyle=j===state.row?'#273e48':'#586a71';g.fillRect(0,0,stockOf(row,state.width),heightOf(row))
        for(const p of row){
          const {i}=p,{poly:path,holes}=plateGeometry(p)
          g.beginPath()
          for(const [px,py] of path)g.lineTo(px,py)
          g.closePath();g.fillStyle=colours[i];g.fill()
          g.strokeStyle='#173039';g.lineWidth=1.35;g.stroke()
          g.fillStyle='#173039'
          for(const [x,y,r] of holes){g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()}
        }
        g.restore()
        g.fillStyle='#203642';g.font='bold 23px monospace'
        g.fillText('NC-'+boardNo(j),944,y+42)
        g.font='20px monospace';g.fillText(labelFor(row),944,y+79)
        g.fillText(row.length+' PCS',944,y+113)
      })
      g.strokeRect(929,72,240,701);g.strokeRect(20,773,1149,49)
      g.fillStyle='#354951';g.font='19px monospace'
      g.fillText((state.batch?'MX-03':'STOCK')+'   /   CAM              '+sheetSize(rows[state.row]||[],state.width)+' mm  |     '+rows.length+' SHEETS              STUDY     /     NTS',44,804)
      {
        if(state.intake)drawOrderBrief(g,state.intake)
        else if(state.ncDrawing)drawNcSheet(g,state.ncDrawing)
        const map=art[2].map,g2=map.image.getContext('2d')
        g2.fillStyle='#0b1b25';g2.fillRect(0,64,768,368)
        g2.drawImage(boardMap.image,20,69,485,343)
        g2.font='500 21px sans-serif'
        if(state.intake){
          const {id,lines,units}=state.intake
          g2.fillStyle='#b4effd'
          g2.fillText(id||'DRAWINGS',515,112)
          for(const [j,l] of lines.entries()){
            g2.fillStyle=units.includes(l.unit)?'#8fe4cc':'#688799'
            g2.fillText(l.part.id+'   × '+l.qty,515,162+j*Math.min(53,230/Math.max(1,lines.length-1)),221)
          }
        }else if(state.ncDrawing){
          const {project:r,layout}=state.ncDrawing
          g2.fillStyle='#b4effd'
          for(const [j,s] of [layout.batch?.id||r.part.id,layout.batch?.material||r.part.material,layout.w+' x '+layout.h,(layout.qty??layout.cfg.qty)+' PCS',layout.yield.toFixed(1)+' %',(layout.feed??r.feed)+' mm/min'].entries())
            g2.fillText(s,515,110+j*52)
        }else rows.forEach((r,j)=>{
          g2.fillStyle=j===state.row?'#85f0cd':'#b7d6e6'
          g2.fillText('NC-'+boardNo(j)+'  /  '+labelFor(r),521,76+(j+.5)*340/rows.length)
        })
        map.needsUpdate=true
      }
      // Joint review combines the four sources side by side. It has no
      // approval ticks or invented project status on an unassigned floor.
      const reviewMap=art[4].map,reviewCtx=reviewMap.image.getContext('2d')
      for(let k=0;k<4;k++){
        const x=17+k%2*373,y=68+Math.floor(k/2)*180
        reviewCtx.drawImage(art[k].map.image,0,0,768,397,x,y,360,170)
        reviewCtx.strokeStyle='#5a898b';reviewCtx.lineWidth=2
        reviewCtx.strokeRect(x,y,360,170)
      }
      reviewMap.needsUpdate=true
      boardMap.needsUpdate=true;prevPlan=rows;prevRow=state.row;prevCut=state.coversFirst
    }
    if(studyChanged||state.study)drawStudy(boardMap,state,anim)
  }
  const deskTarget=v()
  function placePins(hud){
    const blocked=[]
    const state=inputs.current,clock=state.overviewClock
    const returning=clock&&!state.ready?.length&&!state.reduced&&!state.tourPaused
    const reveal=returning?T.MathUtils.smoothstep(clock.elapsed/phaseMs,.16,.28):1
    const edge=hud?hud.offsetLeft:Infinity,bottom=hud?hud.offsetTop+hud.offsetHeight:0
    if(hud)blocked.push({x:edge+hud.offsetWidth/2,y:bottom,hw:hud.offsetWidth/2+8,h:hud.offsetHeight})
    pos.forEach(([x,z],i)=>{
      const el=pins[i];if(!el)return
      // During a close-up the other desks can be far outside the frustum.
      // Do not project their leaders into the scrollable area of the floor.
      if(clock&&state.ready?.length&&!state.ready.includes(i)){
        el.style.visibility='hidden'
        el.style.setProperty?.('--leader','0px')
        return
      }
      const at=v(x,[1.94,2.23,1.11,2.23,1.46][i],z).project(cam)
      const preview=samples.layout(state,i,w,h,el.offsetHeight||42)
      const opacity=preview?.opacity??reveal
      const inside=!!preview||at.z<1&&at.z> -1&&Math.abs(at.x)<1&&Math.abs(at.y)<1
      el.style.opacity=opacity===1?'':String(opacity)
      if(!inside||!opacity){
        el.style.visibility='hidden'
        el.style.setProperty?.('--leader','0px')
        return
      }
      const sx=(at.x+1)*w/2,sy=(1-at.y)*h/2
      const margin=el.offsetWidth*.5+8
      const left=preview?.x??Math.max(margin,Math.min(w-margin,sx))
      el.style.left=left+'px'
      const narrow=w<=640&&h>w
      const lift=w>940&&h>=580?Math.min(64,h*.052):0
      // Leave a fixed gap between the north and south desks on phones.
      // It does not depend on which task is ready, so labels stay stable.
      const y=narrow&&i===4?Math.min(sy-119,h*.5-152):sy-lift-(narrow&&i<2?20:0)
      const clear=sx+margin>edge-6?bottom+8+(el.offsetHeight||42):0
      const top=preview?.bottom??Math.max(clear,narrow?137:w<=760?95:98,Math.min(h-85,y))
      el.style.top=top+'px'
      if(!hud&&(state.orientation||state.ready?.includes(i))){
        deskTarget.copy(deskPoints[i]).project(cam)
        const dx=(deskTarget.x+1)*w/2-left,dy=(1-deskTarget.y)*h/2-top
        const connect=!preview||dy>5&&Math.abs(deskTarget.x)<1&&Math.abs(deskTarget.y)<1
        el.style.setProperty?.('--leaderAlpha',connect?'1':'0')
        el.style.setProperty?.('--leader',connect?Math.hypot(dx,dy)+'px':'0px')
        el.style.setProperty?.('--tilt',Math.atan2(-dx,dy)+'rad')
      }else{
        el.style.setProperty?.('--leader',Math.max(17,sy-top+26)+'px')
        el.style.setProperty?.('--tilt','0rad')
      }
      el.style.visibility='visible'
      blocked.push({desk:i,preview,x:left,y:top,hw:margin,h:el.offsetHeight||42})
    })
    if(clock){
      state.tourProgress?.style.setProperty('--elapsed',((clock.index+clock.elapsed/phaseMs)*100/overviewSteps.length).toFixed(1)+'%')
      const office=state.tourGate
      if(office){
        const p=deskTarget.copy(terminals[5]).project(cam)
        const half=office.offsetWidth/2+12
        office.style.left=T.MathUtils.clamp((p.x+1)*w/2,half,w-half)+'px'
        office.style.top=T.MathUtils.clamp((1-p.y)*h/2+10,110,h-office.offsetHeight-105)+'px'
        office.style.opacity=String(reveal)
      }
    }
    samples.display(state,cam,w,h,blocked,cutPreview.projection(renderer,state))
    transfers.project(pins[5],pins[6],cam,w,h,blocked)
  }
  // Link the two study displays against their own targets. Queue the office
  // materials separately so that entering a workshop can pause the entire job.
  const parallel=renderer.extensions?.has('KHR_parallel_shader_compile')
  function compile(){
    cam.aspect=16/9;cam.updateProjectionMatrix()
    cam.position.set(8,68,76);cam.lookAt(0,1,0)
    return parallel?Promise.resolve():renderer.compileAsync(scene,cam)
  }
  function prime(){
    return paceUploads(renderer,prepareDraws())
  }
  function* prepareDraws(){
    if(parallel){
      // The first PBR material also triggers filtering of the shared HDR
      // in this renderer. Allocate the target and warm the conversion first.
      const hdr=scene.environment
      const prefilter=hdr?.mapping===T.EquirectangularReflectionMapping?new T.PMREMGenerator(renderer):null
      try{
        if(prefilter){
          renderer.initTexture(hdr)
          yield
          const convert=stagedPrograms(renderer,()=>studies.prepareLighting(renderer,prefilter))
          yield
          while(!convert(performance.now()+5))yield
          yield
        }
        const ready=stagedPrograms(renderer,()=>studies.compile(renderer,0))
        yield
        while(!ready(performance.now()+5))yield
      }finally{prefilter?.dispose()}
      for(const submit of [()=>studies.compile(renderer,1),()=>renderer.compile(scene,cam)]){
        yield
        const ready=stagedPrograms(renderer,submit)
        yield
        while(!ready(performance.now()+5))yield
      }
      yield
    }
    renderer.setSize(64,36,false)
    weld(.5)
    const open=fixture.update()
    for(let i=0;i<2;i++){
      if(parallel)yield* studies.prime(renderer,i)
      studies.update(renderer,open,.5,undefined,0,i)
      yield
    }
    // Build shadow pipelines one layout at a time. A partial map cannot
    // survive a yield as the current map. The final render refreshes it.
    const depth=new Set()
    yield* drawBatches(scene,mesh=>{
      const shadows=renderer.shadowMap.needsUpdate
      const key=[!!mesh.isInstancedMesh,!!mesh.instanceColor,!!mesh.material.map,mesh.material.side].join('/')
      const first=parallel&&mesh.castShadow&&!depth.has(key)
      if(first)depth.add(key)
      renderer.shadowMap.needsUpdate=first
      try{renderer.render(scene,cam)}
      finally{renderer.shadowMap.needsUpdate=shadows}
    },parallel?72:0)
    renderer.render(scene,cam)
  }
  function mount(target,state,labels,choose,halt,params,plan){
    host=target;inputs=state;pins=labels;select=choose;pause=halt
    host.append(renderer.domElement)
    current=undefined;selection=-1;last=0;anim=0;travelPose=null;rest=0
    lastPose='';prevPlan=null;review.rotation.y=0;separation=0
    orbit.enabled=true
    snapshot.refresh(fleet,params,plan)
    resize();watcher.observe(host)
    host.addEventListener('pointermove',indicateSample)
    host.addEventListener('pointerdown',pointer);host.addEventListener('pointerup',click)
    frame=requestAnimationFrame(draw)
  }
  function suspend(){
    if(!host)return
    cancelAnimationFrame(frame);watcher.disconnect();orbit.enabled=false
    host.removeEventListener('pointermove',indicateSample)
    host.removeEventListener('pointerdown',pointer);host.removeEventListener('pointerup',click)
    renderer.domElement.remove()
    inspection.clear();inspectionMove=false
    workspace.update(null,0);director=null
    host=inputs=pins=select=pause=down=null
  }
  return {compile,prime,mount,suspend,reset:()=>fit(true),dispose(){
    suspend();unbindContext();orbit.dispose()
    const dispose=new Set()
    scene.traverse(o=>{
      if(o.geometry)dispose.add(o.geometry)
      if(o.isInstancedMesh)dispose.add(o)
      if(o.material)for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        dispose.add(mat)
        if(mat.map)dispose.add(mat.map)
      }
    })
    workspace.collectNcMaterials(dispose)
    cutPreview.dispose(dispose)
    studies.dispose(dispose)
    for(const item of dispose)if(!snapshot.borrowed.has(item))item.dispose()
    finish.dispose()
    sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss?.();renderer.domElement.remove()
  }}
}
