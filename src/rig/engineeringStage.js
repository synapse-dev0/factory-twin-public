import {clampShift} from './manufacturing'
import {ncMachine} from './ncMachine.js'
import {workbenchBackdrop} from './workbenchBackdrop.js'
import * as T from 'three'
import {cutSegments,torchLift,stationOf} from './departmentTasks.js'
import {plateBlank,toolingTable,stockScale} from './processTooling'
import {measureStock,processSpecimen} from './processSpecimen'
import {machiningStock} from './machiningStock.js'
import {processLine,trialJoint} from './processLine'
import {partMaterial} from './productFinish.js'
import {shapeOf} from './partView.js'
import {drawingGeometry} from './excavatorView.js'
import {ids} from './simulation'
import {dependencies,done,needed} from './engineeringProjects'

// All studies share the floor renderer, lights, orbit controller and product meshes.
// The product stands and welding rig return to their original parents on exit.
export function engineeringStage({scene,group,box,pod,cyl,obj,compact,ink,material,fleet,table,tool,weld,palette,finishes,contact}){
  const stage=group(scene,0,.98,0)
  stage.name='Engineering workbench'
  stage.visible=false
  const mint=ink(0x75efcf),amber=ink(0xffb552),red=ink(0xff5136),dark=0x14212c,slate=0x304554,steel=0x8ca1ae,brass=0xe89a36
  const metal=new T.MeshStandardMaterial({color:0x879eae,metalness:.68,roughness:.34})
  const tau=Math.PI*2
  const base=group(stage)
  box(base,0x0a1017,0,-.53,0,100,.09,100)
  for(const [r,y,h,c] of [[2.7,-.314,.19,dark],[2.64,-.201,.045,slate],[2.58,-.151,.045,dark],[2.57,-.113,.009,mint],[2.59,-.056,.103,0x1b2b37]])obj(base,new T.CylinderGeometry(r,r,h,160),c,0,y,0)
  for(let j=0;j<120;j++){
    const a=j*tau/120
    box(base,j%10?steel:mint,2.45*Math.sin(a),.002,2.45*Math.cos(a),.012,.008,j%10?.048:.122).rotation.y=a
  }
  for(let i=-7;i<=7;i++)for(let k=0;k<2;k++){
    const len=2*Math.sqrt(2.3**2-(i*.3)**2)
    box(base,0x344854,k?i*.3:0,-.002,k?0:i*.3,k?.006:len,.007,k?len:.006)
  }
  compact(base)
  // Process specimens already include a dedicated plinth or fixture table.
  // Keep the office platform and the extra floor out of this workspace.
  const backdrop=workbenchBackdrop(false)
  backdrop.visible=false
  backdrop.renderOrder=-1000
  const lighting=backdrop.material.uniforms
  lighting.focus.value=1
  lighting.reveal.value=1
  backdrop.onBeforeRender=(_renderer,_scene,camera)=>{
    lighting.aspect.value=camera.aspect
    lighting.azimuth.value=Math.atan2(camera.position.x,camera.position.z)+.29
  }
  stage.add(backdrop)
  const products=group(stage),turns=fleet.map(()=>group(products)),markers=[]
  const lamps=turns.map((_,j)=>{
    const x=(j-1)*1.48
    cyl(products,slate,x,.07,0,.69,.12)
    const lamp=cyl(products,mint,x,.143,0,.655,.023)
    lamp.name='Project stand '+j
    return lamp
  })
  const edges=new T.EdgesGeometry(new T.BoxGeometry())
  const cage=new T.LineSegments(edges,new T.LineBasicMaterial({color:0xffc06f}))
  products.add(cage)
  const phases=Array.from({length:5},(_,k)=>box(products,mint,(k-2)*.51,.06,1.34,.44,.05,.09))
  function resetProducts(){
    for(const {stand} of fleet)if(stand.parent!==table)table.add(stand)
    markers.length=0;unit=null
  }
  function arrange(r,multi){
    fleet.forEach(({stand,lift},i)=>{
      const pivot=turns[i]
      pivot.visible=multi||i===r.model
      if(!pivot.visible)return
      stand.visible=true;lift.position.y=0
      pivot.position.set(0,0,0);pivot.rotation.y=0;pivot.scale.setScalar(1)
      pivot.add(stand)
      stand.updateWorldMatrix(true,true)
      const bounds=new T.Box3().setFromObject(stand),size=bounds.getSize(new T.Vector3())
      const scale=Math.min((multi?1.29:3.95)/Math.max(size.x,size.z),(multi?2:3.22)/size.y)
      pivot.scale.setScalar(scale)
      const center=bounds.getCenter(new T.Vector3())
      pivot.position.set((multi?(i-1)*1.48:0)-scale*center.x,(multi?.16:.02)-scale*(bounds.min.y-stage.position.y),-scale*center.z)
      markers[i]=new T.Vector3(center.x*scale,0,center.z*scale)
      pivot.rotation.y=-.21
    })
  }
  // Show the exact drawing when inspecting an outsourced operation or a
  // release package. The portfolio is the only view that compares machines.
  const sample=group(stage)
  sample.name='Review sample'
  const plinth=group(stage)
  plinth.name='Drawing review table'
  obj(plinth,new T.CylinderGeometry(2.12,2.12,.096,160),dark,0,.052,0)
  obj(plinth,new T.CylinderGeometry(2.08,2.08,.018,160),metal,0,.106,0)
  obj(plinth,new T.CylinderGeometry(2.04,2.04,.026,160),slate,0,.129,0)
  obj(plinth,new T.CylinderGeometry(2.01,2.01,.021,160),0x273845,0,.153,0)
  const turnedFinish=new T.MeshStandardMaterial({color:0x627988,roughness:.43,metalness:.72})
  for(const radius of [1.84,1.94,1.98]){
    const seam=obj(plinth,new T.RingGeometry(radius-.008,radius,128),turnedFinish,0,.165,0)
    seam.rotation.x=-Math.PI/2
  }
  let specimen,blankView,exampleKey=''
  function displayPart(r,drawing){
    const key=drawing?[r.model,drawing.id,drawing.dims,r.p.spec,r.p.version].join('/'):''
    if(key===exampleKey)return
    exampleKey=key
    if(specimen){
      blankView?.dispose()
      blankView=null
      sample.remove(specimen);specimen.geometry.dispose();specimen.material.dispose();specimen=null
    }
    if(!drawing)return
    const geometry=r.model?drawingGeometry(drawing,palette):shapeOf(drawing,palette)
    geometry.center()
    specimen=obj(sample,geometry,partMaterial(drawing),0,0,0)
    specimen.name='Review drawing '+drawing.id
    const box=new T.Box3().setFromObject(specimen)
    const size=box.getSize(new T.Vector3())
    // Put plate faces towards the viewer and long shafts across the table.
    if(r.row){
      if(size.x<=Math.min(size.y,size.z))specimen.rotation.y=Math.PI/2
      else if(size.y<=size.z)specimen.rotation.x=Math.PI/2
      specimen.rotateX(-.31)
    }else if(size.y>size.x*1.4)specimen.rotation.z=Math.PI/2
    const axial=new T.Vector3()
    const radial=['shaft','rod','ring'].includes(drawing.shape)
    axial[radial?(drawing.axis||'z'):'x']=1
    axial.applyQuaternion(specimen.quaternion)
    geometry.applyQuaternion(specimen.quaternion)
    specimen.quaternion.identity()
    geometry.center()
    geometry.computeBoundingBox()
    geometry.boundingBox.getSize(size)
    const scale=Math.min(3.55/Math.max(size.x,size.z),2.62/size.y)
    specimen.scale.setScalar(scale)
    specimen.userData.axis=['x','y','z'].find(a=>Math.abs(axial[a])>.9)
    specimen.position.y=.17+size.y*scale/2
  }
  const bench=group(stage),spindle=group(bench),rails=group(bench)
  let fixture,joint
  for(const s of [-1,1]){
    box(rails,slate,s*1.796,1.025,0,.156,1.04,.28)
    box(rails,brass,s*1.796,1.332,0,.183,.14,.31)
  }
  box(rails,slate,0,1.48,0,3.76,.171,.21)
  box(rails,steel,0,1.48,.117,3.75,.057,.044)
  pod(spindle,0x2f5866,0,.65,0,.356,.478,.32)
  for(const [y,r,h,c] of [[.43,.122,.18,metal],[.28,.105,.137,dark],[.192,.085,.049,brass],[.126,.04,.113,steel],[.035,.009,.081,mint]])cyl(spindle,c,0,y,0,r,h)
  cyl(spindle,amber,0,.005,0,.032,.014)
  const tip=cyl(spindle,amber,0,.008,0,.064,.011)
  tip.name='NC cutting point'
  const processPlate=group(stage)
  let pieceView,measureFixture
  let stock,trace,cursor,path,pathKey
  function part(r,run){
    const key=[run,r.p.jaws,r.p.support,r.p.afterWeld,r.p.edgeDatum,r.key,r.L,r.W,r.thick,r.p.reverse,r.p.spec,r.holes,r.outline].join('-')
    if(pathKey===key)return
    pathKey=key
    for(const item of [stock,trace,cursor])if(item){bench.remove(item);item.geometry.dispose();item.material.dispose()}
    const blank=plateBlank(r),{geometry,xy,h}=blank
    fixture.fit(blank,r.p.edgeDatum,r.p)
    stock=obj(bench,geometry,partMaterial(r.part),0,.526,0)
    stock.name='Selected drawing';stock.rotation.x=-Math.PI/2;stock.scale.setScalar(blank.k)
    trace=cursor=path=null
    if(!run){
      joint??=trialJoint(bench,finishes)
      joint.fit(blank,fixture.jaws)
      measureFixture=measureStock(stock,{...r,holes:r.row.holes})
      return
    }
    const pts=(r.segments||cutSegments(r)).flatMap(seg=>seg.points.map(pt=>{
      const [x,y]=xy(pt)
      return new T.Vector3(x,.54+h,-y)
    }))
    path=new T.CurvePath()
    pts.slice(1).forEach((p,i)=>path.add(new T.LineCurve3(pts[i],p)))
    const points=Array.from({length:421},(_,i)=>path.getPoint(i/420))
    const makePath=c=>new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:c}))
    trace=makePath(0x6debd1);cursor=makePath(0xffbb5a);cursor.position.y=.002;bench.add(trace,cursor)
  }
  const cell=group(stage),stand=group(cell,0,.1,0),original=tool.parent
  stand.scale.setScalar(1.15)
  pod(cell,slate,0,.045,0,4,.081,2.33)
  const barrier=box(stand,brass,0,.504,.47,.184,.22,.29)
  barrier.name='Torch clearance stop'
  const track=group(stand)
  for(let j=0;j<55;j++)cyl(track,mint,(j-27)*.05,.41,.47,.012,.014)
  const line=group(stage)
  let machines
  const forecast=group(stage),bars=[]
  for(let i=0;i<7;i++){
    const x=(i-3)*.604
    pod(forecast,slate,x,.083,0,.566,.156,.96)
    const bar=box(forecast,0x339787,x,.2,0,.39,1,.53)
    const cap=box(forecast,mint,x,.7,0,.39,.024,.53)
    cap.name='Daily output '+i
    bars.push({bar,cap})
  }
  let ncCell
  function machine(){
    return ncCell??=ncMachine(stage,{group,box,cyl,pod,compact,finishes})
  }
  function previewMachine(nc,time){
    const cell=machine()
    cell.update(nc,time,false)
    return cell.root
  }
  let last=''
  function update(work,time){
    const mode=work?.mode||'',r=work?.r
    backdrop.visible=!!(work?.process||work?.nc)
    if(work?.nc)machine()
    ncCell?.update(work?.nc,time,work?.topView)
    base.visible=!backdrop.visible
    const drawing=(mode==='review'||mode==='supply')&&(work.drawing||r.part)
    displayPart(r,drawing)
    const key=mode+(r?.key||'')+(drawing?.id||'')
    if(key!==last){
      resetProducts()
      if(tool.parent!==original)original.add(tool)
      stage.visible=!!mode
      sample.visible=!!drawing
      products.visible=!drawing&&['design','bom','portfolio','review','supply'].includes(mode)
      processPlate.visible=mode==='process'
      bench.visible=mode==='fixture'||mode==='program'
      line.visible=mode==='line'||mode==='route';cell.visible=mode==='robot';forecast.visible=mode==='forecast'
      if(products.visible)arrange(r,mode==='portfolio'||mode==='review')
      if(cell.visible)stand.add(tool)
      last=key
    }
    if(!mode)return
    const {p}=r
    const plan=work.process
    const mix=plan&&work.playback?.index===plan.steps.indexOf(plan.op)?work.playback.mix:1
    const fitting=!!plan&&mode==='fixture'
    const releasing=plan?.op.id==='check'&&r.source===0&&mix<.51
    bench.visible=mode==='fixture'||mode==='program'||releasing
    plinth.visible=sample.visible
    if(sample.visible){
      sample.rotation.y=work.process?-.16:-.16+.12*Math.sin(time*.42)
      if(plan&&r.source===3&&specimen){
        blankView??=machiningStock(sample,specimen,r.part)
        blankView.update(plan,mix,!!plan.activeIssue)
      }
    }
    if(products.visible){
      const multi=mode==='portfolio'||mode==='review'
      lamps.forEach((o,i)=>{o.visible=multi;o.material=i===r.model?mint:material(slate)})
      for(const child of products.children)if(child.isMesh&&!lamps.includes(child)&&!phases.includes(child))child.visible=multi
      const steps=needed(p)
      phases.forEach((o,j)=>{o.visible=mode==='review'&&steps.includes(j);o.material=done(p,j)?mint:!dependencies(p,j).length?amber:material(slate)})
      turns.forEach((o,i)=>{
        if(!o.visible)return
        fleet[i].stand.visible=true
        o.rotation.y=-.29+Math.sin(time*.32)*.45
        const offset=markers[i].clone().applyAxisAngle(new T.Vector3(0,1,0),o.rotation.y)
        o.position.x=(multi?(i-1)*1.48:0)-offset.x
        o.position.z=-offset.z
        const {stand:mount,lift,scale}=fleet[i]
        lift.position.y=!multi&&work.split?.32/scale:0
        if(i!==r.model)return
        cage.visible=!multi&&mode!=='design'
        if(cage.visible){
          const item=r.model?lift:mount.getObjectByName(ids[work.part??r.index])
          if(!item){cage.visible=false;return}
          item.updateWorldMatrix(true,true)
          const b=new T.Box3().setFromObject(item)
          b.getSize(cage.scale).addScalar(.07)
          b.getCenter(cage.position).sub(stage.position)
        }
      })
    }
    if(processPlate.visible){
      pieceView??=processSpecimen(processPlate,{group,obj,compact,cyl,metal,contact})
      pieceView.update(work,mix)

    }
    if(bench.visible){
      fixture??=toolingTable(bench,finishes,compact,contact)
      const run=mode==='program',u=work.u
      part(plan?.op.id==='fixture'&&p.afterWeld?plan.drawing:r,run)
      rails.visible=spindle.visible=run
      if(run){
        cursor.geometry.setDrawRange(0,Math.ceil(421*u))
        spindle.position.copy(path.getPoint(u))
        rails.position.z=spindle.position.z-.298
      }
      fixture.guides.visible=!run
      stock.visible=!releasing
      // The plate stays centred while the jig comes up under it. Showing or
      // reversing a transition never edits the requested clamp state.
      const lift=fitting?T.MathUtils.smoothstep(mix,0,.47):releasing?1-T.MathUtils.smoothstep(mix,.22,.51):1
      bench.position.y=plan?-.304-(1-lift)*.85:0
      stock.position.y=.526+(1-lift)*.85
      joint?.show(fitting,p.paired,stock.position.y-.526)
      if(!run){
        const opening=fitting&&mix<1?1-T.MathUtils.smoothstep(mix,.47,.97):releasing?T.MathUtils.smoothstep(mix,0,.23):null
        fixture.move(p.clamped,time,work.reduced||!work.motion,p.clamped?opening:1,work.setup?work:null)
      }
    }
    if(cell.visible){
      const offset=Math.min(...[0,1,2,3].map(i=>clampShift(p,i)))
      barrier.position.x=offset*.003
      const height=torchLift(p.safe,work.u)
      weld(work.u,height)
      barrier.material=p.safe?brassMaterial:red
      track.children.forEach((o,j)=>{o.position.y=.412+torchLift(p.safe,j/54);o.material=p.safe?mint:red})
    }
    if(line.visible){
      machines??=processLine(line,finishes,compact,contact,new T.MeshStandardMaterial(palette?.bodyPaint||{color:0xf6b817}))
      machines.update(work,time)
    }
    if(forecast.visible){
      const values=work.output,peak=Math.max(...values,1)
      bars.forEach(({bar,cap},j)=>{
        const h=Math.max(.025,values[j]*2/peak)
        bar.scale.y=h;bar.position.y=.17+h/2;cap.position.y=.18+h;cap.material=j===work.day?amber:mint
      })
    }
  }
  const brassMaterial=barrier.material
  // Cache one local point per drawing. The turntable and lift continue to
  // move, so project its world position after the renderer updates matrices.
  const local=new T.Vector3(),screen=new T.Vector3()
  let unit=null
  function projectDrawing(work,tag,cam,w,h,limit){
    const key=ids[work.r.index]
    const item=unit?.name===key?unit:fleet[0].stand.getObjectByName(key)
    if(!item||!tag.offsetWidth){tag.style.visibility='hidden';return}
    if(unit!==item){
      unit=item
      new T.Box3().setFromObject(unit).getCenter(local)
      unit.worldToLocal(local)
    }
    screen.copy(local).applyMatrix4(unit.matrixWorld).project(cam)
    const x=(1+screen.x)*w*.5,y=(1-screen.y)*h*.5
    const width=tag.offsetWidth,height=tag.offsetHeight
    const left=Math.max(18,x-width-Math.min(w*.093,140))
    const top=T.MathUtils.clamp(y-height/2,left<350?98:24,h-144-height)
    const dx=x-left-width,dy=y-top-height/2
    if(dx<20||y<8||y>h-16||x>limit-10||Math.abs(screen.z)>1){
      tag.style.visibility='hidden';return
    }
    tag.style.visibility='visible'
    tag.style.transform='translate3d('+left+'px,'+top+'px,0)'
    const leader=tag.lastElementChild
    leader.style.width=Math.hypot(dx,dy)+'px'
    leader.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
  }
  // Raycast only on a completed click. Empty space and orbit gestures must not
  // sign a task, switch departments or alter an operator's trial settings.
  function pick(work,ray){
    const {mode,r}=work
    if(work.nc)return ncCell?.pick(ray,work.nc)??-1
    function hit(groups){
      const visible=groups.filter(item=>item.visible)
      for(const {object} of ray.intersectObjects(visible,true)){
        for(let o=object;o&&o.visible;o=o.parent){
          const index=groups.indexOf(o)
          if(index!==-1)return index
        }
      }
      return -1
    }
    if(mode==='route'||mode==='line'){
      const {bays,secondCell}=machines
      const i=hit([...bays.map(o=>o.bay),secondCell])
      return i===bays.length?2:i
    }
    if(mode==='portfolio'){
      const i=hit([...turns,...lamps])
      return i<0?-1:i%turns.length
    }
    if(mode==='forecast'){
      const i=hit(bars.flatMap(o=>[o.bar,o.cap]))
      return Math.floor(i/2)
    }
    if(mode==='robot')return hit([barrier])
    if(mode==='fixture')return hit(fixture.jaws.map(o=>o.jaw))
    if(mode==='program'&&r.segments){
      const pt=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-spindle.getWorldPosition(new T.Vector3()).y),new T.Vector3())
      if(!pt)return -1
      bench.worldToLocal(pt)
      const scale=stockScale(r),turned=r.W>r.L
      const x=(turned?pt.z:pt.x)/scale+r.L/2,y=(turned?pt.x:-pt.z)/scale+r.W/2
      const bore=r.holes.findIndex(([a,b,rad])=>Math.hypot(a-x,b-y)<=rad+.038/scale)
      if(bore>=0)return bore
      if(ray.intersectObject(stock).length)return r.segments.length-1
    }
    return -1
  }
  const target=new T.Vector3()
  function annotate(work,cam,w,h,limit){
    const {tag,mode,r}=work
    if(!tag)return
    const svg=tag.firstElementChild,card=tag.lastElementChild
    const dot=svg.lastElementChild,leader=svg.firstElementChild
    const small=w<=760
    if(mode==='program')spindle.getWorldPosition(target)
    else if(mode==='fixture')fixture.jaws[2].swing.getWorldPosition(target)
    else if(mode==='robot')barrier.getWorldPosition(target)
    else if(mode==='route'||mode==='line')machines.bays[stationOf(r,work.station)].status.getWorldPosition(target)
    else if(mode==='forecast')bars[work.day??0].cap.getWorldPosition(target)
    else if(sample.visible&&specimen)specimen.getWorldPosition(target)
    else if(mode==='supply'&&cage.visible)cage.getWorldPosition(target)
    else lamps[r.model].getWorldPosition(target)
    target.project(cam)
    const x=Math.round(w*(1+target.x)/2),y=Math.round(h*(1-target.y)/2)
    limit=small?w:limit
    const ch=card.offsetHeight,cw=card.offsetWidth
    const right=limit-(small?12:Math.max(20,limit*.055))
    const left=right-cw,top=small?10:Math.max(17,h*.098)
    if(Math.abs(target.z)>1||x<0||x>=limit||y<0||y>=h||left<10){
      tag.style.visibility='hidden';return
    }
    const ex=left+cw*.54,ey=top+ch
    tag.style.visibility='visible'
    card.style.transform='translate3d('+left+'px,'+top+'px,0)'
    leader.setAttribute('d','M'+ex+' '+ey+'V'+(ey+Math.max(0,Math.min(30,(y-ey)*.16)))+'L'+x+' '+y)
    dot.setAttribute('cx',x);dot.setAttribute('cy',y)
  }
  function annotateProcess(work,cam,w,h){
    if(work.r.source===3)return blankView?.annotate(work.marks,cam,w,h)
    const mark=work.mode==='fixture'?measureFixture:pieceView?.annotate
    mark?.(work.marks,cam,w,h,w,1,work.process.showHoles)
  }
  return {update,stage,previewMachine,projectDrawing,annotate,annotateProcess,pick,annotateNc:(...args)=>ncCell?.annotate(...args),
    collectNcMaterials:set=>ncCell?.collectMaterials(set)}
}
