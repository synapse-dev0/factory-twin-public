import * as T from 'three'
import {assemblyBook} from './partBook'
import {shapeOf} from './partView'
import {vec,group,shaft,tube,box,mesh,side,batch,P,ease,ramp} from '../workshop'
import {controlsOperator} from './operators'
import {shot,blend,endPlate} from './machineTools'
import {cuttingSteps} from '../cutting'
import {coating} from '../operations'
import {recipes,evaluate} from '../process'
import {mastDetails,mastLugs,fillet} from './fabrication'
import {rolledSteel} from './weldLine'

const pi=Math.PI
export function cuttingCell(...args){
  const build=cuttingCellSteps(...args)
  let step
  do{step=build.next()}while(!step.done)
  return step.value
}
export function* cuttingCellSteps(root,m,p,plan){
  if(plan.batchRun){
    const {layout}=plan
    const c=yield* cuttingSteps(root,m,false,{...plan,custom:true,length:layout.w,width:layout.h,thickness:layout.thick,parts:[]})
    const panel=controlsOperator(c.consoleBase,m,'cut')
    const run=c.update
    const wide=shot(vec(-.25,1.37,0),vec(.34,1.29,1),5.85,9.7)
    const close=shot(vec(.22,1.24,0),vec(.36,1.9,1),2.93,Math.max(4.42,layout.w/1000+1.67))
    let view=wide
    c.shot=()=>view
    c.update=(u,time)=>{
      run(u,time);panel.update(u)
      view=blend(wide,close,ease(u,0,.12))
    }
    return c
  }
  const c=yield* cuttingSteps(root,m,false,plan)
  yield
  const slot=plan.custom?plan.slot:p.slot
  c.setPlan(plan,slot)
  const {head,nozzle,lift,pivot,tool,tracks}=c
  const panel=controlsOperator(c.consoleBase,m,'cut')
  const fixtures=group(nozzle)
  nozzle.name='CNC cutting head'
  c.liftFrame.name='Vacuum transfer'
  const tip=group(nozzle,0,1.226,0)
  tip.name='Jet exit'
  shaft(fixtures,m.copper,0,1.236,0,.019,.02)
  shaft(fixtures,m.iron,0,1.227,0,.012,.006)
  for(let j=0;j<4;j++)shaft(fixtures,m.alloy,0,1.32+j*.018,0,.062,.006)
  for(const s of side){
    tube(head,s===1?m.cable:m.iron,[[.23,2.41,.17*s],[.27,2.78,.22*s],[.017,3.084,.192*s],[-.388,2.97,.124*s],[-.49,2.65,.136*s]],.013,18)
    box(fixtures,m.iron,.224,1.957,s*.077,.025,.243,.087,.006)
    for(let j=0;j<4;j++)shaft(fixtures,m.alloy,.239,1.88+.044*j,s*.077,.01,.013,'x',true)
    const x=s*.455-.148
    for(let i=0;i<3;i++)shaft(lift,m.iron,x,.165+.035*i,0,.064,.017)
    box(lift,m.graphite,x,.319,.153,.113,.072,.021,.004)
    shaft(lift,m.green,x,.322,.167,.011,.009,'z')
    tube(lift,m.cable,[[x,.183,.05],[x,.26,.14],[x*.62,.426,.174],[-.159,.448,.057]],.013)
    box(c.arch,m.iron,-.36,1.445,2.557*s,.926,.058,.042)
    for(let j=0;j<5;j++)shaft(c.arch,m.lathe,-.72+j*.17,1.446,s*2.59,.015,.016,'z',true)
  }
  box(lift,m.graphite,-.154,.429,0,.367,.121,.247,.013)
  for(let i=0;i<7;i++)box(lift,m.iron,-.29+i*.046,.43,.128,.017,.066,.009)
  const carrier=group(c.liftFrame,0,3.353,0)
  box(carrier,m.graphite,0,0,0,1.64,.194,.408,.016)
  shaft(carrier,m.iron,0,.203,0,.184,1.091,'x')
  for(const s of side){
    shaft(carrier,m.caution,.527*s,.203,0,.213,.044,'x')
    for(let i=0;i<8;i++)shaft(carrier,m.graphite,s*(.077+i*.053),.203,0,.192,.026,'x')
  }
  batch(carrier)
  batch(fixtures)
  yield
  // Carry the heat tint on the workpiece when it leaves the matrix.
  const tint=P(0x674635,.49,.47),skin=group(c.picks[0],0,c.th,0)
  const passes=tracks.map((track,i)=>{
    const n=i===2?390:80
    const mark=mesh(skin,new T.TubeGeometry(track.route,n,i===2?.006:.005,6,false),tint)
    mark.position.y=-.005
    mark.name='Heat tint '+(i+1)
    const spark=mesh(root,new T.TubeGeometry(track.route,n,.003,5,false),m.glow)
    spark.position.copy(pivot);spark.rotation.y=c.liftFrame.rotation.y
    return u=>{
      const [a,b]=c.seq[i],f=ramp(u,a,b)
      const end=Math.floor(n*f),start=Math.max(0,end-(i===2?2:6))
      mark.geometry.setDrawRange(0,36*end)
      spark.visible=f>0&&f<1
      spark.geometry.setDrawRange(start*30,(end-start)*30)
    }
  })
  const run=c.update
  const wide=shot(vec(-.33,1.25,-.22),vec(.57,.88,1),6.99,11)
  const leading=shot(panel.aim.clone().add(vec(.3,.027,.12)),vec(-.7,.41,.92),3.38,5.13)
  let view=wide
  c.span=8.21;c.look=[-.4,1.35,-.37]
  c.shot=()=>view
  c.update=(u,t)=>{
    run(u,t,{order:[0,1,2],ratio:2.4/p.feed})
    panel.update(u)
    passes.forEach(draw=>draw(u))
    const bore=shot(tool.clone().add(vec(-.135,.33,0)),vec(.94,.59,.78),1.79,2.96)
    const track=shot(vec(pivot.x,1.36,pivot.z),vec(.45,1.26,.79),3.72,Math.max(5.6,p.length/1000+1.3))
    const liftShot=shot(c.liftFrame.position.clone().add(vec(0,0,-.04)),vec(.73,.43,1),3.28,5.94)
    const liftView=blend(wide,liftShot,ease(u,.91,.963))
    // Pull back during rapid travel between bores, avoiding a long, fast pan.
    const detail=ease(u,.086,.18)*(1-ease(u,.205,.27))+ease(u,.309,.355)*(1-ease(u,.373,.447))
    const start=blend(leading,track,ease(u,.025,.124))
    view=blend(blend(start,bore,detail),liftView,ease(u,.758,.862))
  }
  return c
}

function boothHardware(root,m){
  const g=group(root)
  const wheels=[]
  // Raised extraction trench, filter frames and the operator-side observation screen.
  for(const s of side){
    box(g,m.iron,-1.46,.041,s*1.481,5.92,.081,.513)
    for(let j=0;j<57;j++)box(g,m.graphite,-4.37+j*.104,.086,s*1.481,.044,.019,.497)
    box(g,m.base,1.79,1.519,s*2.181,.071,3.04,1.342)
    for(const d of side){
      shaft(g,m.iron,1.793,1.52,s*2.181+d*.675,.05,3.04)
      for(const y of [.3,1.156,2.67])shaft(g,m.alloy,1.855,y,s*2.181+d*.674,.026,.099,'x',true)
    }
    for(let i=0;i<15;i++)box(g,m.iron,1.746,.252+i*.163,s*2.181,.037,.048,1.24)
    if(s>0)for(let j=0;j<2;j++){
      const x=3.46+j*2.19
      shaft(g,m.graphite,x,4.912,0,.605,.035)
      const fan=group(root,x,4.951,0)
      fan.name='Extraction fan'
      for(let k=0;k<8;k++){
        const a=pi*k/4,blade=box(fan,m.alloy,Math.sin(a)*.309,0,Math.cos(a)*.309,.132,.028,.48)
        blade.rotation.set(.118,a,.185,'YXZ')
      }
      shaft(fan,m.iron,0,.037,0,.13,.063,'y',true)
      wheels.push(fan)
      for(let k=1;k<8;k++)mesh(g,new T.TorusGeometry(k*.079,.007,5,48),m.iron,x,5.057,0).rotation.x=pi/2
    }
    for(let i=0;i<4;i++){
      const x=2.94+1.104*i
      for(const k of side){
        box(g,m.base,x+.414*k,2.19,2.122*s,.047,1.75,.046)
        for(const h of [1.395,2.954])shaft(g,m.alloy,x+k*.411,h,s*2.153,.022,.026,'z',true)
      }
    }
  }
  batch(g)
  return u=>wheels.forEach((fan,i)=>{fan.rotation.y=u*(i?113:128)})
}

// Bake the part seats into the same coordinate system as the paint front.
// The model carries only the steel structure, without pulleys or fittings.
export function coatingBlank(traveler,p){
  const frame=traveler.row.index===6,parts=[],bounds=new T.Box3()
  for(const row of assemblyBook(traveler.row.index,p).filter(r=>r.outline)){
    for(const [i,[x,y,z]] of row.positions.entries()){
      const g=shapeOf(row).translate(x,y,z)
      if(!frame)g.rotateZ(-Math.PI/2)
      g.scale(.001,.001,.001)
      g.computeBoundingBox()
      bounds.union(g.boundingBox)
      parts.push({g,id:row.id,selected:row.id===traveler.row.id&&i===traveler.i%row.qty})
    }
  }
  for(const {g} of parts)g.translate(0,.81-bounds.min.y,0)
  return {parts,L:bounds.max.x-bounds.min.x,top:.81+bounds.max.y-bounds.min.y}
}
export function paintCell(root,m,p,plan,profile,traveler,finishColor){
  const blank=traveler&&coatingBlank(traveler,p)
  const L=blank?.L||p.length/1000
  const c=coating(root,m,L,blank?.top,finishColor),run=c.update,params=evaluate(4,{...recipes[4],choice:p.passes-1})
  const panel=controlsOperator(c.consoleBase,m,'paint')
  const fan=boothHardware(root,m)
  const colored=c.coatMaterial,steel=rolledSteel(m,true)
  // Back wall inspection lights in recessed washable enclosures.
  const bank=group(root,-1.55,0,-3.66)
  box(bank,m.base,0,1.92,0,6.61,3.84,.16)
  for(let i=-2;i<=2;i++){
    const x=i*1.31
    box(bank,m.paint,x,1.92,.09,1.293,3.78,.045)
    box(bank,m.graphite,x,2.33,.13,.43,2.3,.055)
    for(const s of side)box(bank,m.led,x+s*.085,2.33,.161,.11,2.18,.012)
    box(bank,m.carbon,x,.56,.119,1.065,.68,.035)
    for(let j=0;j<11;j++)box(bank,m.alloy,x,.268+j*.058,.159,1.05,.03,.068).rotation.x=.37
  }
  batch(bank)
  c.focus.clear()
  if(blank){
    for(const {g,id,selected} of blank.parts){
      const solid=mesh(c.focus,g,colored,0,0,0)
      solid.name=selected?traveler.serial:id
      if(selected)solid.add(new T.LineSegments(new T.EdgesGeometry(g,38),new T.LineBasicMaterial({color:0x7bf5d2,transparent:true,opacity:.71})))
    }
  }else{
  const body=profile(c.focus,m,p,plan,true)
  body.frame.position.y=.881
  // Carry the machined flange into coating. The machined face stays masked.
  endPlate(body.frame,m,steel,L/2)(1,1)
  for(const d of side)box(body.frame,m.graphite,0,-.035,d*.154,L-.17,.07,.093,.006)
  mastDetails(body,m,steel,L,plan)
  mastLugs(body.tabs,m,steel,L)(8,1)
  fillet(body.frame,m,L-.26)(.468,.25,1)
  // Normalize the shell so all faces use the same paint edge in metres.
  for(const wall of body.walls){
    wall.geometry=new T.BoxGeometry(...wall.scale.toArray())
    wall.scale.setScalar(1)
    wall.children[0].scale.setScalar(1)
  }
  for(const ob of [body.bottom,body.top,...body.walls])ob.material=colored
  const mask=group(body.frame)
  for(const s of side){
    for(const i of [-1,0,1])shaft(mask,m.caution,L/2+.049,.236+i*.211,s*.274,.025,.017,'x')
    if(s>0)for(const [x,z,r] of plan.bores[0]){
      shaft(mask,m.caution,x,.477,-z,r,.012)
      shaft(mask,m.iron,x,.487,-z,r*.49,.015,'y',true)
    }
    for(let j=0;j<3;j++){
      const x=(j-1)*L*.413
      box(mask,m.graphite,x,.043,s*.269,.15,.06,.051,.006)
      shaft(mask,m.lathe,x,.043,s*.303,.018,.018,'z',true)
    }
  }
  batch(mask)
  }
  const wide=shot(vec(.12,1.76,.05),vec(-1,.91,1.1),8.54,14.97)
  const operator=shot(panel.aim.clone().add(vec(.1,.12,.2)),vec(.83,.35,1),3.37,5.29)
  const cure=shot(vec(3.81,2.046,.002),vec(-.67,.53,1),5.79,9)
  let view=wide
  c.shot=()=>view
  c.update=(u,t)=>{
    panel.update(u);fan(u)
    run(u,t,params)
    const spray=shot(vec(c.sprayTip.x*.68-.47,1.58,0),vec(-1,.57,.54),2.98,4.71)
    const feed=blend(operator,wide,ease(u,.028,.148))
    const pass=blend(feed,spray,ease(u,.152,.258)*(1-ease(u,.548,.688)))
    view=blend(pass,cure,ease(u,.684,.916))
  }
  return c
}
