import {plantRequest,packageCut,mixedLayout,dispatchCut,recordSheet} from '../src/rig/mixedCut.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
import {projectOf,chooseJob,done,signProject,studyProject,returnProject,acceptProject,needed,jobList} from '../src/rig/engineeringProjects.js'
import {processInbox,processPreview,teamQueue,teamJob,teamStudy,submitTeam,cutSegments,cuttingStep,stationOf,torchLift,portfolio,teamModes} from '../src/rig/departmentTasks.js'
import {defaults} from '../src/rig/simulation.js'
import {plateBook} from '../src/rig/partBook.js'
import {options} from '../src/rig/horizon.js'
const approve=(e,...steps)=>steps.reduce((prev,k)=>signProject(prev,k),e)
test('Team inboxes respect purchasing, subcontract and parallel jobs across the three machines',()=>{
  for(let model=0;model<3;model++){
    let e=chooseJob({},model,0)
    for(const k of [1,2,3,4]){
      assert.equal(teamQueue(e,model,k).ready.length,0)
      assert.equal(teamQueue(e,model,k).pending.length,k===4?jobList(model).length:model?2:4)
    }
    e=approve(e,0)
    assert.equal(teamQueue(e,model,1).ready[0].job,0)
    const sub=submitTeam(e,{model,job:0,draft:{source:1}},1)
    assert.equal(teamQueue(sub,model,4).ready[0].job,0)
    for(const k of [2,3]){
      assert.equal(teamQueue(sub,model,k).rows.some(p=>p.job===0),false)
      assert.equal(teamJob(sub,model,k,0).job,1)
      assert.equal(teamQueue(approve(e,1),model,k).ready[0].job,0)
    }
    const purchased=approve(chooseJob(e,model,jobList(model).length-1),0)
    assert.equal(teamQueue(purchased,model,4).ready.length,1)
  }
})
test('The process inbox keeps the same local job numbers distinct across three products and statuses',()=>{
  let e=approve(chooseJob({},0,0),0,1)
  e=approve(chooseJob(e,1,0),0)
  e=returnProject(approve(chooseJob(e,2,0),0,1),1)
  e=approve(chooseJob(e,1,2),0) // Purchased component, outside Process & Tooling.
  const {queue,records}=processInbox(e)
  assert.equal(records.size,8)
  assert.equal(queue.rows.length,8)
  assert.deepEqual(queue.returned.map(p=>p.model),[2])
  assert.deepEqual(queue.ready.map(p=>p.model),[1])
  assert.deepEqual(queue.signed.map(p=>p.model),[0])
  assert.equal(queue.pending.length,5)
  const preview=key=>processPreview({queue,records},e,0,key)
  assert.equal(preview().part.id,'EX-M-ST04')
  for(const [key,id] of [['RD-1','SF-SG'],['EX-S-1','EX-S-BM06'],['EX-M-1','EX-M-ST04']]){
    const r=preview(key)
    assert.equal(r.part.id,id)
    assert.equal(teamStudy(e,defaults,1,r.p).part.id,id)
  }
  assert.equal(projectOf(e).job,2)
})
test('Team edits stay local until a valid submission and preserve the parallel verification and plant copy',()=>{
  const start={...chooseJob({},0,0),assignment:{model:0,job:0}}
  const review={model:2,job:1,draft:{paired:true,clamped:false}}
  const view=teamStudy(start,defaults,1,review)
  assert.equal(view.p.clamped,false)
  assert.equal(view.p.paired,true)
  assert.equal(submitTeam(start,review,1),start)
  assert.equal(projectOf(start,2,1).paired,false)
  const e=approve(chooseJob(start,2,1),0)
  assert.equal(submitTeam(e,review,1),e)
  const approved=submitTeam(e,{...review,draft:{paired:true}},1)
  assert.deepEqual(approved.assignment,{model:2,job:1})
  assert.equal(submitTeam(approved,{...review,draft:{rapid:true}},2),approved)
  assert.equal(submitTeam(approved,{...review,draft:{safe:false}},3),approved)
  const ready=approve(approved,2,3)
  const sent=submitTeam(ready,review,4)
  assert.equal(portfolio(sent,2).issued,1)
  const accepted=acceptProject(sent,'EX-M-2')
  assert.equal(portfolio(accepted,2).accepted,1)
  const revised=submitTeam(accepted,{...review,draft:{parallel:true}},3)
  assert.equal(projectOf(revised).version,2)
  assert.equal(done(projectOf(revised),2),true)
  assert.equal(done(projectOf(revised),4),false)
  assert.equal(revised.inbox['EX-M-2'].version,1)
  assert.equal(portfolio(revised,2).accepted,0)
  assert.equal(portfolio(returnProject(ready,3),2).returned,1)
})
test('Program seeks match actual contours for all presets and the avoidance move clears the clamp width',()=>{
  for(let m=0;m<3;m++)for(const [j] of jobList(m).entries())for(const reverse of [false,true]){
    const r=studyProject({...projectOf({},m,j),reverse})
    if(!r.row)continue
    const segments=cutSegments(r)
    assert.equal(segments.length,r.holes.length+1)
    assert.equal(segments.at(-1).end,1)
    for(const [i,segment] of segments.entries()){
      assert.equal(cuttingStep(segments,segment.seek),i)
      assert.deepEqual(segment.points[0].map(Math.round),segment.points.at(-1).map(Math.round))
      assert.deepEqual(segment.hole,r.holes[i])
    }
    assert.equal(stationOf(r,null),r.bottleneck)
  }
  for(let i=0;i<=100;i++){
    const u=i/100
    if(Math.abs((u*2-1)*1.36)<.13)assert.ok(.408+torchLift(true,u)>.614)
    assert.equal(torchLift(false,u),0)
  }
})
test('Four department desks and inline tasks render in both languages for every applicable drawing and workspace',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {EngineeringFloor}=await server.ssrLoadModule('/src/rig/EngineeringFloor.jsx')
  const plates=plateBook(defaults)
  for(const section of [1,2,3,4]){
    const ctx={s:{lab:{section,browse:null},p:defaults,plates},engineering:{width:600},tr:s=>s.split('|')[0]}
    const draw=()=>renderToStaticMarkup(createElement(EngineeringFloor,{ctx}))
    const desk=draw()
    if(section===1){
      assert.doesNotMatch(desk,/产品系列/)
      assert.match(desk,/rdModelView.*工艺与工装工作台.*工艺流程与成果.*工程任务<small>0.*工艺示例 · 待设计签发<small>8/)
      assert.match(desk,/旋挖钻机 · SF-SG.*小型挖掘机 · EX-S-BM06.*中型挖掘机 · EX-M-ST04/)
    }else if(section===2){
      assert.doesNotMatch(desk,/产品系列|钻机原图/)
      assert.match(desk,/单图排样.*示例图纸<small>8/)
      assert.doesNotMatch(desk,/待本部门处理|niBatch/)
      assert.match(desk,/旋挖钻机 · SF-SG.*小型挖掘机 · EX-S-BM06.*中型挖掘机 · EX-M-ST04/)
    }else if(section===3){
      assert.doesNotMatch(desk,/产品系列/)
      assert.match(desk,/rdModelView.*自动化工程工作台.*WA-01.*仿真验证与交付.*图纸验证 · 工程任务/)
      assert.match(desk,/旋挖钻机 · SF-SG.*小型挖掘机 · EX-S-BM06.*中型挖掘机 · EX-M-ST04/)
    }else{
      assert.doesNotMatch(desk,/产品系列/)
      assert.match(desk,/项目管理工作台.*中型挖掘机产品升级.*部门任务/)
    }
    ctx.s.lab.tool=teamModes[section][0]
    if(section!==4){
      assert.match(draw(),/仅预览，需先完成/)
      assert.doesNotMatch(draw(),/class="rdIssue"/)
    }
  }
  for(const en of [false,true])for(const model of [0,1,2])for(const [job] of jobList(model).entries()){
    const base=chooseJob({width:600},model,job)
    const engineering=approve(base,0)
    const p=projectOf(engineering)
    for(const section of needed(p).filter(Boolean))for(const tool of teamModes[section]){
      if(tool==='forecast'&&(model||job)||tool==='portfolio'&&job)continue
      for(const inline of [false,true]){
        if(inline&&['portfolio','forecast'].includes(tool))continue
        const lab={section,tool,review:{model,job,inline}}
        const ctx={s:{en,lab,p:defaults,plates,applied:defaults,appliedOption:options},engineering,tr:s=>s.split('|')[+en]}
        const html=renderToStaticMarkup(createElement(EngineeringFloor,{ctx}))
        if(section>2){
          assert.match(html,/teamStudy/)
          assert.match(html,/teamMarker/)
        }
        assert.doesNotMatch(html,/NaN|Infinity|undefined|rdRoute|dpExpand/)
        if(section===1){
          assert.match(html,/processWorld.*engCanvas.*pwLeft.*pwParts.*pwCenter.*rdPlateMarks.*pwRail.*pwRight.*pwModes.*pwApproval/)
          assert.doesNotMatch(html,/pwSteps|pwPlay|演示工序|重新演示/)
          assert.doesNotMatch(html,/rdModelView|teamDrawing|rdPickTask|engPanel|rdPanelNav|teamMarker|teamRoute|teamCode/)
          assert.match(html,tool==='route'?/pwNumber.*pwResult/:/定位基准|Locating datums/)
          assert.ok(html.includes(en?'Back to Process &amp; Tooling':'返回工艺工装部'))
          assert.equal(html.split('class="productBack"').length,2)
        }else if(section===2){
          assert.match(html,/ncWorld.*engCanvas.*ncTree.*ncBar.*pwRight.*pwModes.*ncMap.*pwApproval/)
          assert.doesNotMatch(html,/teamStudy|teamMarker|rdPanelNav|rdPickTask|teamDrawing|engPanel|rdModelView/)
          assert.ok(html.includes(en?'Back to Nesting &amp; Cutting':'返回套料编程部'))
          ctx.s.lab.review.tab='code'
          const program=renderToStaticMarkup(createElement(EngineeringFloor,{ctx}))
          assert.match(program,/ncBlocks.*N010.*G00/)
          assert.doesNotMatch(program,/NaN|Infinity|undefined/)
          if(en)assert.doesNotMatch(program,/[一-鿿]/)
        }else if(inline){
          assert.match(html,/rdInspectOpen/)
          assert.doesNotMatch(html,/rdPanelNav/)
        }else assert.match(html,/rdPanelNav/)
        if(en)assert.doesNotMatch(html,/[一-鿿]/)
        if(section===4&&p.source===2)assert.doesNotMatch(html,/工艺确认|验证机器人路径|NC check/)
      }
    }
  }
})

test('Every process drawing locates four clamp feet on stock, with a weld run clear of bores',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {clampSites,plateBlank}=await server.ssrLoadModule('/src/rig/processTooling.js')
  const {weldRun}=await server.ssrLoadModule('/src/rig/processLine.js')
  let seen=0
  for(const m of [0,1,2])for(const p of teamQueue({},m,1).rows){
    const r=studyProject(p)
    const {geometry,coords,bores}=plateBlank(r)
    geometry.computeBoundingBox()
    assert.ok(Math.abs(geometry.boundingBox.max.z-r.thick)<.001)
    assert.ok(geometry.attributes.finish&&geometry.attributes.color)
    const sites=clampSites(coords,bores)
    assert.equal(sites.length,4)
    function onPlate(x,z,gap){
      const inside=coords.reduce((hit,[ax,ay],i)=>{
        const [bx,by]=coords[(i+1)%coords.length]
        return (ay>-z)!==(by>-z)&&x<ax+(-z-ay)*(bx-ax)/(by-ay)?!hit:hit
      },false)
      assert.ok(inside,r.part.id+' point off profile '+x+','+z)
      for(const [a,b,rad] of bores)assert.ok(Math.hypot(a-x,b-z)>rad+gap,r.part.id+' bore interference')
    }
    for(const {x,z,yaw} of sites){
      assert.ok(Math.abs(x)<1.76&&Math.abs(z)<1.075)
      onPlate(x-.252*Math.sin(yaw),z-.252*Math.cos(yaw),.053)
    }
    const scale=Math.min(.396/Math.max(...coords.map(([x])=>Math.abs(x)*2)),.294/Math.max(...coords.map(([,y])=>Math.abs(y)*2)))
    const seam=weldRun(coords,bores,scale)
    assert.ok(seam.length>.09)
    for(let j=-8;j<=8;j++)onPlate((seam.x+seam.length*j/16)/scale,seam.z/scale,.01/scale)
    geometry.dispose()
    seen++
  }
  assert.equal(seen,8)
})

test('Process allowance flows to NC stock only on signature, with valid pilot tolerance and fixed drawing centres',async()=>{
  const {processPlan}=await import('../src/rig/processPlan.js')
  for(const model of [0,1,2])for(const {job} of teamQueue({},model,1).rows){
    const e=approve(chooseJob({},model,job),0)
    const base=studyProject(projectOf(e))
    const review={model,job,draft:{allowance:1.25,roughTol:.2,edgeDatum:true,margin:10}}
    const plan=processPlan(teamStudy(e,defaults,1,review),{op:'rough'})
    assert.equal(plan.op.id,'rough')
    const fail=submitTeam(e,{model,job,draft:{allowance:.25,roughTol:.6}},1)
    assert.equal(fail,e)
    const signed=submitTeam(e,review,1)
    const nc=teamStudy(signed,defaults,2,{model,job})
    assert.ok(done(projectOf(signed),1))
    assert.deepEqual(studyProject(projectOf(signed)).holes,base.holes)
    assert.deepEqual(nc.holes,plan.pilot)
    assert.deepEqual(nc.segments.slice(0,-1).map(seg=>seg.hole),base.holes.map(([x,y,a])=>[x,y,a-1.25]))
    assert.equal(projectOf(signed).edgeDatum,true)
    assert.equal(projectOf(signed).margin,10)
  }
})

test('Every eligible drawing is listed once and generates finite 3D geometry in its process preview',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {processCatalog,referenceStudy}=await import('../src/rig/processCatalog.js')
  const {processPlan}=await import('../src/rig/processPlan.js')
  const {plateBlank,clampSites}=await server.ssrLoadModule('/src/rig/processTooling.js')
  const {shapeOf}=await server.ssrLoadModule('/src/rig/partView.js')
  const {drawingGeometry}=await server.ssrLoadModule('/src/rig/excavatorView.js')
  const {assemblyPalette}=await server.ssrLoadModule('/src/rig/productFinish.js')
  const palette=assemblyPalette()
  for(const model of [0,1,2]){
    const records=new Map(teamQueue({},model,1).rows.map(p=>[p.job,studyProject(p)]))
    const all=processCatalog(model,defaults,records)
    assert.equal(new Set(all.map(p=>p.part.id)).size,all.length)
    assert.ok(all.length>=70)
    for(const item of all){
      const r=item.reference?referenceStudy({reference:item.part,model},defaults):item
      const plan=processPlan(r)
      assert.notEqual(r.source,2)
      let geo
      if(r.row){
        const blank=plateBlank(plan.drawing)
        const sites=clampSites(blank.coords,blank.bores)
        assert.equal(sites.length,4)
        assert.ok(sites.every(o=>o&&Number.isFinite(o.x)&&Number.isFinite(o.z)))
        geo=blank.geometry
      }else{
        assert.equal(plan.machined.dims[0],r.part.dims[0]+2)
        geo=model?drawingGeometry(plan.machined,palette):shapeOf(plan.machined,palette)
      }
      assert.ok(geo.attributes.position.array.every(Number.isFinite),item.part.id)
      geo.dispose()
    }
  }
})

test('Editable inspection and semi-finish plans validate all three families and only send pilot sizes to NC',async()=>{
  const {processPlan,processRoute}=await import('../src/rig/processPlan.js')
  const {processCard,processAudit}=await import('../src/rig/processReview.js')
  for(const model of [0,1,2])for(const {job} of teamQueue({},model,1).rows){
    const e=approve(chooseJob({},model,job),0)
    const study=draft=>teamStudy(e,defaults,1,{model,job,draft})
    const start=study({})
    const draft={semi:true,semiPercent:50,gateAfter:'semi',gateMethod:1}
    const r=study(draft)
    const plan=processPlan(r,{op:'gate'})
    const card=processCard(r,plan,text=>text.split('|')[0])
    assert.deepEqual(processRoute(r).map(o=>o.id),['stock','profile','semi','gate','finish','fixture','check'])
    assert.deepEqual(plan.drawing.holes,plan.semiHoles)
    assert.equal(card.rows.length,7)
    assert.ok(card.seconds>processCard(start,processPlan(start),text=>text.split('|')[0]).seconds)
    assert.ok(processAudit(r,plan).every(check=>!check.issue))
    const bad={...draft,roughTol:.8,allowance:.5}
    assert.equal(submitTeam(e,{model,job,draft:bad},1),e)
    const signed=submitTeam(e,{model,job,draft},1)
    assert.ok(done(projectOf(signed),1))
    assert.equal(projectOf(signed).gateAfter,'semi')
    assert.deepEqual(teamStudy(signed,defaults,2,{model,job}).holes,plan.pilot)
    assert.deepEqual(studyProject(projectOf(signed)).holes,start.holes)
    assert.deepEqual(processRoute(study({...draft,source:1})).map(o=>o.id),['contract','receive'])
  }
})

test('Nesting intake reflects the actual batch, shows review work separately and follows plant dispatch',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {EngineeringFloor}=await server.ssrLoadModule('/src/rig/EngineeringFloor.jsx')
  const engineering=approve(chooseJob({width:600},2,0),0,1)
  const request=plantRequest(engineering,defaults,null,[1,2,3,4],2)
  const ctx={s:{lab:{section:2},p:defaults},engineering,cutRequest:request,tr:s=>s.split('|')[0]}
  const draw=()=>renderToStaticMarkup(createElement(EngineeringFloor,{ctx}))
  const before=draw()
  assert.match(before,/套料编程工作台.*1 项待处理.*CT-002.*RD-004.*已选 <b>4<.b> 单 · <b>8<.b> 件/)
  assert.doesNotMatch(before,/查看下料要求|排样预览|预计用板|niSheet|rdRole/)
  ctx.s.lab.review={drawings:true}
  assert.match(draw(),/工艺已确认 · 待校验<small>1.*中型挖掘机.*示例图纸<small>7/)
  ctx.s.lab.review=null
  engineering.cutting={request}
  assert.match(draw(),/待套料/)
  const layout=mixedLayout(request)
  engineering.cutting=packageCut(engineering.cutting,layout)
  assert.match(draw(),/CT-002 \/ R01.*待派工.*前往制造办公室派工/)
  engineering.cutting=dispatchCut(engineering.cutting)
  assert.match(draw(),/切割中.*查看下料进度/)
  for(const board of layout.boards)engineering.cutting=recordSheet(engineering.cutting,board,1)
  assert.match(draw(),/已登记.*查看进度记录/)
  assert.doesNotMatch(draw(),/进入套料编程工作台|待套料|前往制造办公室派工/)
})
