import * as T from 'three'
import {vec,group,box,shaft,bolts,mesh,strut,tube,side,ease,ramp,batch,conveyor,rail,decal,P,aim} from './workshop'
import {evaluate,recipes,vehicleAt,weldAt,lanes,fractionAt} from './process'
import {consoleStand} from './fixtures'
import {makeBlank} from './parts'
import {robot,arc} from './arm'
const PI=Math.PI
const guide=color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.9,depthWrite:false})
const cyan=0x72c5ef,amber=0xffad34,red=0xff5341,mint=0x4bffba
const sample=i=>evaluate(i,recipes[i])

export function transport(root,m){
  consoleStand(root,m,-6.47,-1,.52,'AG-03')
  const track=group(root),vehicle=group(root),cargo=group(root)
  for(const s of side){
    const station=group(track,s*4.75,0,-2.56);station.rotation.y=PI/2
    conveyor(station,m,0,0,4.15,2.37,.87)
    for(let a of side){
      const x=s*4.75+a*1.47
      box(track,m.caution,x,.61,-.81,.15,1.22,.19)
      box(track,m.carbon,x,.6,-.81,.159,.21,.196)
      shaft(track,m.lathe,x,1.4,-.81,.046,.45)
      shaft(track,m.green,x,1.69,-.81,.073,.24)
    }
    decal(track,s===-1?'01   /   PICK':'02   /   DROP',s*4.75,.036,-4.98,2.47,.43,'#eaedf0','floor')
    box(track,m.caution,0,.015,1.21+s*1.46,15,.013,.063)
    for(let u=-7;u<8;u+=.52)box(track,m.paint,u,.013,1.21+1.59*s,.28,.008,.043)
  }
  // Both candidate centerlines are in the same coordinates as the driven wheels.
  const lines=lanes.map(path=>{
    const g=group(root),mat=guide(cyan)
    for(let n=1;n<path.length;n++){
      const [a,b]=path[n-1],[x,z]=path[n],len=Math.hypot(x-a,z-b)
      const angle=Math.atan2(b-z,x-a)
      for(let d=.14;d<len;d+=.41){
        const px=a+(x-a)*d/len,pz=b+(z-b)*d/len
        box(g,mat,px,.061,pz,.326,.012,.09).rotation.y=angle
      }
      for(let d=1.01;d<len;d+=2.5){
        const px=a+(x-a)*d/len,pz=b+(z-b)*d/len
        for(let sign of side){
          const arrow=box(g,mat,px-.09*Math.cos(angle)+sign*.104*Math.sin(angle),.069,pz+.09*Math.sin(angle)+sign*.104*Math.cos(angle),.31,.012,.066)
          arrow.rotation.y=angle+.74*sign
        }
      }
    }
    return {g,mat}
  })
  const conflict=guide(red)
  for(let x=-.83;x<1;x+=.23)box(root,conflict,x,.052,1.21,.102,.009,2.43).rotation.y=.14
  for(let x of [-1,1])box(root,conflict,x,.052,1.21,.055,.009,2.51)
  for(let s of side){
    box(track,m.caution,0,.037,4.61+s*1.44,13.2,.014,.044)
    shaft(track,m.graphite,s*.9,.66,-.46,.051,1.32)
    shaft(root,conflict,s*.9,1.38,-.46,.092,.212)
  }
  const stop=box(root,conflict,-1.142,.053,1.21,.095,.01,2.57)
  const loadGuide=box(vehicle,guide(mint),0,.433,0,3.29,.059,2.355)
  // Show the alternative at the same simulated second as the loaded carrier.
  const alternate=group(root),outline=guide(cyan)
  outline.opacity=.73
  for(const s of side){
    box(alternate,outline,0,0,s*1.12,3.16,.022,.055)
    box(alternate,outline,s*1.58,0,0,.055,.022,2.27)
  }
  const ghost=box(alternate,guide(cyan),0,0,0,3.16,.011,2.27)
  ghost.material.opacity=.135
  const defaultPlan=sample(2)
  for(let x of [-4.75,0,4.75])box(track,m.graphite,x,.02,1.21,.32,.016,.3)
  rail(track,m,-2.98,-1.82,6)
  batch(track)
  box(vehicle,m.carbon,0,.249,0,3.08,.34,2.19,.114)
  box(vehicle,m.caution,0,.489,0,3.15,.42,2.26,.112)
  box(vehicle,m.iron,0,.706,0,3.02,.082,2.1,.036)
  const wheels=[]
  for(let s of side){
    for(let i of [-1.12,0,1.12]){
      const wheel=group(vehicle,i,.204,s*1.056);wheels.push(wheel)
      shaft(wheel,m.rubber,0,0,0,.204,.19,'z');shaft(wheel,m.lathe,0,0,.112*s,.115,.036,'z')
      bolts(wheel,m.iron,0,0,s*.132,.079,6,.017,'z')
    }
    box(vehicle,m.carbon,s*1.51,.49,0,.149,.231,1.88,.039)
    for(let d of side)box(vehicle,m.led,s*1.596,.48,d*.76,.024,.09,.246)
    box(vehicle,m.rubber,.69,.471,s*1.137,.65,.253,.017)
    box(vehicle,m.graphite,.69,.471,s*1.151,.619,.221,.019)
    for(let j=0;j<4;j++)shaft(vehicle,m.lathe,.69+(j%2?1:-1)*.27,.471+(j>1?1:-1)*.067,s*1.166,.014,.012,'z',true)
    box(vehicle,m.caution,.708,.481,s*1.17,.16,.152,.027)
    shaft(vehicle,m.hot,.708,.481,s*1.205,.055,.065,'z')
    for(let r of side)for(let j=0;j<3;j++)box(vehicle,m.carbon,r*(1.171+.085*j),.496,s*1.132,.045,.21,.013).rotation.z=-.44
    for(let k=0;k<6;k++)box(vehicle,m.iron,k*.104-.28,.536,s*1.139,.044,.18,.019)
    for(let z=-.91;z<1;z+=.195)shaft(vehicle,m.lathe,s*.779,.8,z,.069,1.28,'x')
    box(vehicle,m.graphite,s*1.49,.809,0,.09,.115,2.01)
  }
  shaft(vehicle,m.carbon,1.284,.88,1.037,.125,.276)
  shaft(vehicle,m.green,1.284,.951,1.037,.13,.058)
  decal(vehicle,'AGV   03',-.87,.525,1.139,.7,.23,'#20252d')
  for(const s of side)box(cargo,m.iron,s*.88,.08,0,.16,.16,1.85)
  box(cargo,m.shell,0,.198,0,2.58,.092,1.91)
  // The same pierced turntable blank is cut, transported and installed.
  const picks=[]
  for(let j=0;j<6;j++){
    const blank=makeBlank(cargo,1,m.alloy,0,.253+.081*j,0)
    blank.userData.part=1;picks.push(blank)
  }
  for(const x of [-.38,.036]){
    box(cargo,m.amber,x,.739,0,.057,.016,1.509)
    for(const d of side)box(cargo,m.amber,x,.489,.75*d,.057,.51,.02)
  }
  decal(cargo,'B    /    06',.67,.205,.961,.46,.077,'#ffffff','front','#25272b')
  batch(cargo);batch(vehicle)
  return {picks,carrier:vehicle,cargo,eye:[1.64,10.55,11.2],look:[0,.56,1.09],span:16.6,update(u,time,plan=defaultPlan,study=false){
    const v=vehicleAt(plan,ramp(u,.272,.698))
    const approach=-1.46*(1-ease(u,0,.094))-1.6*ease(u,.933,1)
    vehicle.position.set(v.x+approach,0,v.z)
    wheels.forEach(o=>o.rotation.set(0,v.heading,-(v.distance+approach)/.204,'YXZ'))
    cargo.position.set(v.x,.87,v.z-3.28*(1-ease(u,.105,.25)+ease(u,.74,.924)))
    lines.forEach(({g,mat},i)=>{
      g.visible=i===plan.k||study
      mat.color.set(i===plan.k?amber:cyan)
      mat.opacity=i===plan.k?1:.53
    })
    const elapsed=plan.total*fractionAt(plan,u)-9
    const other=plan.variants[1-plan.k],comparison=vehicleAt(other,elapsed/other.travel)
    alternate.visible=study&&elapsed>=0&&elapsed<=other.travel+6&&Math.hypot(v.x-comparison.x,v.z-comparison.z)>.55
    alternate.position.set(comparison.x,.086,comparison.z)
    const direct=plan.variants[0],waiting=direct.legs.find(l=>l.action==='wait')
    const busy=waiting&&elapsed<waiting.end
    stop.visible=!!busy
    conflict.color.set(busy?red:mint);conflict.opacity=busy?.81:.25
    loadGuide.visible=study&&u>.1&&u<.925
    loadGuide.material.color.set(plan.accel>.8?red:mint)
  }}
}

function bearing(p,m,x,y,z,r,t,h,c){
  const s=new T.Shape();s.absarc(0,0,r,0,PI*2,false)
  const hole=new T.Path();hole.absarc(0,0,r-t,0,PI*2,true);s.holes.push(hole)
  const geo=new T.ExtrudeGeometry(s,{depth:h,curveSegments:48,bevelSize:.009,bevelThickness:.009,bevelSegments:2})
  geo.rotateX(-PI/2)
  return mesh(p,geo,c,x,y,z)
}
export function weld(root,m){
  consoleStand(root,m,-4.52,1.37,.83,'WD-04')
  const deck=group(root),table=group(root),arms=[],jaws=[],sparks=[],beads=[]
  box(deck,m.carbon,0,.085,0,8.52,.17,3.76,.047)
  for(let s of side){
    for(let x=-4.13;x<4.2;x+=.27)box(deck,m.base,x,.185,1.69*s,.22,.04,.26)
    box(deck,m.caution,0,.19,1.856*s,8.38,.02,.054)
  }
  shaft(deck,m.graphite,0,.49,0,1.43,.79)
  shaft(deck,m.alloy,0,.84,0,1.577,.12)
  shaft(table,m.iron,0,.994,0,1.727,.18)
  for(let i=0;i<32;i++){
    const a=i*PI/16
    box(table,m.carbon,1.53*Math.cos(a),1.09,1.53*Math.sin(a),.36,.012,.047).rotation.y=-a
  }
  bearing(table,m,0,1.11,0,1.351,.808,.141,m.alloy)
  bearing(table,m,0,1.26,0,.954,.218,.443,m.iron)
  bolts(table,m.lathe,0,1.276,0,1.206,28,.052)
  bolts(table,m.carbon,0,1.725,0,.851,22,.038)
  for(let i=0;i<4;i++){
    const a=i*PI*.5+.785,g=group(table);g.rotation.y=a
    const jaw=group(g)
    box(jaw,m.graphite,0,1.21,0,.316,.29,.34,.018)
    box(jaw,m.amber,-.135,1.33,0,.336,.095,.18,.02)
    shaft(jaw,m.lathe,-.036,1.387,0,.071,.084,'y',true);jaws.push(jaw)
  }
  for(let s of side){
    for(let j=0;j<2;j++){
      const z=.91+j*.166
      tube(deck,j?m.iron:m.cable,[[s*3.08,.31,-.38],[s*3.53,.362,.34],[s*3.26,.252,z],[s*1.98,.226,z],[s*1.379,.39,.55],[s*1.33,.53,.28]],.032)
      for(let x of [2.14,2.96])box(deck,m.alloy,s*x,.259,z,.061,.03,.152)
    }
    if(s>0)for(let k=0;k<12;k++)shaft(table,m.lathe,1.676*Math.sin(k*.524),1.092,1.676*Math.cos(k*.524),.022,.023,'y',true)
  }
  for(let k=0;k<56;k++){
    const a=k*2*PI/56
    box(deck,m.iron,1.439*Math.cos(a),.61,1.439*Math.sin(a),.078,.19,.076).rotation.y=-a
  }
  batch(deck);batch(table)
  for(let s of side){
    const p=group(root,0,.17,0)
    arms.push(robot(p,m,3.09*s,-.64))
    sparks.push(arc(root,m))
  }
  const defaultPlan=sample(3),step=PI/4
  const heatBands=[],tags=[],hotColor=new T.Color(0xff5234)
  for(let n=0;n<8;n++){
    const point=(a,r,h)=>vec(r*Math.cos(a),h,r*Math.sin(a))
    const curve=Array.from({length:33},(_,i)=>point(.56+(n+i/32)*step,.974,1.286))
    const bead=mesh(table,new T.TubeGeometry(new T.CatmullRomCurve3(curve),64,.032,8,false),m.lathe)
    beads.push(bead)
    const band=mesh(table,new T.RingGeometry(.996,1.171,36,1,-.56-(n+1)*step+.017,step-.034),guide(amber),0,1.291,0)
    band.rotation.x=-PI/2;band.renderOrder=3
    heatBands.push(band)
    const a=.56+(n+.5)*step
    const tag=decal(table,String(n+1),1.31*Math.cos(a),1.43,1.31*Math.sin(a),.205,.215,'#eef7fb','floor','#141e29')
    tag.renderOrder=6;tags.push(tag)
  }
  const scan=group(root)
  box(scan,m.glow,0,1.75,0,.014,.011,2.72)
  return {focus:table,beads,heatBands,eye:[1.4,4.36,6.6],look:[0,1.44,0],span:9.9,update(u,time,plan=defaultPlan,study=false){
    const state=weldAt(plan,ramp(u,.27,.81))
    const {job,t,turning,pos}=state
    const active=u>=.27&&u<.81&&!turning
    // Counter-rotate the positioner by one sector under each stationary torch.
    // Small torch oscillation and table angle cancel in workpiece coordinates.
    const weave=.042*Math.sin(pos*PI*2)
    table.rotation.y=pos*step-weave
    jaws.forEach(j=>j.position.x=1.789-.29*ease(u,.018,.146))
    scan.visible=u>.868&&u<.99;scan.position.x=2.7*ramp(u,.868,.99)-1.35
    const engage=ease(u,.121,.27)-ease(u,.81,.911)
    const retreat=turning?Math.min(1,(t-job.turn)*2,(job.start-t)*2):0
    arms.forEach((solve,i)=>{
      const a=.56+(i?0:PI)+weave
      const contact=vec(.974*Math.cos(a),1.283+.21*retreat,.974*Math.sin(a))
      const tip=vec(i?1.74:-1.74,2.47,-.62).lerp(contact,engage)
      solve(tip.clone().sub(vec(0,.17,0)))
      sparks[i](tip,time+i*.2,active)
    })
    beads.forEach((bead,n)=>{
      const j=plan.jobs.findIndex(v=>v.n===n%4),pass=plan.jobs[j],f=state.completed[j]
      bead.geometry.setDrawRange(0,Math.round(64*f)*48)
      const band=heatBands[n],current=job===pass&&active
      const cooling=Math.exp(-(Math.max(0,t-pass.end)+Math.max(0,u-.81)*25/.19)/90)
      const energy=plan.ratio*cooling
      band.visible=study||current
      band.material.color.set(current?amber:!f?cyan:mint)
      if(f&&!current)band.material.color.lerp(hotColor,Math.min(1,energy))
      bead.material=study?(plan.ratio<.85?m.blue:plan.ratio>1.15?m.hot:m.lathe):m.lathe
      band.material.opacity=current?.98:f?.67+.28*Math.min(1,energy):.24
      tags[n].visible=study
      tags[n].rotation.z=-table.rotation.y
    })
  }}
}
export function coating(root,m,mastLength=0,top=1.355,finishColor=null){
  const sweep=mastLength?mastLength+.24:3.96,surface=mastLength?top:2.295
  const consoleBase=consoleStand(root,m,2.79,2.57,-.45,'PT-05')
  const cell=group(root),part=group(root),robots=[],gates=[],windows=[]
  const pane=mastLength?P(0x493734,.48,.25,{emissive:0xf88b38,emissiveIntensity:.12}):m.glow
  // The longest stock must clear both the door and the last support roller.
  const feed=mastLength?Math.max(6.02,3.9+mastLength/2):6.02
  conveyor(cell,m,mastLength?.7:0,0,mastLength?14.9:13.5,2.68,.81)
  const color=P(0x939ca5,.68,.33),bracket=P(0xdd9521,.51,.29)
  // A moving wet edge reveals paint only behind the spray pass.
  const cursor={value:-2.25},back={value:2.25},dose={value:1},inspect={value:0}
  const defaultPlan=sample(4),wet={value:0}
  color.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{edge:cursor,backEdge:back,dose,inspect,wet,coatTint:{value:finishColor??new T.Color(.98,.438,.028)}})
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=position;')
    shader.fragmentShader='varying vec3 localPos; uniform float edge,backEdge,dose,inspect,wet; uniform vec3 coatTint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float coat=1.-smoothstep(edge-.08,edge+.12,localPos.x);
      coat+=smoothstep(backEdge-.12,backEdge+.08,localPos.x);
      float amount=coat*dose;
      vec3 actual=mix(diffuseColor.rgb,coatTint,clamp(amount,0.,1.));
      vec3 meter=amount<.85?vec3(.045,.37,.76):amount>1.15?vec3(1.,.085,.024):vec3(.054,.69,.425);
      diffuseColor.rgb=mix(actual,meter,inspect*step(.03,amount)*.88);`)
    if(mastLength)shader.fragmentShader=shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float trail=min(abs(edge-localPos.x),abs(backEdge-localPos.x));
        float flash=wet*(1.-smoothstep(.02,.63,trail));
        float peel=sin(localPos.x*682.)*cos((localPos.y+localPos.z)*563.);
        peel*=1.-smoothstep(.001,.006,fwidth(localPos.x));
        roughnessFactor=mix(.49,.325-.117*flash+.017*peel,clamp(amount,0.,1.));`)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(.73,.105,clamp(amount,0.,1.));')
  }
  box(part,m.carbon,0,.934,0,3.91,.248,1.89,.036)
  box(part,color,0,1.677,0,3.76,1.238,1.21,.062)
  for(let s of side){
    for(let a of [-1.21,0,1.21]){
      shaft(part,m.iron,a,1.647,.615*s,.29,.053,'z')
      shaft(part,m.carbon,a,1.647,.65*s,.235,.023,'z')
      bolts(part,m.lathe,a,1.647,.68*s,.27,8,.022,'z')
    }
    if(mastLength){
      box(cell,m.graphite,7.54,2.01,s*1.868,1.24,4.02,.22)
      box(cell,m.shell,7.54,2.01,s*1.997,1.16,3.91,.07)
      box(cell,m.alloy,8.076,2.03,s*2.068,.092,3.97,.096)
      for(let i=0;i<8;i++)box(cell,m.iron,7.535,1.29+.111*i,s*2.044,.808,.056,.043)
      if(s===1)box(cell,m.alloy,7.6,4.071,0,1.13,.21,4.15)
    }
    box(cell,m.graphite,4.6,2.01,s*1.868,4.64,4.02,.22)
    box(cell,m.shell,4.6,2.01,s*1.997,4.6,3.91,.07)
    for(let i=0;i<4;i++){
      box(cell,m.carbon,2.938+1.104*i,2.18,2.05*s,.881,1.75,.066)
      windows.push(box(cell,pane,2.938+1.104*i,2.18,2.09*s,.725,1.59,.025))
      windows.at(-1).userData.dynamic=true
    }
    const door=group(root);gates.push(door)
    box(door,m.shell,2.18,2.15,0,.177,3.07,1.76)
    for(let j=0;j<3;j++){
      windows.push(box(door,pane,2.081,1.42+.72*j,0,.04,.51,1.37))
      if(mastLength)for(const k of side){
        box(door,m.iron,2.05,1.42+.72*j+k*.271,0,.055,.049,1.45)
        box(door,m.iron,2.05,1.42+.72*j,k*.701,.055,.551,.051)
      }
    }
    if(mastLength){
      const carriage=group(root)
      carriage.name='Spray carriage'
      carriage.position.y=.386
      const solve=robot(carriage,{...m,atomizer:true,fineBell:true},-1.48,s*2.2,true,false,P(0xd2d6d4,.24,.29))
      for(const k of side){
        const z=s*2.2+k*.55
        for(const x of [-2.24,-.72]){
          box(carriage,m.carbon,x,-.25,z,.37,.07,.224,.014)
          box(carriage,m.iron,x,-.16,z,.305,.14,.187,.01)
          for(const d of side)shaft(carriage,m.lathe,x+d*.099,-.088,z,.018,.018,'y',true)
        }
        box(cell,m.lathe,-1.48,.094,z,4.72,.019,.095)
      }
      batch(carriage)
      box(carriage,m.graphite,-1.48,-.219,s*2.2,2.14,.162,1.49,.016)
      for(const k of side)box(cell,m.iron,-1.48,.043,s*2.2+k*.55,4.72,.086,.16)
      robots.push(tip=>{
        carriage.position.x=(tip.x+1.48)*.36
        solve(tip.clone().sub(carriage.position))
      })
    }else robots.push(robot(root,m,-1.48,s*2.2,true))
  }
  box(cell,m.alloy,4.587,4.071,0,4.9,.21,4.15)
  for(let z of [-.88,.88])shaft(cell,m.alloy,4.43,4.45,z,.275,4.75,'x')
  for(const s of side){
    for(let k=0;k<=4;k++)box(cell,m.alloy,2.39+1.105*k,2.03,s*2.068,.092,3.97,.096)
    for(let y of [.51,.61,3.72])box(cell,m.iron,4.58,y,2.089*s,4.75,.065,.092)
    for(let k=0;k<4;k++)for(let l=-4;l<=4;l++)box(cell,m.graphite,2.94+1.105*k,.972+l*.047,2.051*s,.736,.021,.042)
    for(let x of [2.55,4.43,6.36])shaft(cell,m.iron,x,4.45,.88*s,.32,.077,'x')
    // Service covers, hinge pins, ventilation grilles and conduit.
    for(let k=0;k<4;k++){
      box(cell,m.graphite,2.094,.8+k*.81,s*1.746,.076,.24,.12)
      shaft(cell,m.lathe,2.05,.8+k*.81,s*1.746,.035,.267)
    }
    box(cell,m.iron,4.6,4.28,1.71*s,4.7,.089,.159)
    for(let k=0;k<30;k++)box(cell,m.base,2.35+k*.153,4.182,0,.038,.049,3.82)
  }
  for(let k=0;k<2;k++){
    const x=3.46+k*2.19
    box(cell,m.iron,x,4.53,0,1.47,.59,1.39)
    shaft(cell,m.carbon,x,4.841,0,.613,.062)
    if(!mastLength)for(let i=0;i<8;i++)box(cell,m.alloy,x,4.89,0,.03,.021,1.21).rotation.y=i*.393
  }
  batch(cell);batch(part)
  const sprayGeo=new T.BufferGeometry(),positions=new Float32Array(3*540)
  sprayGeo.setAttribute('position',new T.BufferAttribute(positions,3))
  const spray=new T.Points(sprayGeo,new T.PointsMaterial({color:finishColor??0xffb53d,size:.035,opacity:.5,transparent:true,depthWrite:false}))
  spray.frustumCulled=false;root.add(spray)
  const sprayTip=vec()
  // The thin mist is attenuated both along its axis and at grazing angles.
  // Keep two envelopes anchored to the TCPs, no particle sorting or lights.
  const clouds=[]
  if(mastLength){
    spray.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        diffuseColor.a*=1.-smoothstep(.07,.5,length(gl_PointCoord-.5));
        #include <opaque_fragment>`)
    }
    const fog=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{flow:{value:1},tint:{value:spray.material.color}},
      vertexShader:`varying vec2 strength;
        void main(){
          vec4 v=modelViewMatrix*vec4(position,1.);
          strength=vec2(uv.y,abs(dot(normalize(normalMatrix*normal),normalize(v.xyz))));
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`uniform vec3 tint; uniform float flow; varying vec2 strength;
        void main(){
          float a=smoothstep(0.,.28,strength.x)*smoothstep(0.,.95,strength.y);
          gl_FragColor=vec4(mix(tint,vec3(.91),.38),flow*a*(.09+.21*strength.x));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    })
    const envelope=new T.CylinderGeometry(.023,.208,1,32,1,true)
    for(const s of side){
      const o=mesh(root,envelope,fog)
      o.name='Spray mist';o.receiveShadow=false;clouds.push(o)
    }
  }
  const heat=new T.PointLight(0xff6a17,0,6);heat.position.set(3.72,2.48,0);root.add(heat)
  return {emitter:heat,focus:part,coatMaterial:color,cursor,back,dose,consoleBase,gates,spray,sprayTip,eye:[-7.44,7.55,8.06],look:[.83,1.6,0],span:13.97,update(u,time,plan=defaultPlan,study=false){
    const prog=ramp(u,.168,.61),d=prog*plan.passes
    const x=-1.48+sweep*((d>1?2-d:d)-.5)
    const off=1-ease(u,.04,.168)+ease(u,.61,.681)
    const elev=surface+(mastLength?.53:.44)+.12*Math.sin(time*4.2)
    cursor.value=(Math.min(1,d)-.5)*sweep
    back.value=d>1?(1.5-d)*sweep:sweep*.5+.27
    dose.value=plan.ratio/plan.passes
    inspect.value=+study
    wet.value=ease(u,.168,.183)*(1-ease(u,.61,.75))
    spray.material.size=(mastLength?.024:.035)*Math.sqrt(plan.flow/100)
    spray.material.opacity=(mastLength?.28:.48)*plan.flow/100
    part.position.x=-1.48-2.61*(1-ease(u,.005,.149))+feed*ease(u,.654,.897)
    const open=ease(u,.483,.677)-ease(u,.901,.994)
    for(let j=0;j<2;j++){
      const s=side[j];gates[j].position.z=s*(.881+open*1.67)
      const tip=vec(x*(1-off)-1.48*off,elev+.21*off,s*((mastLength?.225:.416)+off*1.25))
      robots[j](tip)
      if(!j)sprayTip.copy(tip)
      if(mastLength){
        const cloud=clouds[j]
        cloud.visible=prog>0&&prog<1
        cloud.material.uniforms.flow.value=plan.flow/100
        if(cloud.visible)aim(cloud,vec(tip.x,surface,.161*s),tip)
      }
      for(let i=0;i<270;i++){
        const k=(j*270+i)*3,f=(time*3.12+i*.618)%1
        positions[k]=tip.x+f*(mastLength?.178:.241)*Math.cos(i*5.47)
        positions[k+1]=tip.y-(tip.y-surface)*f
        positions[k+2]=tip.z+f*(mastLength?(.168*Math.sin(i*4.72)-s*.064):.405*Math.sin(i*4.72))
      }
    }
    spray.visible=prog>0&&prog<1;sprayGeo.attributes.position.needsUpdate=true
    heat.intensity=31*ease(u,.724,.92)
    if(mastLength)pane.emissiveIntensity=.085+.52*ease(u,.72,.954)
    const outcome=study&&u>=.896?(plan.dwell<120?m.hot:m.green):pane
    windows.forEach(o=>o.material=outcome)
  }}
}
