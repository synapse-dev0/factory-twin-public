import {ncAt} from './rig/ncPlan.js'
import * as T from 'three'
import {group,vec,box,shaft,mesh,strut,tube,ease,ramp,batch,side,decal} from './workshop'
import * as baseProfiles from './parts'
import {defaults,stock} from './nesting'
import {consoleStand,cuttingBed,torchHardware} from './fixtures'
import {riskBand} from './process'
import {arc} from './arm'
import {jetHardware,thermalJet} from './rig/processHardware'

const PI=Math.PI
const H=1.146
function shape(p){
  const path=new T.Shape(p.map(([x,y])=>new T.Vector2(x,-y)))
  path.closePath();return path
}
function plateGeo(form,depth){
  const geo=new T.ExtrudeGeometry(form,{depth,bevelEnabled:false,curveSegments:32})
  geo.rotateX(-PI/2)
  const uv=geo.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.5,uv.getY(i)*.5)
  return geo
}
function plate(g,m,form,depth,x,y,z){
  return mesh(g,plateGeo(form,depth),m,x,y,z)
}
function colorPath(parent,pts,r,material){
  const route=new T.CurvePath()
  for(let i=1;i<pts.length;i++){
    // A straight segment needs just its two endpoints for exact arc length.
    const line=new T.LineCurve3(pts[i-1],pts[i])
    line.arcLengthDivisions=1
    route.add(line)
  }
  const line=mesh(parent,new T.TubeGeometry(route,260,r,6,false),material)
  return {route,line,set:f=>line.geometry.setDrawRange(0,Math.floor(f*260)*36)}
}
const at=(x,z,r=0)=>Array.from({length:65},(_,i)=>vec(x+r*Math.cos(i*PI/32),.006,z+r*Math.sin(i*PI/32)))
export function cutting(...args){
  const build=cuttingSteps(...args)
  let step
  do{step=build.next()}while(!step.done)
  return step.value
}
export function* cuttingSteps(root,m,nest,rigPlan=null){
  const {outlines,bores}=rigPlan||baseProfiles
  const custom=rigPlan?.custom
  const L=custom?rigPlan.length/1000:stock.length/1000,W=custom?rigPlan.width/1000:stock.width/1000
  const th=custom?rigPlan.thickness/1000:stock.thickness/1000
  let plan=rigPlan||defaults.compact,baseline=defaults.straight
  const bed=group(root),markers=[],rests=[]
  box(bed,m.graphite,0,.43,0,8.95,.8,4.63,.073)
  cuttingBed(bed,m)
  yield
  const consoleBase=consoleStand(root,m,-4.92,2.24,.67,rigPlan?'CT-01':nest?'NS-01':'CT-02')
  for(let s of side){
    box(bed,m.paint,0,.71,s*2.28,9.12,.76,.28,.035)
    box(bed,m.carbon,0,1.139,s*2.28,9.22,.135,.32)
    box(bed,m.lathe,0,1.242,s*2.28,9.22,.068,.13)
    box(bed,m.hot,0,.95,s*2.428,9,.054,.014)
    for(let j=-4;j<=4;j++){
      box(bed,m.graphite,j,.642,s*2.43,.916,.389,.026)
      for(let l=0;l<5;l++)box(bed,m.iron,j,.501+l*.065,s*2.446,.8,.029,.019)
      shaft(bed,m.lathe,j,.878,s*2.431,.026,.04,'z',true)
    }
    for(let j=-4.48;j<4.5;j+=.12)box(bed,m.iron,j,1.22,s*2.404,.067,.042,.06)
  }
  decal(bed,rigPlan?'CNC    /    01':nest?'Q690    /    01':'CNC    /    02',-2,.66,2.461,1.5,.34,'#e4e7e9','front','#363a40')
  batch(bed)
  yield
  const raw=shape([[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]])
  let selected=custom?rigPlan.slot:rigPlan?0:4
  const parts=[],picks=[]
  for(let j=0;j<plan.parts.length;j++){
    const {x,z}=plan.parts[j]
    const kind=custom?j:j%3,profile=outlines[kind],eyes=bores[kind]
    const contours=[...eyes.map(e=>at(...e)),[...profile,profile[0]].map(([x,z])=>vec(x,.006,z))]
    const cell=group(root,x,H,z),outline=shape(profile)
    for(const [u,v,r] of eyes){
      const hole=new T.Path()
      hole.absarc(u,-v,r,0,2*PI,true)
      outline.holes.push(hole)
    }
    if(j===selected&&!nest){
      const part=plate(root,m.alloy,outline,th,x,H-th,z)
      for(let k=0;k<2;k++){
        const [u,v,r]=eyes[k]
        rests.push(shaft(root,m.alloy,x+u,H-th/2,z+v,r,th))
      }
      parts.push(part);part.userData.part=kind;picks.push(part)
    }
    const ink=contours.map(c=>colorPath(cell,c,nest?.006:.004,nest?m.trace:m.carbon))
    if(nest){
      const film=plate(cell,m.selection,outline,.009,0,.009,0)
      film.renderOrder=2;film.userData.part=j%3;film.userData.slot=j;picks.push(film)
      for(const a of ink)a.line.position.y=.025
    }
    markers.push({cell,ink,outline})
    yield
  }
  const material=m.alloy.clone()
  material.color.set(rigPlan&&!nest?0x778591:0x98a3ae);material.roughness=.73
  if(rigPlan&&!nest)material.bumpScale=.00023
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 panelUV;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npanelUV=vec2(uv.x,-uv.y)*2.;')
    shader.fragmentShader='varying vec2 panelUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=panelUV;
      float grain=texture2D(roughnessMap,p*vec2(.053,.97)).r;
      float oxide=texture2D(roughnessMap,p*.21).r;
      float mark=length(vec2(p.x*.65,p.y)-vec2(-.8,-1.2));
      float scuff=(1.-smoothstep(.0,.006,abs(mark-.66)))*smoothstep(.1,.7,grain);
      float rolled=1.+.032*sin(131.*p.y+grain*3.)*(1.-smoothstep(.009,.025,fwidth(p.y)));
      diffuseColor.rgb*=mix(vec3(.51,.56,.62),vec3(1.15,1.11,1.04),oxide)*rolled*(.7+.5*grain)+scuff*.25;
    `)
  }
  const sheet=plate(root,material,raw,th,0,H-th,0)
  if(nest){
    const laser=group(root)
    const ids=plan.parts.map(p=>decal(root,p.id,0,H+.039,0,.245,.129,'#f4f8fb','floor','#182737'))
    const gauge=group(root)
    box(gauge,m.green,0,H+.015,0,1,.002,.009)
    for(const s of side)box(gauge,m.green,.5*s,H+.015,0,.006,.002,.141)
    const strip=box(root,new T.MeshBasicMaterial({color:0x56d7ba,transparent:true,opacity:.31,depthWrite:false}),0,H+.004,0,1,.002,W)
    const split=box(root,m.green,0,H+.009,0,.009,.005,W)
    function setPlan(next,straight){plan=next;baseline=straight}
    box(laser,m.led,0,H+.046,0,.018,.025,W)
    const badge=decal(root,'Q690    /    16 mm',-2.71,H+.015,1.66,1.42,.14,'#f3f3eb','floor')
    return {picks,setPlan,look:[0,.98,0],eye:[2.22,8.85,5.3],span:10.1,update(u){
      const q=ease(u,.02,.185)
      sheet.position.x=(q-1)*3
      laser.position.x=-L/2+L*ramp(u,.14,.32);laser.visible=u>.14&&u<.32;badge.visible=u>.187&&u<.32
      const end=plan.strip/1000
      strip.visible=split.visible=end>0&&u>=.78
      gauge.visible=strip.visible&&u>.89
      gauge.scale.x=end*.93
      gauge.position.set(L/2-end/2,0,W/2-.29)
      strip.scale.x=end*ease(u,.78,.88)
      strip.position.x=L/2-strip.scale.x/2
      split.position.x=L/2-end
      // Only the projected contours move; the stock stays on its supports.
      markers.forEach(({cell,ink},i)=>{
        const p=plan.parts[i],start=baseline.valid?baseline.parts[i]:p
        const turn=baseline.valid?ease(u,.44,.585):1,slide=ease(u,.585,.765)
        const v=ease(u,.285+i*.016,.35+i*.016)
        cell.visible=v>0
        cell.scale.setScalar(v)
        cell.position.set(T.MathUtils.lerp(start.x,p.x,slide),H,T.MathUtils.lerp(start.z,p.z,slide))
        cell.rotation.y=p.angle*PI/180*turn
        const label=ids[i]
        label.renderOrder=4
        label.visible=u>=.766
        label.position.set(p.x,H+.039,p.z+(p.type===2?0:p.angle?.282:-.282))
        const f=ramp(u,.78+i*.029,.822+i*.029)
        ink.forEach(c=>c.line.material=f>0?m.blue:m.trace)
      })
    }}
  }
  // Keep the mill texture in sheet coordinates until the blank is lifted.
  // Separate cylinder UVs let the punched discs carry the very same grain.
  for(const o of [...parts,...rests])o.material=material
  for(const o of rests)o.geometry=o.geometry.clone()
  const arch=group(root),head=group(arch),nozzle=group(head),fx=rigPlan?thermalJet(root,m):arc(root,m,false)
  for(let s of side){
    box(arch,m.graphite,-.38,1.39,2.28*s,1.29,.31,.55,.05)
    box(arch,m.shell,-.38,1.891,2.28*s,.922,.87,.51,.06)
    for(let j=0;j<3;j++)box(arch,m.iron,-.35,1.851+.08*j,2.55*s,.53,.026,.049)
  }
  box(arch,m.paint,-.425,2.29,0,.51,.62,5.21,.047)
  box(arch,m.graphite,-.158,2.245,0,.042,.37,4.68)
  for(let y of [2.154,2.36])shaft(arch,m.lathe,-.119,y,0,.031,4.56,'z')
  for(let j=-2;j<2;j+=.093)box(arch,m.carbon,-.435,2.654,j,.245,.116,.081)
  box(arch,m.hot,-.408,2.533,0,.542,.084,5.15)
  box(head,m.graphite,.02,2.291,0,.34,.88,.517,.041)
  box(head,m.alloy,.198,2.32,0,.063,.81,.41)
  for(let s of side)shaft(head,m.lathe,.214,2.09,.154*s,.024,.8)
  nozzle.position.y=H-1.22
  box(nozzle,m.hot,.013,1.978,0,.442,.38,.394,.034)
  for(let [r,height,y,c] of [[.13,.26,1.69,m.iron],[.097,.17,1.497,m.lathe],[.059,.13,1.35,m.copper],[.033,.044,1.268,m.carbon]])
    shaft(nozzle,c,0,y,0,r,height)
  tube(head,m.cable,[[.08,2.61,0],[0,3.03,0],[-.4,3.11,0],[-.53,2.62,0]],.044)
  yield
  torchHardware(arch,head,nozzle,m)
  if(rigPlan)jetHardware(root,m,arch,nozzle)
  yield
  if(rigPlan?.batchRun)return productionSheet(root,m,rigPlan,sheet,material,arch,head,nozzle,fx,consoleBase)
  const liftFrame=group(root),lift=group(liftFrame)
  box(lift,m.caution,-.18,.31,-.335,1.45,.107,.29,.02)
  for(let s of side){
    shaft(lift,m.lathe,s*.455-.148,.224,-.335,.046,.224)
    shaft(lift,m.carbon,s*.455-.148,.059,-.335,.105,.111)
    shaft(lift,m.iron,s*.455-.148,1.85,-.335,.037,3.07)
  }
  for(let s of side){
    const x=s*.455-.148
    for(let k=0;k<4;k++)shaft(lift,m.rubber,x,.042+.018*k,-.335,.118-k*.009,.013)
    shaft(lift,m.graphite,x,.384,-.335,.082,.051,'y',true)
    tube(lift,m.cable,[[x,.141,-.335],[x,.25,-.095],[x,.62,-.122],[x,.84,-.29]],.016)
  }
  if(rigPlan)lift.children.forEach(o=>o.position.z+=.335)
  batch(lift)
  const seq=[[.126,.27],[.308,.407],[.463,.813]]
  let tracks=markers[selected].ink
  const pivot=vec(0,H,0),up=vec(0,1,0)
  function setPlan(next,slot=custom?rigPlan.slot:rigPlan?0:4){
    tracks.forEach(track=>{track.set(1);track.line.material=m.carbon})
    selected=slot
    tracks=markers[selected].ink
    plan=next
    const {x,z,angle,type}=plan.parts[selected],sign=angle?-1:1
    const blank=parts[0]
    if(blank.userData.part!==type){
      blank.geometry.dispose()
      blank.geometry=plateGeo(markers[selected].outline,th)
      blank.userData.part=type
    }
    blank.position.set(x,H-th,z)
    if(custom){
      const positions=outlines[type]
      const span=axis=>Math.max(...positions.map(p=>p[axis]))-Math.min(...positions.map(p=>p[axis]))
      lift.scale.set(Math.min(1,span(0)*.53),1,Math.min(1,span(1)*1.6))
      lift.position.set(.148*lift.scale.x,0,0)
    }else lift.position.set(type===2?.148:0,0,type===2?-.108:0)
    pivot.set(x,H,z)
    liftFrame.rotation.y=parts[0].rotation.y=angle*PI/180
    for(let i=0;i<markers.length;i++){
      const p=plan.parts[i],cell=markers[i].cell
      cell.position.set(p.x,H,p.z)
      cell.rotation.y=p.angle*PI/180
    }
    rests.forEach((o,k)=>{
      const [a,b,r]=bores[type][k]
      o.scale.set(r,th,r)
      o.position.set(x+sign*a,H-th/2,z+sign*b)
    })
    for(const o of [parts[0],...rests]){
      const {position,uv}=o.geometry.attributes
      const cut=o===parts[0],dx=cut?x:o.position.x,dz=cut?z:o.position.z
      const s=cut?sign:o.scale.x
      for(let j=0;j<uv.count;j++)uv.setXY(j,(dx+position.getX(j)*s)*.5,-(dz+position.getZ(j)*s)*.5)
      uv.needsUpdate=true
    }
    raw.holes=[shape(outlines[type].map(([a,b])=>[x+sign*a,z+sign*b]))]
    sheet.geometry.dispose()
    sheet.geometry=plateGeo(raw,th)
  }
  setPlan(plan)
  const locate=(i,f)=>tracks[i].route.getPoint(f).applyAxisAngle(up,liftFrame.rotation.y).add(pivot)
  const ember=mesh(root,new T.SphereGeometry(rigPlan?.012:.043,12,12),m.glow)
  const tool=vec(0,H,0)
  const quality=new T.MeshBasicMaterial({color:0x54f8c2})
  const orderMarks=['1','2','↻'].map(n=>decal(root,n,0,H+.044,0,.218,.218,'#fff3d5','floor','#162431'))
  const edgeTint=quality.clone()
  edgeTint.transparent=true;edgeTint.opacity=.34;edgeTint.depthWrite=false
  const guideLines=Array.from({length:3},()=>mesh(root,new T.BufferGeometry(),edgeTint))
  let previousTracks
  const rapid=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:4},()=>vec(0,0,0))),
    new T.LineDashedMaterial({color:0x2277a9,dashSize:.092,gapSize:.056,transparent:true,opacity:.88}))
  rapid.frustumCulled=false
  root.add(rapid)
  return {emitter:fx.emitter,picks,tool,pivot,setPlan,seq,th,consoleBase,arch,head,nozzle,lift,liftFrame,sheet,get tracks(){return tracks},rests,look:[0,1.35,.5],eye:[4.1,5.9,6.1],span:10.55,update(u,time,settings,study=false){
    const order=settings?.order||[0,1,2]
    const band=riskBand(settings?.ratio||1)
    quality.color.set(band<0?0x4aa8ff:band>0?0xff5133:0x54f8c2)
    rapid.visible=study&&u<.813
    edgeTint.color.copy(quality.color)
    const replace=previousTracks!==tracks
    guideLines.forEach((line,k)=>{
      line.visible=study&&u<=.813
      if(!line.visible)return
      if(replace){
        line.geometry.dispose()
        line.geometry=new T.TubeGeometry(tracks[k].route,190,.023,5,false)
      }
      line.rotation.y=liftFrame.rotation.y;line.position.copy(pivot)
    })
    if(study&&u<=.813)previousTracks=tracks
    orderMarks.forEach((mark,i)=>{
      mark.visible=study&&u<.813
      if(!study)return
      const pos=locate(order[i],0)
      const a=rapid.geometry.attributes.position
      a.setXYZ(0,-3.52,H+.026,-1.63)
      a.setXYZ(i+1,pos.x,H+.026,pos.z)
      const center=i===2?pivot:rests[i].position
      mark.position.set(center.x,H+.035,center.z)
      mark.renderOrder=5
      if(i===2){a.needsUpdate=true;rapid.computeLineDistances()}
    })
    let pos=vec(-3.52,H,-1.63),active=false
    for(let j=0;j<3;j++){
      const [a,b]=seq[j],f=ramp(u,a,b)
      if(u<a){pos.lerp(locate(order[j],0),ease(u,j===0?0:seq[j-1][1],a));break}
      pos=locate(order[j],f)
      if(u<b){active=true;break}
    }
    // A seek can cross any number of contours in either direction.
    seq.forEach(([a,b],j)=>{
      const k=order[j],track=tracks[k]
      track.set(ramp(u,a,b))
      track.line.material=study?quality:m.carbon
      if(j<2)rests[k].position.y=H-th/2-ease(u,b,b+.035)*.75
    })
    const retract=ease(u,.813,.894)
    pos.lerp(vec(pivot.x<-1.77?3.54:-3.54,H,-1.29),retract)
    tool.copy(pos)
    arch.position.x=pos.x;head.position.z=pos.z;nozzle.position.y=H-1.22+.21*(1-ease(u,.01,.126)+retract)
    fx(pos,time,active);ember.scale.setScalar(Math.sqrt(settings?.ratio||1));ember.position.copy(pos);ember.visible=active
    const rise=ease(u,.925,.994),slide=ease(u,.953,1)
    liftFrame.visible=u>.865
    const unload=pivot.x+slide*(pivot.x>1?-1.65:1.65)
    liftFrame.position.set(unload,H+1.02*rise+(1-ease(u,.865,.925))*3.4,pivot.z)
    parts[0].position.set(unload,H-th+1.02*rise,pivot.z)
  }}
}

// Use the released sheet directly. Unlike the single-part demonstration,
// every disc and every contour belongs to the same NC timeline.
function productionSheet(root,m,plan,bed,material,arch,head,nozzle,fx,consoleBase){
  const {layout,board}=plan
  const {w,h,thick}=layout
  const L=w/1000,W=h/1000,t=thick/1000
  const local=([x,y])=>[x/1000-L/2,W/2-y/1000]
  const raw=shape([[-L/2,-W/2],[L/2,-W/2],[L/2,W/2],[-L/2,W/2]])
  const done=new T.MeshStandardMaterial({color:0x617d83,metalness:.5,roughness:.54})
  const selected=new T.MeshStandardMaterial({color:0x5697ac,metalness:.46,roughness:.6})
  const tint=new Map()
  const pieces=board.items.map(a=>{
    if(plan.mx&&!tint.has(a.model)){
      const steel=done.clone()
      steel.color.set(a.line.color)
      tint.set(a.model,steel)
    }
    const outline=shape(a.poly.map(local))
    raw.holes.push(shape(a.poly.map(local)))
    const discs=a.holes.map(hole=>{
      const [x,z]=local(hole),radius=hole[2]/1000
      outline.holes.push(new T.Path().absarc(x,-z,radius,0,PI*2,true))
      const plug=shaft(root,material,x,H-t/2,z,radius,t)
      plug.name='Workpiece disc '+a.i
      return plug
    })
    const mesh=plate(root,material,outline,t,0,H-t,0)
    mesh.name=a.line.order+' / '+a.id
    return {a,mesh,discs}
  })
  bed.geometry.dispose()
  bed.geometry=plateGeo(raw,t)
  const marks=board.blocks.map(b=>{
    const vertices=b.points.map(p=>{const [x,z]=local(p);return vec(x,H+.003,z)})
    const preview=new T.Line(new T.BufferGeometry().setFromPoints(vertices),new T.LineBasicMaterial({color:0x99dbea}))
    root.add(preview)
    const wire=colorPath(root,vertices,Math.max(.0022,layout.cfg.kerf/2000),m.carbon)
    const part=pieces.find(p=>p.a===b.item)
    if(!b.hole)part.last=b.index
    return {preview,wire,b,part}
  })
  const tool=vec(0,H,0)
  arch.name='CT-01 gantry';head.name='CT-01 carriage'
  return {emitter:fx.emitter,consoleBase,arch,head,nozzle,tool,picks:[],look:[0,1.25,0],eye:[.38,1.29,1],span:5.8,update(u,time){
    const {block,phase,x,y,fraction,done:completed}=ncAt(board,u)
    const [px,pz]=local([x,y])
    const retract=phase==='end'
    arch.position.x=retract?-L/2-.6:px
    head.position.z=pz
    nozzle.position.y=H-1.22+(phase==='travel'||retract?.13:0)
    tool.set(px,H+.002,pz)
    fx(tool,time,phase==='pierce'||phase==='cut')
    for(const p of pieces){
      p.mesh.material=p.last<completed?(tint.get(p.a.model)||done):p.a===block.item?selected:material
      p.mesh.position.y=H-t+(p.last<completed?.001:0)
    }
    for(const {preview,wire,b,part} of marks){
      const cut=b.index<completed
      preview.visible=!cut
      wire.set(cut?1:b===block?fraction:0)
      if(b.hole){
        part.discs[b.bore].visible=!cut
        part.discs[b.bore].material=part.mesh.material
      }
    }
  }}
}
