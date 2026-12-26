import * as T from 'three'
import {group,vec,mesh,box,shaft,bolts,tube,strut,ease,ramp,batch,side,decal,aim,rail,conveyor,P,lamp} from './workshop'
import {evaluate,recipes} from './process'
import {defaults} from './nesting'
import {pieceShape,makeBlank} from './parts'

export const systems=['Chassis & cab','Pump unit','Outriggers','Turntable','Boom','Delivery line']
export const components=[
  {id:'A',name:'Gusset',system:2,seat:[-3.62,1.64,1.215],scale:.32},
  {id:'B',name:'Side plate',system:3,seat:[1.47,2.48,.718],scale:.58},
  {id:'C',name:'Link plate',system:4,seat:[-3.07,3.12,1.025],scale:.32}
]
export const split=[[0,0,0],[-1.56,1.52,0],[0,1.58,2.43],[.76,3.13,0],[0,4.54,0],[0,5.78,-.22]]
const PI=Math.PI
export function pumpTruck(p,m,quality=true){
  const truck=group(p),units=systems.map(()=>group(truck)),[body,pump,legs,turn,boom,pipe]=units,wheels=[]
  box(body,m.carbon,0,.82,0,10.82,.42,2.09,.045)
  for(let s of side){
    box(body,m.iron,0,.84,s*1.002,10.8,.29,.172)
    box(body,m.graphite,0,1.23,1.068*s,10.8,.18,.103)
    box(body,m.alloy,.16,.959,1.14*s,1.67,.75,.374,.095)
    for(let i of [-.45,.48])box(body,m.iron,i,.953,1.34*s,.07,.712,.031)
    for(let i=0;i<6;i++)box(body,m.iron,-.194,.71+.086*i,s*1.344,.42,.021,.032)
    box(body,m.hot,-3.07,1.24,1.192*s,4.15,.16,.41,.04)
    for(let a of [-4.35,-3.07,-1.79,2.97,4.33]){
      const w=group(body,a,.587,s*1.081);wheels.push(w)
      shaft(w,m.rubber,0,0,0,.583,.453,'z')
      shaft(w,m.carbon,0,0,.231*s,.487,.032,'z')
      shaft(w,m.alloy,0,0,.258*s,.367,.04,'z')
      shaft(w,m.iron,0,0,.28*s,.304,.035,'z')
      shaft(w,m.lathe,0,0,.32*s,.176,.084,'z')
      if(quality){
        bolts(w,m.lathe,0,0,.307*s,.229,10,.028,'z')
        for(let k=0;k<3;k++)shaft(w,m.carbon,0,0,(k-1)*.11,.59,.024,'z')
        for(let k=0;k<25;k++) {
          const a=k*2*PI/25
          box(w,m.rubber,.576*Math.cos(a),.576*Math.sin(a),0,.028,.088,.44).rotation.z=a
        }
      }
      batch(w)
    }
    for(let i=0;i<15;i++)box(body,i%2?m.hot:m.paint,-4.78+i*.39,1.282,1.404*s,.33,.068,.017)
  }
  // Formed cab panels, windscreen pillars, grille louvers, mirrors and headlamp clusters
  box(body,m.hot,4.406,1.64,0,2.377,1.036,2.616,.118)
  box(body,m.glass,4.422,2.45,0,2.273,1.085,2.55,.14)
  box(body,m.hot,4.36,3.052,0,2.34,.267,2.633,.119)
  box(body,m.hot,3.477,2.512,0,.527,1.045,2.575,.07)
  box(body,m.hot,5.446,2.948,0,.307,.137,2.614,.053)
  box(body,m.graphite,5.536,1.39,0,.21,1.194,1.906,.09)
  box(body,m.carbon,5.43,.702,0,.468,.252,2.544,.045)
  for(let j=0;j<7;j++)box(body,m.alloy,5.659,.934+j*.133,0,.06,.031,1.644)
  for(let s of side){
    box(body,m.hot,5.402,2.514,1.223*s,.132,1.028,.109,.032).rotation.z=.095
    box(body,m.iron,5.349,2.35,1.506*s,.222,.503,.146,.04)
    box(body,m.rubber,5.323,2.52,1.399*s,.058,.05,.325)
    box(body,m.rubber,3.845,1.924,1.311*s,.26,.053,.019)
    box(body,m.alloy,5.607,1.19,s*1.081,.064,.358,.361,.03)
    box(body,m.led,5.65,1.153,s*1.081,.039,.141,.29,.027)
    box(body,m.hot,5.416,1.49,s*1.07,.31,.226,.457,.034)
    shaft(body,m.iron,2.932,2.184,s*.95,.114,1.629)
    for(let k=0;k<3;k++)shaft(body,m.lathe,2.932,2.26+k*.19,s*.95,.127,.039)
    strut(body,m.rubber,[5.578,2.198,.81*s],[5.581,2.391,.16*s],.018)
    if(quality){
      // Door shuts, glazing seals, rain gutter, steps and fender flanges.
      for(const x of [3.694,5.237])box(body,m.rubber,x,1.67,s*1.312,.013,.85,.012)
      box(body,m.graphite,4.47,1.308,s*1.312,1.55,.019,.014)
      box(body,m.rubber,4.5,2.157,s*1.306,1.44,.064,.046)
      box(body,m.rubber,4.91,2.535,s*1.28,.057,.845,.038)
      box(body,m.hot,4.37,2.968,s*1.328,2.17,.042,.068)
      for(let h of [.53,.78,1.03]){
        box(body,m.iron,3.63,h,1.27*s,.52,.069,.233)
        for(let k=-3;k<=3;k++)box(body,m.lathe,3.63+k*.067,h+.038,1.29*s,.024,.012,.178)
      }
      for(const x of [-4.35,-3.07,-1.79,2.97,4.33]){
        box(body,m.rubber,x,1.19,1.16*s,1.07,.051,.54)
        box(body,m.rubber,x-.558,.65,1.15*s,.06,.75,.477)
        for(let k of [-1,1])box(body,m.graphite,x+k*.514,1.085,1.17*s,.05,.319,.528).rotation.z=k*.62
      }
      for(let k=0;k<4;k++)box(body,m.graphite,3.46,2.39+k*.1,1.292*s,.236,.038,.023)
      for(let k=0;k<3;k++)box(body,m.lathe,4.92+k*.085,1.913,1.313*s,.054,.062,.018)
    }
  }
  // Pump cylinders, hopper and oil lines
  box(pump,m.amber,-1.62,1.53,0,6.78,.498,1.938,.058)
  box(pump,m.iron,-5.28,1.28,0,1.26,1.023,1.843,.133)
  box(pump,m.hot,-5.29,1.813,0,1.389,.254,2.034,.034)
  for(let i=-4;i<=4;i++)box(pump,m.carbon,-5.35,1.952,i*.188,1.1,.064,.078)
  shaft(pump,m.hot,-5.983,1.45,0,.263,.238,'x')
  for(let s of side){
    shaft(pump,m.iron,-2.38,1.949,s*.52,.217,4.45,'x')
    shaft(pump,m.lathe,-.02,1.949,s*.52,.126,.623,'x')
    for(let j=0;j<5;j++)shaft(pump,m.alloy,-4+j*.85,1.949,s*.52,.238,.057,'x')
    if(quality)for(let j=0;j<3;j++)tube(pump,m.cable,[[-4,1.683,.9*s],[-2.68,1.72,(.925+j*.054)*s],[-1,1.784,(1+j*.03)*s],[.38,1.63,.86*s]],.032)
  }
  for(let a of [-3.76,1.822])for(let s of side){
    box(legs,m.amber,a,1.627,s*.907,1.466,.531,.604,.05)
    shaft(legs,m.hot,a+.534,1.608,s*1.273,.157,1.036)
    shaft(legs,m.lathe,a+.534,1.251,s*1.273,.091,.635)
    shaft(legs,m.carbon,a+.534,.954,s*1.273,.209,.102)
    for(let y of [1.302,1.914])shaft(legs,m.iron,a+.534,y,s*1.273,.172,.096)
  }
  shaft(turn,m.iron,1.525,1.926,0,.978,.323)
  shaft(turn,m.alloy,1.525,2.113,0,.963,.094)
  bolts(turn,m.lathe,1.525,2.193,0,.871,24,.044)
  box(turn,m.hot,1.582,2.439,0,1.49,.622,1.4,.075)
  for(const s of side)strut(turn,m.hot,[1.706,2.257,s*.56],[2.231,3.036,s*.56],.379,.325)
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.543,y=3.115+i*.225
    box(boom,m.hot,-1.203,y,z,7.716,.418,.482,.052).rotation.z=.029
    for(let x of [-4.96,2.501]){
      shaft(boom,m.hot,x,y+(x>0?.107:-.104),z,.293,.522,'z')
      shaft(boom,m.iron,x,y+(x>0?.107:-.104),z,.172,.545,'z')
      shaft(boom,m.lathe,x,y+(x>0?.107:-.104),z,.094,.574,'z')
    }
    shaft(boom,m.graphite,-2.99,y-.337,z,.102,2.82,'x').rotation.z+=.029
    shaft(boom,m.lathe,-.898,y-.279,z,.074,1.64,'x').rotation.z+=.029
    const a=shaft(pipe,m.hot,-1.23,y+.354,z,.098,7.625,'x');a.rotation.z+=.029
    for(let k=0;k<5;k++)shaft(pipe,m.alloy,-4.86+1.78*k,y+.249+.051*k,z,.125,.074,'x').rotation.z+=.029
    if(i!==3){
      const u=i%2?-5:2.56,h=y+.352+(u<0?-.106:.108),d=Math.sign(u)
      tube(pipe,m.hot,[[u,h,z],[u+.276*d,h,z+.11],[u+.32*d,h+.12,z+.34],[u,h+.23,z+.543]],.096)
    }
  }
  for(let s of side)box(boom,m.hot,-3.18,2.84,s*.90,.414,1.36,.171,.038)
  const plates=components.flatMap((item,i)=>side.map(s=>{
    const [x,y,z]=item.seat
    const p=mesh(units[item.system],pieceShape(i,.084),m.alloy,x,y,s*(z+(i===2?.113:0)))
    p.scale.setScalar(item.scale);p.rotation.x=PI/2;return p
  }))
  for(const unit of units)batch(unit)
  return {truck,units,wheels,plates}
}

export function assembly(root,m){
  const {truck,units,wheels}=pumpTruck(root,m),hoist=group(root),hangers=[]
  const trolley=group(root),rig=group(root)
  // The turntable is carried on its own sling until seated on the chassis.
  for(let s of side){
    strut(rig,m.cable,[s*.75,0,.61],[s*.22,1.14,1.15],.025)
    strut(rig,m.cable,[s*.75,0,-.55],[s*.22,1.14,1.15],.025)
    shaft(rig,m.iron,.22*s,3.75,1.15,.027,5.25)
  }
  box(rig,m.caution,0,1.16,1.15,.74,.246,.31)
  for(let s of side)box(root,m.base,0,9.22,s*3.4,36,.42,.45)
  box(trolley,m.iron,0,.43,0,1.54,.47,10.6)
  for(let j of side)box(trolley,m.caution,.78*j,.43,0,.11,.53,10.6)
  box(trolley,m.amber,0,8.33,0,3.53,.53,1.67,.087)
  for(let j of side){
    box(hoist,m.caution,j*2.8,0,0,1.31,.25,2.44)
    for(let k of side){
      strut(hoist,m.iron,[j*2.8,-.033,k*1.12],[j*2.8,-2,k*.99],.038)
      strut(hoist,m.graphite,[j*2.8,-2,k*1.05],[j*2.8,-2,-k*1.05],.043)
    }
    hangers.push(shaft(root,m.cable,0,0,0,.036,1))
  }
  box(hoist,m.amber,0,.12,0,6.29,.226,.479)
  for(let i=-4;i<=4;i++)box(hoist,m.carbon,i*.7,.114,.255,.255,.207,.02).rotation.z=.45
  const scanner=group(root)
  for(let s of side){
    box(root,m.caution,0,.014,2.17*s,27,.016,.073)
    for(let x=-12;x<12;x+=.57)box(root,m.paint,x,.013,2.38*s,.21,.015,.096)
  }
  box(scanner,m.green,0,4.443,0,.037,.027,3.53)
  for(let s of side)box(scanner,m.green,0,2.22,s*1.765,.022,4.476,.022)
  const defaultPlan=evaluate(5,recipes[5])
  const markers=[[-4.64,1.42],[-3.28,2.51],[-1.78,3.32],[.28,3.87],[1.46,2.51],[4.2,2.59]].map(([x,y],i)=>{
    const g=group(truck,x,y,1.79)
    const ring=mesh(g,new T.TorusGeometry(.228,.036,8,36),m.green)
    const tag=decal(g,'P'+(i+1),0,0,.023,.32,.174,'#f2f8ff','front','#102031')
    tag.renderOrder=6
    return {g,ring}
  })
  const flag=group(root,0,0,2.23)
  box(flag,m.hot,0,.23,0,10,.046,.093)
  const scanPoints=markers.map(m=>m.g.position.x)
  const correctionLine=box(truck,m.glow,scanPoints[3],3.87,1.846,.065,.75,.036)
  const datum=box(truck,m.green,scanPoints[3],3.87,1.88,.028,.85,.035)
  decal(root,'06     ASSEMBLY',-1,.022,3.23,5,.64,'#babec4','floor')
  return {focus:truck,units,markers,scanner,eye:[8,5.69,13.4],look:[.18,2.95,0],span:19.42,update(u,time,plan=defaultPlan,study=false){
    const align=ease(u,.028,.233),v=ease(u,.245,.492),lift=ease(u,.492,.675),off=ease(u,.683,.80)
    const travel=plan.hold?0:ease(u,.93,1)
    truck.position.x=-(1-align)*2.76+travel*4.38
    wheels.forEach(o=>o.rotation.z=-truck.position.x/.587)
    units[3].position.y=2.125*(1-v)
    rig.position.set(truck.position.x+1.6,2.75+units[3].position.y+3*ease(u,.495,.592),.03)
    rig.visible=u<.591
    for(let j of [4,5])units[j].position.set(0,2.669*(1-lift),-1.58*(1-ease(u,.162,.396)))
    hoist.position.set(truck.position.x-1.1,4.668+units[4].position.y+2.66*off,units[4].position.z)
    trolley.position.set(hoist.position.x,8.33,hoist.position.z)
    hoist.visible=trolley.visible=u<.813
    hangers.forEach((o,j)=>{o.visible=hoist.visible;aim(o,hoist.position.clone().add(vec(side[j]*2.81,0,0)),trolley.position.clone().add(vec(side[j]*1.46,0,0)))})
    const at=ramp(u,.732,.845)*plan.inspect
    let remaining=at,head=-6,visited=0
    for(const n of plan.sites){
      const x=scanPoints[n-1],dt=2*(x-head)
      if(remaining<dt){head+=remaining/2;remaining=0;break}
      head=x;remaining-=dt
      if(remaining<plan.check){remaining=0;break}
      remaining-=plan.check;visited=n
    }
    const fixing=!!plan.correction&&u>=.845&&u<.93
    scanner.visible=u>=.732&&(u<.845||fixing)
    const repairTime=ramp(u,.845,.93)*(plan.correction+5)
    scanner.position.x=fixing?6+(scanPoints[3]-6)*ease(repairTime,0,5):Math.min(6,head+remaining/2)
    correctionLine.visible=datum.visible=study&&plan.offset>2&&(fixing||plan.hold&&u>=.845)
    correctionLine.position.x=scanPoints[3]+plan.offset*.12*(plan.hold?1:1-ease(repairTime,5,95))
    correctionLine.material=repairTime>95?m.green:m.hot
    scanner.children.forEach(o=>o.material=fixing?m.glow:m.green)
    flag.visible=plan.hold&&u>=.845
    markers.forEach(({g,ring},i)=>{
      const n=i+1,checked=plan.sites.includes(n)&&n<=visited
      const bad=n===4&&plan.offset>2&&(u<.93||plan.hold)
      g.visible=(study||u>=.732&&u<.93||plan.hold)&&u>=.675&&travel===0
      ring.material=bad&&(checked||plan.hold&&u>=.845)?m.hot:checked?m.green:plan.sites.includes(n)?m.glow:m.base
      g.scale.setScalar(bad?1.15+plan.offset*.063:1)
    })
  }}
}

// Shares actual unit geometry and part profiles with the assembly and cutting cells.
export function productView(parent,m){
  const {truck,units,plates}=pumpTruck(parent,m,true)
  const ghost=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.FrontSide,
    vertexShader:`varying vec3 n; varying vec3 p;void main(){
      vec4 v=vec4(position,1.);vec3 norm=normal;
      #ifdef USE_INSTANCING
        v=instanceMatrix*v;norm=mat3(instanceMatrix)*norm;
      #endif
      p=(modelMatrix*v).xyz;n=normalize(normalMatrix*norm);
      gl_Position=projectionMatrix*modelViewMatrix*v;}`,
    fragmentShader:`varying vec3 n;varying vec3 p;void main(){
      float f=pow(1.-abs(normalize(n).z),2.);
      float band=.78+.22*smoothstep(.22,.46,fract(p.y*22.));
      gl_FragColor=vec4(.28,.61,.92,(.054+f*.17)*band);}`
  })
  const ice=new T.LineBasicMaterial({color:0xb3deff,transparent:true,opacity:.48,depthWrite:false})
  const yellow=new T.LineBasicMaterial({color:0xffc05e,transparent:true,opacity:.86,depthWrite:false})
  const decals=[],outlines=[],original=[],guides=[],picks=[]
  for(let j=0;j<units.length;j++){
    const unit=units[j],positions=[],cache=new Map();unit.updateMatrixWorld(true)
    unit.traverse(o=>{
      if(!o.isMesh)return
      if(o.material.transparent){decals.push(o);return}
      original.push({o,mat:o.material,j})
      if(!cache.has(o.geometry)){
        let geo=o.geometry
        if(geo.type==='RoundedBoxGeometry'){
          const {width,height,depth}=geo.parameters
          geo=new T.BoxGeometry(width,height,depth)
        }
        cache.set(o.geometry,new T.EdgesGeometry(geo,32))
        if(geo!==o.geometry)geo.dispose()
      }
      const attr=cache.get(o.geometry).attributes.position
      for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
        const mat=new T.Matrix4();if(o.isInstancedMesh)o.getMatrixAt(k,mat)
        mat.premultiply(o.matrixWorld)
        const point=vec(0,0,0)
        if(o.geometry.type==='CylinderGeometry'&&new T.Vector3().setFromMatrixColumn(mat,1).length()>.64){
          for(let i=0;i<4;i++)for(let y of [-.5,.5]){
            point.set(Math.cos(i*PI/2),y,Math.sin(i*PI/2)).applyMatrix4(mat)
            positions.push(point.x,point.y,point.z)
          }
        }
        for(let u=0;u<attr.count;u++){
          point.fromBufferAttribute(attr,u).applyMatrix4(mat)
          positions.push(point.x,point.y,point.z)
        }
      }
    })
    cache.forEach(v=>v.dispose())
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    const lines=new T.LineSegments(geo,ice)
    outlines.push(lines);unit.add(lines)
    if(j){
      const v=[null,[-4.67,1.49,0],[-3.34,1.42,1.17],[1.6,2.21,0],[-1.8,3.03,.41],[1.13,3.96,.84]][j]
      const guide=new T.Line(new T.BufferGeometry().setFromPoints([vec(...v),vec(...v).add(vec(...split[j]))]),new T.LineDashedMaterial({color:0xa9cbdf,dashSize:.117,gapSize:.086,transparent:true,opacity:.64}))
      guide.computeLineDistances();truck.add(guide);guides.push(guide)
    }
  }
  const edges=[]
  const sheet=group(parent,-6.55,2.19,0)
  sheet.rotation.x=.83
  box(sheet,P(0x35434f,.21,.66),0,-.065,0,7.55,.13,3.76,.035)
  for(let i=0;i<6;i++){
    const index=i%3,{x,z}=defaults.compact.parts[i]
    const part=makeBlank(sheet,index,m.alloy,x,.028,z)
    part.userData.part=index;picks.push(part)
    const line=new T.LineSegments(new T.EdgesGeometry(part.geometry,38),ice)
    edges.push(line);sheet.add(line)
  }
  let cutSlot=4
  function setPlan(plan,slot=4){
    cutSlot=slot
    for(const p of plan.parts)for(const o of [picks[p.i],edges[p.i]]){
      o.position.set(p.x,.028,p.z)
      o.rotation.y=p.angle*PI/180
    }
  }
  setPlan(defaults.compact)
  const reticle=mesh(parent,new T.RingGeometry(.479,.51,64),new T.MeshBasicMaterial({
    color:0xffbc42,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide
  }))
  reticle.renderOrder=5
  const fly=components.map((_,i)=>makeBlank(parent,i,m.trace,0,0,0))
  const connector=new T.Line(new T.BufferGeometry().setFromPoints([vec(0,0,0),vec(1,0,0)]),new T.LineDashedMaterial({color:0xffac47,dashSize:.13,gapSize:.063,transparent:true,depthTest:false,depthWrite:false}))
  connector.renderOrder=4;connector.frustumCulled=false;parent.add(connector)
  const anchor=vec(0,0,0),target=vec(0,0,0)
  // The moving blank and assembly projection share the active station clock.
  let stage=0,mode='',part=1,selected=3
  function bind(index,view,k,sys){
    stage=index;mode=view;part=k;selected=sys
    sheet.visible=connector.visible=view==='trace'
    picks.forEach((o,i)=>o.material=(index===1&&cutSlot%3===k?i===cutSlot:i%3===k)?m.trace:m.base)
    fly.forEach((o,i)=>o.visible=sheet.visible&&i===k)
    truck.position.set(0,0,0)
    sheet.position.set(0,-2.88,0)
    sheet.rotation.x=1.14
    sheet.scale.setScalar(1.08)
    guides.forEach(o=>o.visible=false)
    outlines.forEach((o,j)=>{o.visible=true;o.material=j===sys?yellow:ice})
    decals.forEach(o=>o.visible=false)
    original.forEach(({o,j})=>{
      o.material=j===sys?m.selection:ghost
      if(j===sys&&plates.includes(o))o.material=m.trace
      o.castShadow=false
    })
  }
  function follow(u,seconds,auto,separation=1){
    const assembly=auto&&stage===5
    const weld=auto&&stage===3
    let amt=mode==='explode'?separation:0
    if(assembly)amt=1-ease(u,.2,.735)
    if(weld)amt=.87-.69*ease(u,.27,.81)
    units.forEach((unit,i)=>{
      const f=assembly?1-ease(u,...[[0,.01],[0,.21],[.11,.27],[.245,.492],[.492,.675],[.516,.733]][i]):amt
      unit.position.set(...split[i]).multiplyScalar(f)
    })
    guides.forEach((g,j)=>{
      const a=g.geometry.attributes.position,v=units[j+1].position
      g.visible=v.length()>.35
      a.setXYZ(1,a.getX(0)+v.x,a.getY(0)+v.y,a.getZ(0)+v.z);a.needsUpdate=true;g.computeLineDistances()
    })
    truck.updateMatrixWorld(true)
    if(components[part].system===selected)plates[part*2+1].getWorldPosition(target)
    else {
      const pt=[[4,1.8,1],[-2,1.9,1],[-3.6,1.6,1],[1.5,2.4,.8],[-3.1,3.2,1],[1,4,1]][selected]
      target.set(...pt).add(units[selected].position)
    }
    target.z+=.09
    reticle.visible=selected>=0
    reticle.position.copy(target)
    reticle.scale.setScalar(1.15+.125*Math.sin(seconds*3))
    if(mode==='trace'){
      sheet.updateMatrixWorld(true)
      const source=picks[stage===1&&cutSlot%3===part?cutSlot:part+3]
      source.getWorldPosition(anchor)
      const q=stage===1?ease(u,.81,1):stage===2?ease(u,.27,.924):stage===0?ease(u,.47,.994):ease(u,.11,.85)
      const o=fly[part]
      o.position.lerpVectors(anchor,target,q)
      o.position.z+=Math.sin(q*PI)*1.32
      o.rotation.y=source.rotation.y*(1-q)
      o.rotation.x=1.14+q*(PI/2-1.14)
      o.scale.setScalar(1.08+(components[part].scale-1.08)*q)
      const a=connector.geometry.attributes.position
      a.setXYZ(0,anchor.x,anchor.y,anchor.z);a.setXYZ(1,target.x,target.y,target.z)
      a.needsUpdate=true;connector.computeLineDistances()
    }
    return mode==='trace'?-.19:2.22+amt*2.48
  }
  return {picks,units,bind,follow,target,setPlan}
}
