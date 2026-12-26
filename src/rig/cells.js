import {weldPool} from './weldPool'
import {dressRigSteps} from './rigHardware.js'
import {assemblyPalette,shellFinish,shellSurface} from './productFinish.js'
import {offsetAt,easeAt} from './explosion'
import * as T from 'three'
import {box,shaft,group,vec,batch,side,ease,P,mesh} from '../workshop'
import {consoleStand} from '../fixtures'
import {stationDetails,rolledSteel} from './weldLine'
import {seamMotion} from './seam.js'
import {cuttingCell,paintCell} from './surfaceCells'
import {welder} from './welder'
import {fillet,mastDetails,mastLugs} from './fabrication'
import {machineCell} from './machineTools'
import {assemblyCell} from './assemblyCell'
import {frameCell} from './frameCell'
import {ids,fitTimes} from './simulation'
const PI=Math.PI
export const weldPos=[[12,-18.6],[0,-18.6],[-12,-18.6],[-24,-18.6],[-24,-37],[-12,-37],[0,-37],[12,-37],[3,-82],[15,-82]]
export const split=[[-2.9,0,.2],[-3.4,1.4,1.7],[-2,1.5,-1],[.1,0,0],[.1,1.07,0],[.1,2.1,0],[.1,3.1,0],[2.6,.55,1.6],[4,0,0],[0,0,0]]
export function asset(source,name){
  const g=source.getObjectByName(name).clone(true)
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  return g
}
export function panel(plan){
  const sh=new T.Shape(plan.outlines[0].map(([x,y])=>new T.Vector2(x,y)))
  for(const [x,y,r] of plan.bores[0]){
    const hole=new T.Path()
    hole.absarc(x,y,r,0,2*PI,true);sh.holes.push(hole)
  }
  const geo=new T.ExtrudeGeometry(sh,{depth:.016,bevelEnabled:false,curveSegments:28})
  geo.translate(0,0,-.008)
  geo.userData.owned=true
  return geo
}
export function rigModel(source,projection){
  const build=prepareRigModel(source,projection)
  let part=build.next()
  while(!part.done)part=build.next()
  return part.value
}
export function* prepareRigModel(source,projection){
  const root=asset(source,'RotaryRig')
  const palette=assemblyPalette(root)
  yield* dressRigSteps(ids.map(n=>root.getObjectByName(n)),palette)
  // Keep a neutral copy before applying shaders or adding the editable
  // side plate. Assembly can then reuse all the expensive static geometry.
  const template=projection?root.clone(true):null
  const rig=finishRig(root,projection,palette)
  if(template)rig.lineRig=()=>finishRig(template.clone(true),false,assemblyPalette(source.getObjectByName('RotaryRig')))
  return rig
}
function finishRig(root,projection,palette){
  const units=ids.map(n=>root.getObjectByName(n)),mats=[]
  const finishes=new Map()
  const outlines=[],scan={value:-8},intensity={value:0}
  const paint=palette.bodyPaint
  const sideplate=mesh(units[4],new T.BufferGeometry(),P(paint.color,paint.metalness,paint.roughness),3.11,8.05,.316)
  sideplate.rotation.z=Math.PI/2
  sideplate.name='SP'
  units.forEach((unit,i)=>{
    unit.traverse(o=>{
      if(!o.isMesh)return
      o.userData.index=i
      if(!projection){
        // The parked fleet shares the GLB materials. Keep their shaders intact.
        if(!finishes.has(o.material)){
          const mat=o.material.clone()
          mat.onBeforeCompile=shellSurface
          finishes.set(o.material,mat)
        }
        o.material=finishes.get(o.material)
        return
      }
      const mat=o.material.clone()
      mat.color.lerp(new T.Color(0xc4d2e0),.34)
      mat.onBeforeCompile=shader=>{
        shellSurface(shader)
        shader.uniforms.scanHeight=scan
        shader.uniforms.studioLight=intensity
        shader.vertexShader='varying float scanY;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          scanY=(modelMatrix*vec4(transformed,1.)).y;
          #include <project_vertex>`)
        shader.fragmentShader='varying float scanY;uniform float scanHeight;uniform float studioLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.4);
          float band=abs(scanHeight-scanY);
          outgoingLight+=edge*mix(vec3(.38,.48,.5),vec3(.016,.027,.047),studioLight);
          outgoingLight+=mix(1.,.09,studioLight)*vec3(.32,1.,.82)*(1.5*exp(-13.*band)+.25*exp(-1.45*band));
          #include <opaque_fragment>`)
      }
      mat.metalness=Math.min(.77,mat.metalness)
      mat.transparent=true;mat.opacity=.9
      const normal=mat.color.clone()
      const shell=o.userData.hardware?palette[mat.name]:shellFinish(mat.name,i,o===sideplate,palette)
      mats.push({mat,normal,shell,i,glass:o.userData.glass,plate:o===sideplate,roughness:mat.roughness,metalness:mat.metalness})
      o.material=mat
    })
  })
  // Dense assemblies can span multiple frames. Publish only a complete wire,
  // and let a direct inspection resume the exact same mesh iterator.
  let pendingEdges
  function technicalEdges(limit=units.length,deadline=Infinity){
    while(outlines.length<Math.min(limit,units.length)){
      const unit=units[outlines.length]
      pendingEdges??=unitEdges(unit)
      const step=pendingEdges.next()
      if(step.done){
        pendingEdges=null
        outlines.push(step.value)
        unit.add(step.value)
      }
      if(deadline!==Infinity&&performance.now()>=deadline)return
    }
  }
  function* unitEdges(unit){
    const lines=[],pos=vec()
    for(const o of unit.children){
      if(!o.isMesh||o===sideplate||o.userData.hardware)continue
      o.updateMatrix()
      const edges=new T.EdgesGeometry(o.geometry,32)
      const coords=edges.attributes.position
      for(let j=0;j<coords.count;j++){
        pos.fromBufferAttribute(coords,j).applyMatrix4(o.matrix)
        lines.push(pos.x,pos.y,pos.z)
      }
      edges.dispose()
      yield
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(lines,3))
    const wire=new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,depthWrite:false}))
    wire.renderOrder=2;wire.raycast=()=>{}
    wire.visible=false
    return wire
  }
  let lastPlate='',lastSelected,lastStudio,lastHologram,delta=0
  function sync(p,plan,selected,amount,phase,hologram=false,studio=false,detail=null,opacity=null){
    const reveal=studio&&amount>0
    scan.value=reveal&&amount<.38?-3+amount*66:-8
    intensity.value=hologram?0:1
    const key=p.length+'-'+p.hole
    if(lastPlate!==key){
      lastPlate=key;sideplate.geometry.dispose();sideplate.geometry=panel(plan)
      delta=(p.length-4800)/1000
      units[4].scale.y=p.length/4800
      // Keep the side plate at actual size and fix the lower interface at 5.65 m.
      sideplate.scale.x=4800/p.length
      sideplate.position.y=(5.65+(4.8+delta)/2+5.65*delta/4.8)*4800/p.length
      sideplate.userData.id=plan.parts[p.slot].id
    }
    sideplate.userData.id=plan.parts[p.slot].id
    if(selected!==lastSelected||studio!==lastStudio||hologram!==lastHologram){
      lastHologram=hologram
      lastStudio=studio
      lastSelected=selected
      for(const {mat,normal,shell,i,plate,roughness,metalness} of mats){
        const active=i===selected
        const solid=!hologram
        mat.color.copy(solid?shell.color:normal)
        mat.roughness=solid?shell.roughness:roughness
        mat.metalness=solid?shell.metalness:metalness
        mat.emissive.set(solid?0x000000:active?0x168778:0x12171c)
        mat.emissiveIntensity=active?.52:.42
        if(active&&hologram)mat.color.lerp(new T.Color(plate?0x85ffdc:0x47d4b6),plate?.92:.73)
        mat.opacity=active?1:selected<0?.92:.78
      }
    }
    units.forEach((u,i)=>{
      if(studio)u.position.fromArray(offsetAt(i,amount,detail!=null))
      else u.position.fromArray(split[i]).multiplyScalar(amount)
      if(i===4)u.position.y-=5.65*delta/4.8
      if(i===5||i===6)u.position.y+=delta
      if(i===9){u.scale.y=1+delta/15.79;u.visible=studio||amount<.05}
      if(projection&&i!==9)u.visible=true
      if(phase!=null){
        const a=fitTimes[i]
        // Seat each lifted assembly before the slings release at 82% of its interval.
        const f=ease(phase,a,a+(i===0?.165:i===9?.11:(fitTimes[i+1]-a)*.813))
        u.visible=(projection||phase>=a)&&(i!==9||studio||amount<.05)
        if(projection&&phase<a)return
        if(i===0)u.position.x-=4*(1-f)
        else if(i<3)u.position.y+=3.2*(1-f)
        else if(i===9)u.scale.y*=.95+.05*f
        else {u.position.x+=2.45*(1-f);u.position.y+=.72*(1-f)}
      }
    })
    if(projection){
      if(hologram||reveal)technicalEdges()
      outlines.forEach((wire,i)=>{
        wire.visible=hologram||reveal
        wire.material.color.set(i===selected?0x8affe4:0xf4f7ff)
        wire.material.opacity=studio&&!hologram?(i===selected?.084:.025)*easeAt(amount,0,.18)*(1-(detail??0))*(opacity?.[i]??1):phase!=null&&phase<fitTimes[i]?.08:i===selected?.77:.29
      })
      for(const {mat,i,glass} of mats){
        const future=phase!=null&&phase<fitTimes[i]
        mat.opacity=future?.145:i===selected?(hologram?.83:1):hologram?.43:.91
        if(studio&&!hologram){
          const fade=(1-(detail??0))*(opacity?.[i]??1)
          mat.opacity=fade*(glass?.48:i===9?.91:1)
          mat.depthWrite=!glass&&fade>.54
          mat.emissiveIntensity=i===selected?.063:.013
        }else{
          if(glass&&!future)mat.opacity*=.48
          mat.depthWrite=!glass&&!future
          mat.emissiveIntensity=i===selected?.52:.42
        }
      }
    }
    sideplate.position.z=.316+(studio?0:amount*1.75)
  }
  return {root,units,sync,sideplate,palette,outlines,edges:technicalEdges}
}
function plateOn(parent,plan,material,x,y,z){
  const plate=mesh(parent,panel(plan),material,x,y,z)
  plate.rotation.x=-PI/2
  return plate
}
function profile(parent,m,p,plan,fabricating=false){
  const L=p.length/1000,frame=group(parent)
  const bottom=plateOn(frame,plan,m.alloy,0,.008,0)
  const rails=side.map(s=>box(frame,m.iron,0,.042,.218*s,L,.051,.055,.005))
  const walls=side.map(s=>box(frame,m.alloy,0,.235,.242*s,L,.45,.016))
  const top=plateOn(frame,plan,m.paint,0,.466,0)
  const tabs=group(frame)
  if(!fabricating)for(const x of [-1,1])for(let i=0;i<3;i++){
    box(tabs,m.iron,x*(L/2-.21-i*.29),.517,0,.09,.084,.515)
    for(let s of side)shaft(tabs,m.lathe,x*(L/2-.21-i*.29),.57,s*.163,.032,.042,'y',true)
  }
  batch(tabs)
  return {frame,bottom,rails,walls,top,tabs}
}
function welding(root,m,source,p,plan){
  const low=asset(source,'Fixture'),L=p.length/1000
  root.add(low)
  const worker=welder(root,m)
  const detail=stationDetails(root,m,source,asset,L)
  const {bracket,arm}=detail
  const plate=rolledSteel(m,true)
  const body=profile(root,{...m,alloy:plate,paint:plate},p,plan,true)
  mastDetails(body,m,plate,L,plan)
  const lugs=mastLugs(body.tabs,m,plate,L)
  const {frame,rails,walls,top,tabs}=body
  frame.position.y=.965
  const fx=weldPool(root,m),seam=fillet(root,m,L-.26),back=fillet(root,m,L-.26,true)
  const tip=group(root)
  tip.name='Tool tip'
  const press=group(root),ram=group(press)
  for(let s of side)box(press,m.base,s*3.24,1.56,0,.32,3.12,1.56,.046)
  box(press,m.graphite,0,3.21,0,6.87,.53,1.44,.05)
  for(let s of side)shaft(ram,m.lathe,s*1.94,1.14,0,.151,1.856)
  box(ram,m.caution,0,.23,0,5.37,.46,1.05)
  box(ram,m.iron,0,.05,0,5.15,.1,.88)
  consoleStand(root,m,3.69,1.449,.49,'HJ  /  M')
  return {manualAim:worker.aim,look:[0,1.44,-.31],eye:[-1,.61,.79],span:5.14,tip,update(u,t,k,distance=0){
    const op=Math.min(9,k),f=Math.min(1,u*10-op)
    const start=op===1||op===3?.32:op===0?.12:.1
    const run=ease(f,start,.88),reverse=op===2||op===5||op===9
    const pass=seamMotion(p,u),external=op===4
    const r=external?pass.run:reverse?1-run:run
    const x=(L-.26)*(r-.5), upper=op>=3
    const auto=[0,2,4].includes(op),manual=!auto&&op!==8
    const z=op===2?-.191:upper?-.24:-.184,y=upper?1.444:1.035
    const pos=external?vec(pass.x,pass.y,pass.z):vec(x,y,z)
    const precision=external||op===5||op===7||op===9
    detail.high.visible=distance<32
    if(detail.bed)detail.bed.visible=precision
    low.visible=!(detail.bed&&precision&&detail.high.visible)
    low.scale.z=manual?.76:1
    detail.support.visible=low.visible&&auto
    if(detail.wagon){
      detail.wagon.visible=external
      detail.wagon.position.set(3.5-6.2*pass.f,0,2.67)
    }
    detail.shade.visible=external
    if(external)detail.draw(pass)
    bracket.visible=auto;worker.actor.visible=manual;press.visible=op===8
    if(auto){
      // Subtract the carriage travel before solving the arm's local joints.
      bracket.position.set(pos.x*.70,.59,0)
      const lift=external?pass.lift:.42*(1-ease(f,0,.1)+ease(f,.88,1))
      arm(pos.clone().add(vec(0,lift,0)).sub(bracket.position))
    }
    const lug=lugs(op,f)
    const lit=op===7?lug.on:op!==8&&op!==6&&f>start&&f<.88
    if(manual){
      const align=op===6
      const lift=1-ease(f,start-.085,start)+ease(f,.88,1)
      if(align)pos.set(-L/2+.59,1.539+.25*(1-ease(f,0,.6)),.16)
      else if(op===7)pos.set(lug.x,1.446,.2)
      else pos.set(x,upper?1.437:1.034,.251)
      worker.pose(pos,align?'guide':op===9?'grind':'weld',t,align?0:op===7?lug.lift:lift,1.085)
    }
    ram.position.y=2.32-.795*(ease(f,.12,.51)-ease(f,.6,.92))
    rails.forEach(a=>a.position.y=.042+(op===0?.21*(1-ease(f,0,.115)):0))
    walls.forEach((a,i)=>{a.visible=op>=1;a.position.y=.235+(op===1?.39*(1-ease(f,0,.3)):0)})
    top.visible=upper;top.position.y=.466+(op===3?.67*(1-ease(f,0,.3)):0)
    tabs.visible=op>=6;tabs.position.y=op===6?.25*(1-ease(f,0,.6)):0
    tip.position.copy(pos)
    fx(pos,t,external?pass.on:lit,op===9)
    const ordinary=op<4||op===5
    seam(op>=6?1.437:pos.y,op>=6?.251:pos.z,ordinary&&!reverse?run:op>5?1:0,lit&&!reverse&&ordinary,op===9?run:0)
    back(pos.y,pos.z,ordinary&&reverse?run:0,lit&&reverse&&ordinary)
  }}
}
export function cell(i,root,m,source,p,plan,part,traveler,lineRig){
  if(traveler)p={...p,...traveler.snapshot.settings}
  if(i===0)return cuttingCell(root,m,p,plan)
  if(i===2&&part===6)return frameCell(root,m)
  if(i===2)return welding(root,m,source,p,plan)
  if(i===5)return assemblyCell(root,m,lineRig||rigModel(source,false),p,plan)
  if(i===4){
    const palette=assemblyPalette(source.getObjectByName('RotaryRig'))
    return paintCell(root,m,p,plan,profile,traveler,palette.bodyPaint.color)
  }
  return machineCell(root,m,p,plan,i===3,profile,traveler)
}
