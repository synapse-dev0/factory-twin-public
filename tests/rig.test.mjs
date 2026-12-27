import {test,after} from 'node:test'
import {investigation,reviewScene,checkOrder,segmentBounds,interventions} from '../src/rig/delivery.js'
import {createFrameMeter} from '../src/rig/frames.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {defaults,layout,run,shiftLoads,activeStep,breakpoints,shift,ids,steps,stages,partStation,parts,stationPart,operation,fitTimes,fittingPart,WHOLE,duration} from '../src/rig/simulation.js'
import {paths,options,evaluateWeek,lotInfo,alternative,forecast,history,model} from '../src/rig/horizon.js'

const baseline=evaluateWeek(defaults,options), sample=investigation(baseline,options,defaults)
const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
after(()=>server.close())
const binary=readFileSync('public/rig/mast.glb')
const {scene}=await new GLTFLoader().parseAsync(binary.buffer.slice(binary.byteOffset,binary.byteOffset+binary.byteLength),'')
const {rigModel,cell,weldPos}=await server.ssrLoadModule('/src/rig/cells.js')
const {palette}=await server.ssrLoadModule('/src/workshop.js')
const {Desk}=await server.ssrLoadModule('/src/rig/Desk.jsx')
const {lang,App,PlaybackStats}=await server.ssrLoadModule('/src/rig/App.jsx')
const {BusinessDesk,Engineer,answer}=await server.ssrLoadModule('/src/rig/Control.jsx')
const load=T.TextureLoader.prototype.load
T.TextureLoader.prototype.load=()=>new T.Texture()
const m=palette()
T.TextureLoader.prototype.load=load
globalThis.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})}
after(()=>delete globalThis.document)
test('Blender assemblies, front panel interfaces and selected blank identity',()=>{
  for(const name of ['RotaryRig',...ids,'Fixture','Operator'])assert.ok(scene.getObjectByName(name),name)
  const rig=rigModel(scene,true)
  for(const length of [4800,5500,4400,5000,4800]){
    const p={...defaults,length,slot:3}
    rig.sync(p,layout(p),4,0,null)
    rig.root.updateMatrixWorld(true)
    const b=new T.Box3().setFromObject(rig.sideplate)
    assert.ok(Math.abs(b.min.y-5.65)<.0001)
    assert.ok(Math.abs(b.max.y-b.min.y-length/1000)<.0001)
    assert.ok(Math.abs(b.max.z-b.min.z-.016)<.0001)
    assert.equal(rig.sideplate.userData.id,'SP-02')
    assert.ok(Math.abs(rig.units[5].position.y-(length-4800)/1000)<.00001)
    rig.sync(p,layout(p),4,1,null)
    assert.ok(rig.sideplate.position.z>2)
    assert.ok(!rig.units[9].visible)
  }
  assert.equal(weldPos.length,10)
  assert.equal(weldPos.filter(([x,z])=>z< -65).length,2)
})
test('Engineering yellow stays on product paint and leaves the welding fixture independent',async()=>{
  const {assemblyPalette}=await server.ssrLoadModule('/src/rig/productFinish.js')
  const colour=0xf6b817
  const rig=scene.getObjectByName('RotaryRig')
  assert.equal(assemblyPalette().bodyPaint.color.getHex(),colour)
  assert.equal(assemblyPalette(rig).bodyPaint.color.getHex(),colour)
  const painted=new Set()
  rig.traverse(o=>{
    if(!o.isMesh)return
    assert.notEqual(o.material.name,'Vermilion')
    if(o.material.name==='BodyPaint'){
      assert.equal(o.material.color.getHex(),colour)
      painted.add(o.parent.name)
    }
  })
  for(const module of ids.slice(1,9))assert.ok(painted.has(module),module)
  const fixture=scene.getObjectByName('Fixture_Vermilion')
  assert.notEqual(fixture.material.color.getHex(),colour)
  const model=rigModel(scene,true),line=model.lineRig()
  line.sync(defaults,layout(defaults),-1,0,1)
  assert.equal(line.sideplate.material.color.getHex(),colour)
  for(const key of ['frame','porcelain','safety','glass','steel','rubber']){
    assert.notEqual(line.palette[key].color.getHex(),colour,key)
  }
})
test('Design and assembly use identical base colours, including after hologram, selection and plate edits',()=>{
  const line=rigModel(scene,false),design=rigModel(scene,true)
  for(const length of [4800,5150]){
    const p={...defaults,length},plan=layout(p)
    line.sync(p,plan,-1,0,1)
    design.sync(p,plan,4,.61,null,true,true)
    for(const [selected,t] of [[-1,0],[1,1],[4,1],[7,.6]]){
      design.sync(p,plan,selected,t,null,false,true,0)
      for(const [i,unit] of line.units.entries()){
        const expected=[],actual=[]
        unit.traverse(o=>{if(o.isMesh)expected.push(o.material.color.toArray())})
        design.units[i].traverse(o=>{if(o.isMesh)actual.push(o.material.color.toArray())})
        assert.deepEqual(actual,expected,unit.name)
      }
      assert.ok(design.sideplate.material.color.equals(line.palette.bodyPaint.color))
    }
  }
})
test('Installed fittings keep their drawing datum on both rigs, fade with their parent and clear the Kelly bore',()=>{
  const plan=layout(defaults),line=rigModel(scene,false),model=rigModel(scene,true)
  const fittings=u=>u.children.filter(o=>o.userData.hardware)
  assert.ok(scene.getObjectByName('House').children.some(o=>o.material.name==='Tempered'))
  assert.ok(!line.units[1].children.some(o=>o.material.name==='Tempered'))
  line.sync(defaults,plan,-1,0,1)
  model.sync(defaults,plan,-1,0,null,false,true,0)
  for(const [i,unit] of line.units.entries()){
    const lineParts=fittings(unit),designParts=fittings(model.units[i])
    if(i!==9)assert.ok(lineParts.length>0,unit.name)
    assert.equal(lineParts.length,designParts.length)
    assert.equal(new Set(lineParts.map(o=>o.material.name)).size,lineParts.length)
    for(const [j,o] of lineParts.entries()){
      const other=designParts[j]
      assert.equal(other.userData.index,i)
      assert.ok(other.geometry.attributes.position.array.every(Number.isFinite))
      assert.deepEqual(o.geometry.attributes.position.array,other.geometry.attributes.position.array)
      assert.equal(other.material.opacity,o.userData.glass?.48:1)
    }
  }
  const head=line.units[7]
  line.root.updateMatrixWorld(true)
  const probe=new T.Raycaster(new T.Vector3(4.263,9,0),new T.Vector3(0,-1,0))
  assert.equal(probe.intersectObject(head).length,0)
  probe.ray.origin.x+=.32
  assert.ok(probe.intersectObject(head).length>0)
  const fade=ids.map((_,i)=>i===7?1:.14)
  model.sync(defaults,plan,7,1,null,false,true,0,fade)
  for(const i of [0,1,2,7,8])for(const o of fittings(model.units[i])){
    assert.equal(o.material.opacity,fade[i]*(o.userData.glass?.48:1))
    assert.equal(o.material.depthWrite,i===7)
  }
  line.sync(defaults,plan,-1,0,fitTimes[7]-.01)
  assert.ok(!head.visible)
  line.sync(defaults,plan,-1,0,1)
  assert.ok(head.visible&&head.position.length()<.00001)
})
test('A change to the line paint propagates to coating, shells, exploded and isolated parts',async()=>{
  const {partView}=await server.ssrLoadModule('/src/rig/partView.js')
  const custom=scene.clone(true)
  const changed=new T.Color(0x984327)
  custom.getObjectByName('RotaryRig').traverse(o=>{
    if(o.material?.name==='BodyPaint'){
      o.material=o.material.clone()
      o.material.color.copy(changed)
    }
  })
  const model=rigModel(custom,true),plan=layout(defaults)
  model.sync(defaults,plan,1,1,null,false,true,0)
  assert.ok(model.sideplate.material.color.equals(changed))
  const station=cell(4,new T.Group(),m,custom,defaults,plan,4)
  const shader={...T.ShaderLib.standard,uniforms:{}}
  station.coatMaterial.onBeforeCompile(shader)
  assert.ok(shader.uniforms.coatTint.value.equals(changed))
  assert.match(shader.fragmentShader,/mix\(diffuseColor\.rgb,coatTint,/)
  const view=partView(new T.Group(),model.palette)
  const check=(id,kind)=>{
    const o=view.root.getObjectByName(id)
    const values=o.geometry.getAttribute('color')
    const wanted=model.palette[kind].color
    const testColor=new T.Color()
    for(let i=0;i<values.count;i++){
      testColor.fromBufferAttribute(values,i)
      if(testColor.getHex()===wanted.getHex())return
    }
    assert.fail(id+' missing '+kind)
  }
  for(const [selected,row] of [[1,'UP-03'],[2,'LK-06'],[3,'LM-SP'],[4,'MM-SP'],[5,'UM-SP'],[6,'SF-SC'],[7,'DH-02'],[8,'KB-06']]){
    const state={selected,p:defaults,drill:true,spread:1,drawing:row,occurrence:0}
    view.sync({...state,scope:0,pack:true},true)
    check(row,'bodyPaint')
    if(selected===1){
      check('UP-02','safety');check('UP-02','bodyPaint');check('UP-07','porcelain')
      check('UP-09','glass');check('UP-04','cast');check('UP-01','frame')
    }
    if(selected===7)check('DH-08','cast')
    if(selected===8)check('KB-07','cast')
    view.sync({...state,scope:2},true)
    check(row,'bodyPaint')
    const c=new T.Color()
    view.root.getObjectByName(row).getColorAt(0,c)
    assert.equal(c.getHex(),0xffffff)
  }
  assert.ok(!rigModel(scene,false).palette.bodyPaint.color.equals(changed))
})
test('A dimension edit changes stock feasibility. Hole moves affect rapids only',()=>{
  const a=layout(defaults),b=layout({...defaults,hole:170}),c=layout({...defaults,length:5000}),d=layout({...defaults,length:5000,compact:true})
  assert.equal(a.strip,1385)
  assert.deepEqual(a.cuts,b.cuts)
  assert.equal(a.yield,b.yield)
  assert.notEqual(a.single,b.single)
  assert.notEqual(a.cut,b.cut)
  assert.equal(c.balance,-15)
  assert.equal(d.balance,183)
  assert.equal(c.yield,d.yield)
  for(const length of [4400,5500])for(const gap of [10,25,80])for(const edge of [20,120])for(const compact of [true,false]){
    const l=layout({...defaults,length,gap,edge,compact})
    assert.ok(l.valid)
    for(const v of l.parts){
      assert.ok(v.left>=edge&&v.top>=edge&&v.left+v.width<=7400-edge&&v.top+v.height<=3640-edge)
    }
    assert.ok((gap+200-l.save)/Math.hypot(1,.4)>=gap-1e-8)
  }
})
test('Daily plan observes dependencies, event time, vehicle returns and resource capacities',()=>{
  for(const teams of [1,2,4])for(const fleet of [1,3]){
    const sim=run({...defaults,teams,fleet,target:24})
    for(const j of sim.jobs){
      let at=0
      for(const i of [0,1,6,2,7,3,4,5]){
        const e=j.ops[i]
        assert.equal(e.ready,at)
        assert.ok(e.start>=at&&e.end>e.start)
        at=e.end
      }
      assert.equal(j.end,at)
    }
    for(const [k,events] of sim.lines.entries()){
      const end=Array(sim.counts[k]).fill(0)
      for(const e of events){
        assert.ok(e.start>=end[e.unit]);end[e.unit]=e.end+(k===6?160:0)
      }
    }
    assert.equal(sim.output,sim.at(shift)[5].done)
    assert.equal(sim.at(Infinity)[6].done,48)
  }
  assert.equal(run(defaults).output,12)
  assert.equal(run({...defaults,teams:1}).output,6)
})
for(const [i,label] of stages.entries())test(label+' · forward, seek and replay',()=>{
  const root=new T.Group(),p={...defaults,length:5000,compact:true,hole:170,slot:3,passes:2},plan=layout(p)
  const obj=cell(i,root,m,scene,p,plan)
  function pose(u){
    obj.update(u,u*60,activeStep(i,u))
    root.updateMatrixWorld(true)
    const state=[]
    root.traverseVisible(o=>{
      assert.ok(o.matrixWorld.elements.every(Number.isFinite))
      if(o.isMesh)assert.ok(o.material?.isMaterial)
      state.push([o.name,...o.matrixWorld.elements,o.geometry?.drawRange.count])
    })
    return state
  }
  assert.equal(steps[i].length,breakpoints[i].length)
  assert.ok(obj.look.length===3&&obj.span>0&&obj.eye.length===3)
  const start=pose(0)
  for(const t of [...breakpoints[i],.45,.78,.94,1,.53,.23])pose(t)
  assert.deepEqual(pose(0),start)
  if(i===0){
    const [[x,y,r]]=plan.bores[0],p2=plan.parts[p.slot]
    pose(.126)
    assert.ok(Math.abs(obj.tool.x-(p2.x+x+r))<.00001)
    assert.ok(Math.abs(obj.tool.z-(p2.z+y))<.00001)
  }
})
test('Single shift load clips overtime and accounts for parallel resources',()=>{
  const line=[{start:0,end:shift/2},{start:shift*.75,end:shift*1.2},{start:shift+1,end:shift+8}]
  assert.deepEqual(shiftLoads({lines:[line,line,[],[],[],[],line],counts:[1,2,2,1,1,1,1]}),[75,38,0,0,0,0])
  assert.ok(shiftLoads(run(defaults)).every(value=>value>=0&&value<=100))
})
test('Bilingual controls, nesting sheet, drawing, daily table and production navigation',()=>{
  const home=renderToStaticMarkup(React.createElement(App))
  assert.match(home,/<div class="loading">.*?<p>正在加载<\/p><\/div>/s)
  assert.doesNotMatch(home,/<nav>|厂房外景|产品与工艺设计/)
  for(const entry of ['厂区总览','31 台风险','工序负荷','物料流向',...stages.map(v=>v.split('|')[0]),'点击标记进入','场景设置','镜头自动环绕','厂区车辆与行车动态','数字工程师','厂区导览','厂区鸟瞰','制造办公室']){
    assert.ok(home.includes(entry),entry)
  }
  assert.doesNotMatch(home,/<button[^>]*class="brand"/)
  assert.doesNotMatch(home,/产量时间轴|七日预计完工|暂停自动旋转与厂区动态/)
  assert.equal(home.match(/data-zone=/g).length,7)
  assert.equal(home.match(/data-tool=/g).length,7)
  assert.doesNotMatch(home,/？|自由探索|查看交付预测|交付推演|工序试算|整机工单|RD-050|reviewHud|全程导览|class="pin |<footer/)
  assert.match(home,/工程装备制造数字孪生/)
  assert.doesNotMatch(home,/中桅杆|MM-001|class="current"/)
  assert.doesNotMatch(home,/泵车|整机投影|爆炸分解|旋挖钻机交互模型|modelTitle|productZone|modelTools|class="leader"/)
  for(const en of [false,true])for(const [page,tab,selected] of [[1,0,4],[1,0,8],[2,0,4],[2,1,4]]){
    const sim=run(defaults),tr=name=>lang(name,en)
    const s={p:defaults,tab,page,selected,study:2,revision:'R01',hours:4,explode:.35,sim}
    const html=renderToStaticMarkup(React.createElement(Desk,{s,base:sim,tr}))
    assert.doesNotMatch(html,/planTabs/)
    assert.ok(html.includes(page===1?(selected===4?'Ø50':tr(stages[partStation[selected]])):tab?'<table':'SP-01'))
    if(en)assert.doesNotMatch(html,/[\u4e00-\u9fff]/)
  }
})
test('Seven-day forecast preserves kit, shift and cumulative delivery constraints across scenario switches',()=>{
  assert.deepEqual(forecast(history),model)
  assert.equal(model.hours.length,7)
  assert.ok(model.hours.every(v=>v>=0&&v<=8))
  assert.ok([model.mae,model.weekly,model.delta].every(v=>Number.isFinite(v)&&v>=0))
  const base=evaluateWeek(defaults,options)
  assert.deepEqual(base.choices.map(c=>c.output),[49,49,60,60])
  for(const o of [options,{...options,late:5},{...options,order:98}]){
    const trial=evaluateWeek(defaults,o)
    assert.equal(trial.choices[trial.best].output,Math.max(...trial.choices.map(c=>c.output)))
    for(const [i,expected] of trial.choices.entries()){
      const w=evaluateWeek(defaults,alternative(i,o))
      assert.deepEqual(w.days,expected.days)
      assert.ok(w.low<=w.output&&w.output<=w.high)
      let built=0
      for(const d of w.days){
        assert.equal(d.kits,Math.min(...d.available))
        assert.ok(d.done>=0&&d.done<=d.limit)
        assert.equal(d.assembled,built+=d.done)
        assert.ok(built<=d.kits&&d.kits<=o.order)
        assert.equal(d.waiting,d.cut-d.welded)
      }
      assert.equal(built+w.gap,o.order)
    }
  }
  assert.deepEqual(evaluateWeek(defaults,options),base)
})
test('Work orders retain lot identity and cannot reach assembly before all ten parts are available',()=>{
  const w=evaluateWeek(defaults,options)
  for(let unit=1;unit<=w.total;unit++){
    const lots=paths.map((_,part)=>lotInfo(w,unit,part,7))
    assert.equal(new Set(lots.map(l=>l.lot)).size,10)
    for(const lot of lots){
      assert.equal(lot.unit,unit)
      assert.equal(lot.finish,lots[0].finish)
      assert.ok(lot.ready<=lot.finish)
      assert.ok(lot.eta.every((t,i,a)=>!i||t>=a[i-1]))
      assert.equal(lot.state===3,unit<=w.output)
    }
  }
  const late=lotInfo(w,w.output+1,4,7)
  assert.equal(late.lot,'MM-050')
  assert.ok(late.risk)
  assert.equal(lotInfo(evaluateWeek(defaults,alternative(w.best,options)),late.unit,4,7).state,3)
})
test('Office, forecast, order trace and digital engineer share the selected scenario and language',()=>{
  const week=evaluateWeek(defaults,{...options,late:5}),unit=week.output+1
  const s={p:defaults,sim:run(defaults),option:{...options,late:5},week,unit,appliedWeek:evaluateWeek(defaults,options),
    selected:6,lots:paths.map((_,j)=>lotInfo(week,unit,j,7)),day:7,node:0,revision:'R02'}
  for(const en of [false,true]){
    const tr=name=>lang(name,en)
    const office=selected=>renderToStaticMarkup(React.createElement(BusinessDesk,{s:{...s,tab:2,selected},tr}))
    assert.doesNotMatch(office(4),/NC-23-R02|程序预览|NC preview|前往研发中心|Go to R&amp;D|engLaunch/)
    assert.ok(office(4).includes('RD-'+String(week.promise.first).padStart(3,'0')))
    assert.doesNotMatch(office(6),/NC-23-R02|中桅杆侧板|Mast plate program/)
    for(const [tab,expected] of [[2,tr(parts[6])],[3,'22'],[4,'SF-023']]){
      const html=renderToStaticMarkup(React.createElement(BusinessDesk,{s:{...s,tab},tr}))
      assert.ok(html.includes(expected))
      if(en)assert.doesNotMatch(html,/[\u4e00-\u9fff]/)
    }
    const html=renderToStaticMarkup(React.createElement(Engineer,{ctx:{s,tr}}))
    assert.ok(html.includes('22 / 60'))
    const bottleneck=answer(tr('瓶颈在哪里？|Where is the bottleneck?'),s,tr)
    assert.equal(bottleneck.unit,unit)
    assert.equal(bottleneck.selected,7)
    assert.equal(answer(tr('RD-023 滑轮架|RD-023 Sheave frame'),s,tr).selected,6)
    assert.equal(answer('RD-999',s,tr).action,undefined)
  }
})
test('Office screens follow kit, order and language without repainting on an orbit',async ctx=>{
  const {officeDisplays}=await server.ssrLoadModule('/src/rig/officeDisplays.js')
  const words=[],circles=[]
  const canvas={fillRect(){},beginPath(){},lineTo(){},moveTo(){},closePath(){},fill(){},
    fillText(t){words.push(t)},arc(...p){assert.ok(p.every(Number.isFinite));circles.push(p)}}
  ctx.mock.method(document,'createElement',()=>({getContext:()=>canvas}))
  const {maps,sync}=officeDisplays()
  const state={week:baseline,sim:run(defaults),p:defaults,unit:1,revision:'R01',en:false}
  sync(state)
  const revision=maps.schedule.map.version
  assert.ok(words.includes('七日完工预测')&&words.includes('/ 60')&&words.includes(String(baseline.output)))
  assert.equal(circles.length,0)
  assert.ok(words.includes('零件备齐')&&words.includes('工单进度'))
  assert.ok(words.includes('班组与设备调度')&&words.includes('物料准备')&&words.includes('生产计划与交付'))
  assert.ok(words.includes('缺口 '+baseline.promise.gap))
  assert.ok(words.includes(baseline.days.at(-1).kits+' / '+baseline.total))
  assert.equal(words.filter(w=>String(w).endsWith('%')).length,42)
  sync({...state,over:2})
  assert.equal(maps.schedule.map.version,revision)
  const p={...defaults,hole:171}
  words.length=0
  sync({...state,p,sim:run(p),week:evaluateWeek(p,{...options,order:44}),en:true,unit:2})
  assert.equal(maps.schedule.map.version,revision+1)
  assert.ok(words.includes('SEVEN-DAY OUTPUT')&&words.includes('/ 44'))
  assert.ok(!words.some(w=>w.includes('171 mm'))&&words.includes('KITS')&&words.includes('ORDERS')&&words.some(w=>w.includes('RD-002')))
  for(const mat of Object.values(maps)){mat.map.dispose();mat.dispose()}
})
test('Daily fleet presentation matches shared vehicle assignments and return times',async()=>{
  const {deliveries}=await import('../src/rig/simulation.js')
  for(const fleet of [1,2,4]){
    const sim=run({...defaults,fleet})
    for(let t=0;t<=shift;t+=51){
      const active=deliveries(sim,t)
      assert.equal(active.length,fleet)
      assert.ok(active.every(v=>Number.isFinite(v.x+v.z+v.heading)))
      assert.equal(active.filter(v=>v.id).length,sim.at(t)[6].busy)
    }
  }
})
test('Frame meter separates views, resizes and idle periods without fabricating a reading',()=>{
  const meter=createFrameMeter()
  const tick=(type,time)=>meter.record(type,time,1920,960)
  tick('flow',0);tick('flow',400)
  meter.pause()
  tick('flow',9500);tick('flow',9700)
  assert.deepEqual(meter.snapshot(),{})
  for(let t=9900;t<=10500;t+=200)tick('flow',t)
  assert.deepEqual(meter.snapshot().flow,{fps:5,width:1920,height:960,maxGapMs:200})
  for(let t=11000;t<=12500;t+=50)tick('entry',t)
  assert.equal(meter.snapshot().entry.fps,20)
  tick(null,13000)
  for(let i=0;i<=120;i++)meter.record('weld',30000+i*1000/30,1280,768)
  assert.equal(meter.snapshot().weld.fps,30)
  assert.equal(meter.snapshot().weld.width,1280)
  assert.equal(meter.snapshot().flow.fps,5)
})
test('Frame intervals keep genuine stalls without counting paused time',()=>{
  const meter=createFrameMeter()
  for(const t of [40,80,120,1040])meter.record('aerial',t,1200,760)
  assert.equal(meter.snapshot().aerial.maxGapMs,920)
  assert.equal(meter.snapshot().aerial.fps,3)
  meter.pause()
  for(let t=8000;t<=9000;t+=40)meter.record('aerial',t,1200,760)
  assert.equal(meter.snapshot().aerial.maxGapMs,40)
  assert.equal(meter.snapshot().aerial.fps,25)
})
test('Local rendering statistics display only measured values and preserve language',()=>{
  for(const en of [false,true]){
    const tr=label=>lang(label,en)
    const html=renderToStaticMarkup(React.createElement(PlaybackStats,{tr,stats:{entry:{fps:26.78,width:1440,height:744,maxGapMs:97}}}))
    const content=html.replaceAll('<!-- -->','')
    assert.ok(content.includes('26.8 FPS')&&content.includes('1440 × 744 px'))
    assert.ok(content.includes(en?'Max gap 97 ms':'最长间隔 97 ms'))
    assert.equal(content.split(en?'No sample':'未采样').length,4)
    if(en)assert.doesNotMatch(html,/[一-鿿]/)
  }
})
test('Plant, product and cell passes use real Three.js cameras and retained scene graphs',async ctx=>{
  const {HDRLoader}=await import('three/addons/loaders/HDRLoader.js')
  const {createWorld}=await server.ssrLoadModule('/src/rig/view.js')
  ctx.mock.method(GLTFLoader.prototype,'loadAsync',async()=>({scene}))
  ctx.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  ctx.mock.method(HDRLoader.prototype,'load',()=>new T.Texture())
  let tick,pass=0,canvas,plant,cam,productCam,productGraph,resize,host,shadows=0
  const env={requestAnimationFrame:fn=>{tick=fn},cancelAnimationFrame(){},matchMedia:()=>({matches:true}),devicePixelRatio:1,
    ResizeObserver:class{constructor(fn){resize=fn}observe(el){host=el}disconnect(){}}}
  Object.assign(globalThis,env)
  ctx.after(()=>{for(const k in env)delete globalThis[k]})
  const element=(left,width)=>Object.assign(new EventTarget(),{style:{},ownerDocument:new EventTarget(),parentElement:{classList:{toggle(){}}},
    offsetWidth:width,clientWidth:width,clientHeight:744,setPointerCapture(){},releasePointerCapture(){},appendChild(){},remove(){},getBoundingClientRect:()=>({left,width,top:0,height:744})})
  class Probe {
    shadowMap={}
    domElement=canvas=element(0,1440)
    setSize(){} setPixelRatio(){} setViewport(){} setClearColor(){} clear(){} clearDepth(){} dispose(){}
    render(s,c){
      s.updateMatrixWorld(true)
      c.updateMatrixWorld(true)
      assert.ok(c.projectionMatrix.elements.every(Number.isFinite))
      if(s.fog){plant=s;cam=c}
      if(this.shadowMap.needsUpdate){shadows++;this.shadowMap.needsUpdate=false}
      if(c.isOrthographicCamera){productCam=c;productGraph=s}
      if(s.fog)assert.ok(s.fog.far>c.position.distanceTo(s.children.find(o=>o.isDirectionalLight).target.position)-25)
      pass++
    }
  }
  const s={page:0,p:defaults,stage:-1,sim:run(defaults),hours:2,selected:4,hover:-1,explode:0,focus:-1,u:0}
  const pins=Array.from({length:21},()=>element(0,0))
  for(const pin of pins)pin.style.setProperty=function(k,v){this[k]=v}
  const picks=[]
  const actions={desk:i=>picks.push(['desk',i]),office:()=>picks.push('office'),receive:()=>picks.push('stock'),station:(n,k)=>picks.push([n,k])}
  const clickAt=(x,y,z)=>{
    const p=new T.Vector3(x,y,z).project(cam)
    for(const type of ['pointerdown','pointerup']){
      const event=Object.assign(new Event(type),{clientX:(p.x+1)*720,clientY:(1-p.y)*372,button:0,pointerType:'mouse'})
      canvas.dispatchEvent(event)
      // EventTarget stubs do not bubble releases to OrbitControls' document.
      if(type==='pointerup')canvas.ownerDocument.dispatchEvent(event)
    }
  }
  const productZone=element(950,490)
  const w=await createWorld(element(0,1440),productZone,element(0,0),pins,()=>s,actions,Probe)
  const draw=patch=>{Object.assign(s,patch);w.redraw();tick(performance.now())}
  // The probe reports a non-zero product zone even at home. The renderer
  // must skip the product and backdrop independently of CSS visibility.
  draw({});assert.equal(pass,1)
  assert.equal(w.prepareModel(),false,'first paint must not build the detailed inspection rig')
  const workshop=plant.getObjectByName('Workshop')
  const instanceCount=()=>workshop.children.reduce((n,o)=>n+(o.isInstancedMesh?o.count:0),0)
  const fullInstances=instanceCount()
  const original=cam.position.clone()
  const flight={lift:0,covered:false}
  draw({region:flight})
  assert.ok(cam.position.distanceTo(original)<1e-4)
  flight.lift=1;draw({})
  assert.ok(cam.position.y>1800 && cam.far>cam.position.y)
  const high=pass
  flight.covered=true;draw({})
  assert.equal(pass,high)
  draw({region:null})
  assert.ok(cam.position.distanceTo(original)<1e-4)
  const units=plant.getObjectsByProperty('name','Operator')
  assert.equal(units.length,6)
  assert.ok(units.every(o=>o.userData.kind==='humanoid'&&o.getObjectByName('Optical_pod')))
  const controlRoom=plant.getObjectByName('Plant coordination office')
  assert.equal(controlRoom.getObjectsByProperty('name','Operator').length,0)
  assert.equal(controlRoom.getObjectByName('Optical_pod'),undefined)
  const crew=controlRoom.getObjectByName('Plant office staff')
  const roles=crew.userData.roles
  assert.equal(roles.length,20)
  for(const role of ['desk','meeting','mentor','presenter','explainer','listener','walk'])assert.ok(roles.includes(role))
  assert.equal(roles.filter(a=>a==='walk').length,2)
  const staffHips=crew.getObjectByName('Office staff / waist')
  const staffHands=crew.getObjectByName('Office staff / handR')
  function positionOf(group,n){
    const m=new T.Matrix4();group.getMatrixAt(n,m)
    return new T.Vector3().setFromMatrixPosition(m)
  }
  const walker=roles.indexOf('walk')
  const startWalk=positionOf(staffHips,walker),startHand=positionOf(staffHands,0)
  const centre=new T.Vector3(0,1,0).project(cam)
  assert.ok(Math.abs(centre.x)<.001&&Math.abs(centre.y)<.001)
  const {bayMarkers}=await server.ssrLoadModule('/src/rig/anchorLayout.js')
  for(const [i,pt] of bayMarkers.entries()){
    const projected=new T.Vector3(...pt).project(cam)
    assert.ok(Math.abs(parseFloat(pins[i].style.left)-(projected.x+1)*720)<.01)
    assert.ok(Math.abs(parseFloat(pins[i].style.top)-(1-projected.y)*372)<.01)
  }
  for(const pin of pins.slice(0,stages.length)){
    assert.equal(pin.style.visibility,'visible')
    assert.ok(parseFloat(pin.style.left)>70&&parseFloat(pin.style.left)<1440-70)
  }
  for(const n of [0,1,2,3,4,5,6]){
    const style=pins[n].style
    assert.ok(!('--edge' in style))
    const [x,y,angle,r,w,h]=['--tx','--ty','--angle','--distance','--tag-w','--tag-h'].map(k=>parseFloat(style[k]))
    const edge=Math.max(Math.abs(x-r*Math.cos(angle))*2/w,Math.abs(y-r*Math.sin(angle))*2/h)
    assert.ok(Math.abs(edge-1)<.002,'Leader meets card edge')
  }
  const shown=name=>plant.getObjectByName(name).visible
  assert.ok(shown('Main plant shell')&&shown('Weld cutaway')&&shown('Assembly cutaway')&&shown('Cutting cutaway'))
  plant.getObjectByName('Industrial estate').traverse(o=>assert.notEqual(o.geometry?.type,'IcosahedronGeometry'))
  assert.equal(plant.getObjectByName('Removable weld and crane bays'),undefined)
  for(const name of ['Machining','Preparation','Coating','Stores','Finishing'])assert.ok(shown(name+' cutaway'))
  assert.equal(shown('Outdoor material routes'),false)
  const beforeLayer=cam.position.clone()
  for(const layer of [1,2,0]){
    draw({layer,loads:shiftLoads(s.sim)})
    assert.equal(shown('Outdoor material routes'),layer===2)
    assert.ok(beforeLayer.distanceTo(cam.position)<.0001)
    assert.ok(shown('Office locator'))
  }
  const {routeOperation}=await server.ssrLoadModule('/src/rig/routeCell.js')
  for(const [routing,b,j] of [['BL',0,4],['SF',3,1],['BX',2,4],['MM',1,0],['UM',0,3]]){
    const work=routeOperation(routing,b,j)
    draw({routing,branch:b,work,routeU:.42,page:2,tab:4,route:true,panel:true,selected:routing==='SF'?6:4,spot:2})
    assert.ok(cam.position.toArray().every(Number.isFinite))
    assert.ok(cam.position.y<30)
  }
  draw({page:0,tab:0,panel:false,work:null,routing:null,route:false,selected:WHOLE})
  // Drive the actual OrbitControls wheel handler to its furthest stop.
  // Check the far edge of the hall as well as the orbit target.
  globalThis.matchMedia=()=>({matches:true})
  for(const [width,height] of [[1440,744],[1280,800],[390,844],[1920,1080]]){
    host.clientWidth=width;host.clientHeight=height
    Object.assign(s,{page:0,stage:-1,running:false,flow:false,top:false})
    resize();draw({})
    for(const mode of [{},{top:true},{top:false,flow:true}]){
      draw(mode);w.reset();draw({})
      assert.equal(shown('Outdoor material routes'),!!(s.top||s.flow))
      const target=s.top?new T.Vector3(0,5,5):new T.Vector3(0,1,0)
      const initial=cam.position.distanceTo(target)
      canvas.dispatchEvent(Object.assign(new Event('wheel'),{deltaMode:0,deltaY:10000,clientX:width/2,clientY:height/2}))
      draw({})
      const farthest=cam.position.distanceTo(target)
      assert.ok(farthest>initial*2.6,JSON.stringify({initial,farthest,mode,width,height}))
      for(const x of [-108,108])for(const y of [0,29])for(const z of [-64,64]){
        const p=new T.Vector3(x,y,z),depth=-p.clone().applyMatrix4(cam.matrixWorldInverse).z
        assert.ok(depth<cam.far,`At ${width}x${height} depth ${depth} exceeds far plane ${cam.far}`)
        assert.ok(p.project(cam).toArray().every(v=>Math.abs(v)<1))
      }
    }
  }
  for(const [width,height] of [[1440,810],[390,844]]){
    host.clientWidth=width;host.clientHeight=height;resize()
    for(const [chapter,choice] of [[0],[1],[2],[3],[4],[5,1],[4],[5,2],[0]]){
      const state=chapter?reviewScene(chapter,sample,choice):{chapter:undefined,page:0}
      draw({page:0,stage:-1,u:0,flow:false,top:false,panel:false,focus:state.over??-1,
        running:false,selected:WHOLE,office:false,route:false,forecast:false,tab:0,week:baseline,...state})
      assert.ok(cam.position.toArray().every(Number.isFinite))
      if(chapter===0){
        canvas.dispatchEvent(Object.assign(new Event('wheel'),{deltaMode:0,deltaY:10000,clientX:width/2,clientY:height/2}))
        draw({})
        for(const x of [-108,108])for(const z of [-64,64]){
          const p=new T.Vector3(x,29,z).project(cam)
          assert.ok(p.toArray().every(v=>Math.abs(v)<1),JSON.stringify({width,height,x,z,p,at:cam.position,far:cam.far}))
        }
        const count=picks.length
        clickAt(-12,2,-18.6)
        assert.equal(picks.length,count+1,'home can open a cell directly')
        picks.length=count
      }
    }
  }
  s.chapter=undefined
  host.clientWidth=1440;host.clientHeight=744
  resize();draw({flow:false,top:false});w.reset();draw({})
  const setupPasses=pass-1
  clickAt(-81,9,74)
  clickAt(-12,2,-18.6)
  draw({top:true})
  assert.equal(pass-setupPasses,2)
  assert.equal(shown('Main plant shell'),false)
  for(const p of pins.slice(8,15))assert.equal(p.style.visibility,'visible')
  assert.ok(parseFloat(pins[15].style.width)>90)
  clickAt(-66,7,-82)
  clickAt(3,2,-82)
  clickAt(15,2,-82)
  assert.deepEqual(picks,['office',[2,undefined],'stock',[2,8],[2,9]])
  picks.length=0
  for(const [x,z] of [[-74,32],[-8,32],[-8,-33],[-74,-33],[62,-33],[62,32]])clickAt(x,.01,z)
  assert.deepEqual(picks,stages.map((_,i)=>[i,undefined]))
  draw({flow:true,top:false})
  assert.equal(pass-setupPasses,3)
  draw({top:false,flow:false})
  assert.equal(pass-setupPasses,4)
  assert.ok(shown('Yard logistics')&&shown('Workshop'))
  for(const name of ['Weld cutaway','Cutting cutaway','Assembly cutaway'])assert.equal(shown(name),true)
  draw({page:1,panel:true,selected:WHOLE,explode:0})
  assert.equal(pass-setupPasses,6) // Product and backdrop in design.
  for(const pin of pins.slice(19)){
    assert.equal(pin.style.visibility,'visible')
    assert.ok(Number.isFinite(parseFloat(pin.style['--tx'])))
  }
  // Use the loaded GLB, the actual projection camera and the real selection.
  for(let i=0;i<10;i++)pins[30+i]={style:{},dataset:{},querySelector:()=>({children:[{setAttribute(){}},{setAttribute(){}}]})}
  for(const t of [.05,.23,.4,.69,1])draw({explode:t,sequence:t===1?0:1,freeze:t===1,drill:false})
  for(const pin of pins.slice(30))assert.equal(pin.style.visibility,'visible')
  const item=name=>productGraph.getObjectByName(name)
  assert.ok(item('Ropes').visible)
  for(let i=0;i<10;i++){
    assert.ok(item('Installed '+i).visible)
    assert.ok(item('Seat axis '+i).visible)
  }
  const pack=item('Whole rig components')
  const instances=()=>pack.children.filter(v=>v.isGroup&&v.visible).flatMap(v=>v.children.filter(o=>o.visible))
  const grouped=()=>pack.children.filter(v=>v.isGroup&&v.visible)
  const matrices=()=>instances().map(o=>[...o.matrixWorld.elements,...o.instanceMatrix.array])
  draw({spread:1})
  assert.equal(grouped().length,10)
  assert.equal(instances().length,122)
  assert.equal(instances().reduce((n,o)=>n+o.count,0),754)
  const final=matrices()
  const finalEye=productCam.position.clone(),finalHeight=productCam.top
  const fine=item('Fastener centres')
  assert.ok(fine.visible&&fine.geometry.drawRange.count>=100)
  const initialCount=fine.geometry.drawRange.count
  // Hit a real triangle through the product viewport on every assembly.
  // The rig keeps playing during a tap. Only an actual drag takes control.
  const hitParts=[]
  let pauses=0
  actions.piece=p=>hitParts.push(p)
  actions.pauseReveal=()=>pauses++
  s.sequence=1
  for(const [index,v] of grouped().entries()){
    const o=v.children[0],pos=o.geometry.getAttribute('position')
    const m=new T.Matrix4();o.getMatrixAt(0,m)
    const point=new T.Vector3()
    for(let k=0;k<3;k++)point.add(new T.Vector3().fromBufferAttribute(pos,o.geometry.index?.getX(k)??k))
    point.multiplyScalar(1/3).applyMatrix4(m).applyMatrix4(o.matrixWorld).project(productCam)
    for(const type of ['pointerdown','pointerup']){
      const e=Object.assign(new Event(type),{button:0,pointerType:'mouse',pointerId:14,
        clientX:950+(point.x+1)*245,clientY:(1-point.y)*372})
      productZone.dispatchEvent(e)
      if(type==='pointerup')productZone.ownerDocument.dispatchEvent(e)
    }
    assert.equal(hitParts.at(-1)?.index,index)
    assert.ok(v.children.some(obj=>obj.name===hitParts.at(-1).drawing&&hitParts.at(-1).occurrence<obj.count))
  }
  assert.equal(hitParts.length,10)
  assert.equal(pauses,0)
  s.sequence=0
  // Magnification must stay on the point that was under the mouse.
  const focus=new T.Vector3(.38,-.34,0).unproject(productCam)
  productZone.dispatchEvent(Object.assign(new Event('wheel'),{deltaMode:0,deltaY:-8000,clientX:950+1.38*245,clientY:1.34*372}))
  draw({})
  assert.ok(productCam.zoom>3)
  const under=focus.project(productCam)
  assert.ok(Math.hypot(under.x-.38,under.y+.34)<1e-6)
  assert.ok(fine.geometry.drawRange.count<initialCount)
  for(const name of ids)assert.equal(item(name).visible,false,'No duplicate shells over the 754 parts')
  draw({spread:.53})
  assert.equal(grouped().length,10)
  assert.equal(instances().reduce((n,o)=>n+o.count,0),754)
  for(const name of ids)assert.equal(item(name).visible,false)
  for(const pin of pins.slice(30,40))assert.equal(pin.style.visibility,'hidden')
  draw({spread:0})
  assert.equal(pack.visible,false)
  for(const name of ids)assert.ok(item(name).visible)
  assert.equal(productCam.zoom,1)
  assert.ok(productCam.top*1.6<finalHeight)
  const corner=new T.Vector3(),proj=new T.Matrix4(),instance=new T.Matrix4()
  let previousPositions
  for(let i=1;i<=120;i++){
    const spread=i/120
    draw({spread})
    assert.equal(grouped().length,10)
    assert.equal(instances().length,122)
    // Local instance transforms exclude the translation of the entire
    // assembly, so moving an intact shell cannot pass the parallelism check.
    if([24,48,72,96,120].includes(i)){
      const positions=grouped().map(g=>g.children.flatMap(o=>[...o.instanceMatrix.array]))
      if(previousPositions)for(const [index,positionsNow] of positions.entries()){
        assert.ok(positionsNow.some((v,j)=>Math.abs(v-previousPositions[index][j])>.01),'stationary assembly '+index)
      }
      previousPositions=positions
    }
    proj.multiplyMatrices(productCam.projectionMatrix,productCam.matrixWorldInverse)
    for(const o of instances()){
      const {min,max}=o.geometry.boundingBox
      for(let j=0;j<o.count;j++){
        o.getMatrixAt(j,instance)
        instance.premultiply(o.matrixWorld).premultiply(proj)
        for(let k=0;k<8;k++){
          corner.set(k&1?min.x:max.x,k&2?min.y:max.y,k&4?min.z:max.z).applyMatrix4(instance)
          assert.ok(Math.max(Math.abs(corner.x),Math.abs(corner.y),Math.abs(corner.z))<.996,'Part clipped at '+i+' '+o.name)
        }
      }
    }
  }
  assert.ok(productCam.position.distanceTo(finalEye)<1e-6)
  assert.deepEqual(matrices(),final)
  {
    // Exercise the real product camera and model with no change to the slider.
    // Reuse a triangle hit to enter, switch assemblies, then leave via empty space.
    const tapRig=(x,y,move=false)=>{
      const send=(type,cx,cy)=>{
        const event=Object.assign(new Event(type),{button:0,pointerType:'mouse',pointerId:37,buttons:type==='pointerup'?0:1,
          clientX:950+(cx+1)*245,clientY:(1-cy)*372})
        productZone.dispatchEvent(event)
        if(type==='pointerup')productZone.ownerDocument.dispatchEvent(event)
      }
      send('pointerdown',x,y)
      if(move){send('pointermove',x+.07,y);send('pointermove',x,y)}
      send('pointerup',x,y)
    }
    const {focusAssembly,overviewRig}=await server.ssrLoadModule('/src/rig/rigSequence.js')
    const release=actions.piece
    actions.piece=({index,drawing,occurrence})=>Object.assign(s,focusAssembly(s,{selected:index,drawing,occurrence}))
    actions.part=index=>{assert.equal(index,WHOLE);Object.assign(s,overviewRig())}
    const mesh=grouped()[0].children[0],p0=new T.Vector3()
    mesh.getMatrixAt(0,instance)
    for(let k=0;k<3;k++)p0.add(new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,mesh.geometry.index?.getX(k)??k))
    p0.multiplyScalar(1/3).applyMatrix4(instance).applyMatrix4(mesh.matrixWorld).project(productCam)
    tapRig(p0.x,p0.y)
    assert.equal(s.unitFocus,true)
    assert.equal(s.selected,0)
    let clock=performance.now()
    const step=ms=>{clock+=ms;w.redraw();tick(clock)}
    step(0)
    assert.ok(Math.abs(productCam.top-finalHeight)<1e-6)
    step(260)
    assert.ok(productCam.top<finalHeight)
    assert.ok(grouped()[1].children[0].material.opacity<.95&&grouped()[1].children[0].material.opacity>.15)
    for(let index=0;index<10;index++){
      if(index){
        actions.piece({index,drawing:grouped()[index].children[0].name,occurrence:0})
        step(1)
      }
      step(680)
      assert.equal(s.spread,1)
      assert.equal(grouped().length,10)
      assert.ok(productCam.top<finalHeight*.7)
      assert.equal(productCam.zoom,1)
      assert.equal(grouped()[index].children[0].material.opacity,1)
      assert.ok(grouped().every((g,i)=>i===index||g.children.every(m=>m.material.opacity<.16&&!m.material.depthWrite)))
      for(const label of pins.slice(30,40))assert.equal(label.style.visibility,'hidden')
      proj.multiplyMatrices(productCam.projectionMatrix,productCam.matrixWorldInverse)
      const extents=new T.Box3()
      for(const o of grouped()[index].children){
        for(let j=0;j<o.count;j++){
          o.getMatrixAt(j,instance)
          extents.union(o.geometry.boundingBox.clone().applyMatrix4(instance.premultiply(o.matrixWorld).premultiply(proj)))
        }
      }
      const mid=extents.getCenter(new T.Vector3()),size=extents.getSize(new T.Vector3())
      assert.ok(Math.hypot(mid.x,mid.y)<1e-5)
      assert.ok(Math.max(size.x,size.y)>1.55&&Math.max(size.x,size.y)<1.72)
    }
    assert.deepEqual(matrices(),final)
    tapRig(-.98,.98,true)
    assert.equal(s.unitFocus,true,'an orbit returning to its starting point is not an empty tap')
    tapRig(-.98,.98)
    assert.equal(s.unitFocus,false)
    step(1);step(600)
    assert.equal(s.spread,1)
    assert.ok(productCam.position.distanceTo(finalEye)<1e-6)
    assert.ok(Math.abs(productCam.top-finalHeight)<1e-6)
    assert.ok(instances().every(m=>m.material.opacity===m.userData.alpha))
    assert.deepEqual(matrices(),final)
    // Reduced motion and first-level inspection use the same selection, but
    // skip the flight and can frame the coarse shell before its parts appear.
    draw({reducedMotion:true,spread:0,scope:0,unitFocus:false,drill:false})
    const shellHeight=productCam.top
    draw({unitFocus:true,selected:6,drill:true})
    assert.ok(productCam.top<shellHeight*.6)
    assert.ok(item('Tracks').children.find(o=>o.isMesh).material.opacity<.16)
    // BOM selections focus a specific assembly occurrence, including two
    // copies on the same drawing, without modifying the explode transforms.
    const {excavatorBook}=await server.ssrLoadModule('/src/rig/excavatorBook.js')
    const {focusDrawing}=await server.ssrLoadModule('/src/rig/rigSequence.js')
    for(const [model,drawing] of [[0,'SF-SG'],[1,'EX-S-BM06'],[2,'EX-M-ST04']]){
      const excavator=model?excavatorBook(model):null
      const selected=model?excavator.groups.findIndex(g=>g.some(r=>r.id===drawing)):6
      draw({...overviewRig(),productDesk:{},excavator,spread:1,reducedMotion:true})
      const whole=productCam.top
      draw({...focusAssembly(s,{selected,drawing,occurrence:0})})
      const unit=productCam.top
      const source=item(drawing),before=source.instanceMatrix.array.slice()
      let previous
      for(const occurrence of [0,1]){
        draw(focusDrawing(s,{selected,drawing,occurrence}))
        const layer=item('Focused drawing'),[solid,others]=layer.children
        assert.equal(solid.geometry,source.geometry)
        assert.equal(source.material.visible,false)
        assert.equal(solid.material.opacity,1)
        assert.ok(others.material.opacity<.15&&!others.material.depthWrite)
        assert.equal(others.count,source.count-1)
        assert.ok(source.parent.children.every(o=>o.material.opacity<.15))
        assert.ok(productCam.top<unit&&unit<whole)
        source.getMatrixAt(occurrence,instance)
        const worldPose=instance.premultiply(source.matrixWorld)
        assert.ok(worldPose.equals(solid.matrixWorld))
        if(previous)assert.ok(!worldPose.equals(previous))
        previous=worldPose.clone()
        proj.multiplyMatrices(productCam.projectionMatrix,productCam.matrixWorldInverse)
        const bounds=new T.Box3(),vertices=source.geometry.attributes.position
        proj.multiply(worldPose)
        for(let j=0;j<vertices.count;j++)bounds.expandByPoint(corner.fromBufferAttribute(vertices,j).applyMatrix4(proj))
        const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
        assert.ok(Math.hypot(center.x,center.y)<1e-5)
        assert.ok(Math.max(size.x,size.y)>1.18&&Math.max(size.x,size.y)<1.26)
      }
      draw(overviewRig())
      assert.equal(item('Focused drawing').children.length,0)
      assert.equal(source.material.visible,true)
      assert.equal(source.material.opacity,1)
      assert.deepEqual(source.instanceMatrix.array,before)
      assert.ok(Math.abs(productCam.top-whole)<1e-6)
    }
    draw({...overviewRig(),productDesk:null,excavator:null,spread:1,reducedMotion:false})
    actions.piece=release
  }
  draw({selected:4,drill:true,scope:0,occurrence:1,drawing:'MM-SP'})
  assert.ok(item('Seat axis part').visible)
  assert.equal(grouped().length,10)
  assert.deepEqual(matrices(),final)
  assert.equal(item('RotaryRig').visible,true)
  draw({scope:2})
  assert.ok(item('Detailed assembly').visible)
  assert.equal(pack.visible,false)
  draw({scope:0})
  assert.ok(pack.visible)
  assert.deepEqual(matrices(),final)
  draw({drill:false,spread:0,explode:0,freeze:false})
  assert.equal(pack.visible,false)
  assert.ok(item('RotaryRig').visible)
  assert.equal(item('Assembly references').visible,false)
  pins.length=21
  draw({inspect:1,selected:4})
  draw({inspect:2,p:{...defaults,hole:170},sim:run({...defaults,hole:170})})
  draw({page:2,inspect:0,tab:1,flow:true,study:2,focus:2})
  // Select the sheave frame, follow its work order, and return to the mast.
  draw({page:1,selected:6,tab:0,flow:false})
  draw({page:2,office:true,tab:2,week:baseline,unit:1,panel:true,autoMotion:true,reducedMotion:false,chapter:null})
  const officeNow=performance.now(),steadyShadows=shadows
  const officePose=()=>[...cam.matrixWorld.elements,...cam.projectionMatrix.elements,
    ...pins.slice(16,19).flatMap(pin=>[pin.style.left,pin.style.top])]
  const fixed=officePose()
  assert.ok(cam.near>1,'protect shallow offsets between adjacent desk surfaces')
  assert.ok(instanceCount()<fullInstances)
  for(let t=1;t<=9;t++){
    tick(officeNow+t*53)
    assert.deepEqual(officePose(),fixed)
  }
  assert.equal(shadows,steadyShadows)
  crew.traverse(o=>assert.ok(!o.castShadow))
  const loss=new Event('webglcontextlost',{cancelable:true}),renders=pass
  canvas.dispatchEvent(loss)
  assert.ok(loss.defaultPrevented)
  tick(officeNow+500)
  assert.equal(pass,renders)
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  tick(officeNow+545)
  assert.equal(pass,renders+1)
  assert.equal(shadows,steadyShadows+1)
  assert.deepEqual(officePose(),fixed)
  assert.ok(positionOf(staffHips,walker).distanceTo(startWalk)>.28)
  assert.ok(positionOf(staffHands,0).distanceTo(startHand)>.001)
  crew.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite),o.name)})
  const frozen=positionOf(staffHips,walker)
  draw({reducedMotion:true})
  tick(officeNow+590)
  assert.ok(positionOf(staffHips,walker).equals(frozen))
  const objects=[]
  controlRoom.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)objects.push(o)})
  for(const title of ['schedule','kits','shift']){
    const board=controlRoom.getObjectByName(title)
    const ray=new T.Raycaster()
    let visible=0
    for(let j=-2;j<=2;j++)for(let k=-4;k<=4;k++){
      const spot=new T.Vector3(k*.1,j*.18,0).applyMatrix4(board.matrixWorld)
      const pt=spot.clone().project(cam)
      assert.ok(Math.abs(pt.x)<1&&Math.abs(pt.y)<.92,title+' outside camera')
      ray.set(cam.position,spot.sub(cam.position).normalize())
      if(ray.intersectObjects(objects,false)[0]?.object===board)visible++
    }
    assert.equal(visible,45,title+' visible '+visible+'/45')
  }
  draw({panel:true,autoMotion:false,reducedMotion:false})
  for(const pin of pins.slice(16,19))assert.equal(pin.style.visibility,'visible')
  const terminals=pins.slice(16,19).map(p=>parseFloat(p.style.left))
  assert.ok(terminals[0]+112<terminals[1]&&terminals[1]+112<terminals[2])
  for(const x of [1.55,9,16.9])clickAt(-81+x,5.25,76.4)
  clickAt(-72,6.95,68.9)
  assert.deepEqual(picks.slice(-4),[['desk',0],['desk',1],['desk',2],['desk',1]])
  clickAt(-72,5.25,75.17)
  assert.deepEqual(picks.at(-1),['desk',3])
  const landing=cam.position.clone()
  for(const [id,x,width] of [[0,-80.48,6.68],[1,-72,8.05],[2,-63.52,6.68]]){
    draw({officeDesk:id})
    const shot=cam.position.clone()
    const project=(dx,y)=>new T.Vector3(x+dx,y,74-4.908).project(cam)
    const a=project(-width/2,5.18),b=project(width/2,7.58)
    assert.ok(a.x>-.98&&b.x<.40&&a.y>-.90&&b.y<.86,'board inside uncovered viewport')
    assert.ok(b.x-a.x>.73&&Math.abs(project(0,6.38).x+.30)<.04,'board magnified and centred')
    draw({day:3,unit:2})
    assert.ok(cam.position.distanceTo(shot)<1e-5)
  }
  draw({officeDesk:3})
  const table=controlRoom.getObjectByName('Production briefing table')
  const board=table.getObjectByName('Coordination comparison')
  assert.ok(board.visible)
  assert.equal(table.getObjectByName('Paired daily outputs').count,14)
  for(const name of ['Coordination comparison','Seven day tabletop']){
    const face=table.getObjectByName(name)
    for(const x of [-.5,.5])for(const y of [-.5,.5]){
      const point=new T.Vector3(x,y,0).applyMatrix4(face.matrixWorld).project(cam)
      assert.ok(point.x>-.97&&point.x<.39&&Math.abs(point.y)<.89,name+' outside visible frame')
    }
  }
  draw({officeDesk:-1})
  assert.ok(!board.visible)
  assert.ok(cam.position.distanceTo(landing)<1e-4)
  canvas.dispatchEvent(Object.assign(new Event('wheel'),{deltaMode:0,deltaY:-50,clientX:504,clientY:319}))
  tick(officeNow+710)
  assert.equal(instanceCount(),fullInstances,'orbit can immediately see the full plant')
  draw({office:false,forecast:true,tab:3,day:7,week:evaluateWeek(defaults,options)})
  assert.equal(instanceCount(),fullInstances)
  for(const [node,nodeKey] of paths[6].entries()){
    const spot=typeof nodeKey==='number'?nodeKey:['ready','gear','out'].includes(nodeKey)?5:-1
    draw({forecast:false,tab:4,route:true,node,nodeKey,spot})
  }
  const beforeCell=pass
  draw({page:3,panel:false,route:false,stage:2,u:.25})
  assert.equal(pass-beforeCell,1) // Factory only; rig projection removed on shop floor.
  assert.equal(shown('Industrial estate'),false)
  assert.ok(shown('Sheave frame cell')&&!shown('Sheave line'))
  assert.equal(plant.getObjectByName('Sheave frame cell').position.x,plant.getObjectByName('Sheave line').position.x)
  draw({page:3,stage:2,u:.83})
  assert.equal(shown('Industrial estate'),false) // Frame grinding is local.
  draw({page:3,selected:4,stage:2,u:.83}) // The mast finishes in the annex.
  assert.ok(shown('Industrial estate')&&shown('Sheave line'))
  draw({page:3,selected:WHOLE,stage:-1,u:0})
  for(const u of [...fitTimes,1])draw({stage:5,u})
  draw({page:3,selected:4,stage:-1,u:0})
  for(const stage of [0,1,2,3,4,5]){
    for(const u of breakpoints[stage])draw({stage,u,page:3,panel:false,flow:false,focus:-1})
    draw({p:{...defaults,feed:3,passes:2},en:true})
  }
  const beforeHome=pass
  draw({page:0,stage:-1})
  assert.equal(pass-beforeHome,1)
  assert.ok(shown('Weld cutaway'))
  // Synthetic RAF timestamps exercise the normal camera path in addition
  // to reduced-motion projection checks. These aren't hardware benchmarks.
  globalThis.matchMedia=()=>({matches:false})
  // Use the same deterministic clock for trip.start and the synthetic frames,
  // independent of how long instantiating the cell takes under parallel tests.
  const clock=45000
  let stamp=clock
  ctx.mock.method(performance,'now',()=>stamp)
  const frameAt=offset=>{stamp=clock+offset;tick(stamp)}
  Object.assign(s,{page:3,stage:2,u:.05,running:true,flow:false})
  for(let j=0;j<22;j++){
    frameAt(j*100)
    assert.ok(cam.position.toArray().every(Number.isFinite))
  }
  assert.ok(w.moving())
  assert.ok(!shown('Main plant shell'))
  for(let j=22;j<=35;j++)frameAt(j*100)
  assert.ok(!w.moving())
  const report=w.frameStats()
  assert.equal(report.entry.fps,10)
  assert.equal(report.weld.fps,10)
  s.info=true
  frameAt(4100);frameAt(9100)
  assert.deepEqual(w.frameStats(),report)
  // Entering the compact HUD from the home view changes the height *before*
  // the next frame has a station. A resize in mid-flight must not jump either.
  globalThis.matchMedia=()=>({matches:true})
  draw({page:0,info:false,stage:-1,u:0,running:false,flow:false})
  const origin=cam.position.clone()
  globalThis.matchMedia=()=>({matches:false})
  Object.assign(s,{page:3,stage:2,u:.4,shot:'auto',selected:4,running:true})
  host.clientHeight=807;resize()
  assert.ok(cam.position.distanceTo(origin)<1e-7)
  frameAt(9100);frameAt(9840)
  host.clientHeight=793;resize()
  assert.ok(w.moving())
  frameAt(11300)
  assert.ok(!w.moving())
  const wide=cam.position.clone()
  s.u=.449;frameAt(11400)
  const target=plant.getObjectByName('Tool tip').getWorldPosition(new T.Vector3())
  assert.ok(cam.position.distanceTo(target)<wide.distanceTo(target)*.7)
  assert.ok(Math.abs(target.project(cam).x)<.4)
  const held=cam.position.clone()
  canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{clientX:300,clientY:350,button:0,pointerType:'mouse',pointerId:9}))
  const release=Object.assign(new Event('pointerup'),{clientX:300,clientY:350,button:0,pointerType:'mouse',pointerId:9})
  canvas.dispatchEvent(release)
  canvas.ownerDocument.dispatchEvent(release)
  s.u=.463;frameAt(11600)
  assert.ok(cam.position.distanceTo(held)<1e-6)
  w.reset()
  assert.ok(cam.position.distanceTo(held)>.2)
  // Exercise two independently framed orbits and the real traffic/gantry
  // transforms. The test clock intentionally doesn't advance any work order.
  globalThis.matchMedia=()=>({matches:true})
  draw({page:0,stage:-1,selected:WHOLE,inspect:0,flow:false,top:false,autoMotion:true,running:false})
  const truck=plant.getObjectByName('Steel carrier'),bridge=plant.getObjectByName('Travelling gantry 0')
  const truck0=truck.position.clone(),bridge0=bridge.position.clone(),start=cam.position.clone()
  frameAt(11800)
  assert.ok(truck.position.distanceTo(truck0)>.1)
  assert.ok(bridge0.distanceTo(bridge.position)>.005)
  assert.ok(cam.position.distanceTo(start)<.00001)
  frameAt(15100)
  assert.ok(cam.position.distanceTo(start)>.5)
  canvas.dispatchEvent(new Event('pointermove'))
  const afterInput=cam.position.clone()
  frameAt(16800)
  assert.ok(cam.position.distanceTo(afterInput)<.00001)
  frameAt(22900)
  assert.ok(cam.position.distanceTo(afterInput)>.5)
  draw({autoMotion:false})
  const stopped=cam.position.clone(),parked=truck.position.clone()
  frameAt(35000)
  assert.ok(cam.position.equals(stopped)&&truck.position.equals(parked))
  draw({page:1,autoMotion:true})
  const rig0=productCam.position.clone()
  frameAt(38700)
  assert.ok(productCam.position.distanceTo(rig0)>.1)
  draw({sceneMenu:true})
  const menuView=productCam.position.clone()
  frameAt(41000)
  assert.ok(productCam.position.equals(menuView))
  draw({sceneMenu:false})
  const rig1=productCam.position.clone()
  draw({info:true})
  frameAt(42800)
  assert.ok(productCam.position.equals(rig1))
  // Auto orbit restarts at the end of each stage and never advances
  // the part transforms. Real wheel and pointer input take precedence.
  for(const [j,spread] of [0,1].entries()){
    const ms=43000+j*9000
    draw({info:false,drill:false,explode:1,spread,sequence:0,pausedDir:0,freeze:false,unitFocus:false,scope:0})
    const end=productCam.position.clone()
    frameAt(ms+1800)
    assert.ok(productCam.position.distanceTo(end)>.1)
    const current=productCam.position.clone()
    canvas.dispatchEvent(new Event('pointermove'))
    frameAt(ms+2150)
    assert.ok(productCam.position.equals(current))
    frameAt(ms+4650)
    assert.ok(productCam.position.distanceTo(current)>.1)
    assert.equal(s.spread,spread)
    assert.equal(s.explode,1)
    draw({pausedDir:1,freeze:true})
    const paused=productCam.position.clone()
    frameAt(ms+8250)
    assert.ok(productCam.position.equals(paused))
  }
  draw({pausedDir:0,explode:0,spread:0,freeze:false})
  draw({info:false,inspect:1,selected:4})
  const drawing=productCam.position.clone()
  frameAt(66000)
  assert.ok(productCam.position.equals(drawing))
  draw({page:0,inspect:0,top:true})
  const north=cam.position.clone()
  frameAt(71500)
  assert.ok(cam.position.equals(north))
  // The camera must not look through the forearm or the wheel to see the seam.
  globalThis.matchMedia=()=>({matches:false})
  for(const u of [.62,.69,.765,.835,.9,.965]){
    draw({page:3,stage:2,top:false,selected:6,u})
    w.reset();draw({})
    const frame=plant.getObjectByName('Sheave frame cell')
    const contact=frame.getObjectByName(u<.8?'Hand contact':'Grinding contact')
    const location=contact.getWorldPosition(new T.Vector3()),screen=location.clone().project(cam)
    assert.ok(Math.abs(screen.x)<.65&&Math.abs(screen.y)<.55)
    const ray=new T.Raycaster(),visible=[]
    ray.setFromCamera(screen,cam)
    ray.far=cam.position.distanceTo(location)-.054
    frame.traverseVisible(o=>{
      if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial)visible.push(o)
    })
    assert.equal(ray.intersectObjects(visible,false).length,0,'Obstructed contact at '+u)
  }
  // Project each working point through the factory camera, including real
  // workshop geometry. The face mill itself covers its central axis.
  for(const [stage,u,name] of [[0,.18,'Jet exit'],[1,.37,'Edge contact'],[3,.64,'Flange contact'],[4,.39,'Atomizer lip'],[5,.887,'Drive socket']]){
    draw({page:3,stage,u,selected:WHOLE})
    w.reset();draw({})
    const location=plant.getObjectByName(name).getWorldPosition(new T.Vector3())
    const screen=location.clone().project(cam)
    assert.ok(Math.abs(screen.x)<.69&&Math.abs(screen.y)<.58,name)
    const ray=new T.Raycaster(),visible=[]
    ray.setFromCamera(screen,cam)
    ray.far=cam.position.distanceTo(location)-(stage===3?.18:.095)
    plant.traverseVisible(o=>{
      if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial)visible.push(o)
    })
    assert.equal(ray.intersectObjects(visible,false).length,0,name)
  }
  canvas.dispatchEvent(Object.assign(new Event('wheel'),{deltaMode:0,deltaY:160,clientX:485,clientY:370}))
  draw({})
  const manualView=cam.position.clone()
  draw({u:1})
  assert.ok(cam.position.distanceTo(manualView)<.0001)
  const {parallelPlan}=await server.ssrLoadModule('/src/rig/productionRoutes.js')
  const {plateBook}=await server.ssrLoadModule('/src/rig/partBook.js')
  const traveler={serial:'RD-037/SF-SC-02',i:1,row:plateBook(defaults).find(r=>r.id==='SF-SC'),snapshot:{settings:{}}}
  for(const n of [1,4]){
    draw({stage:n,selected:6,traveler,occurrence:1,drawing:traveler.row.id,partMode:0,scope:0,u:.44})
    assert.ok(plant.getObjectByName(traveler.serial))
    assert.ok(cam.position.y<12)
  }
  draw({traveler:null,page:2,stage:-1,panel:true,routing:'SF',parallel:true,work:{line:'SF',b:0,j:0,parallel:true,timeline:parallelPlan('SF',defaults)},routeU:0})
  for(const routeU of [.1,.38,.5,.82,1,.03])draw({routeU})
  for(const routeU of [0,.33,.45,.62,.8,1,.42]){
    draw({routing:null,parallel:false,work:null,routeU,dispatchView:true})
    if(routeU===0){w.reset();draw({})}
    const convoy=plant.getObjectByName('Dispatch convoy')
    assert.ok(convoy)
    const position=convoy.getObjectByName('Tracks').getWorldPosition(new T.Vector3())
    const center=position.clone().project(cam)
    assert.ok(Math.abs(center.x)<.65&&Math.abs(center.y)<.55,'dispatch target in frame '+[routeU,...center.toArray(),...cam.position.toArray(),...position.toArray()])
    const bounds=new T.Box3().setFromObject(convoy)
    assert.ok(bounds.max.y<5.9)
  }
  draw({dispatchView:false})
  assert.equal(plant.getObjectByName('Dispatch convoy'),undefined)
  w.dispose()
})

test('HUD folds in-place and the weld readout tracks actual plate length in either language',async()=>{
  const {CampusHud,CampusAnchors}=await server.ssrLoadModule('/src/rig/CampusHud.jsx')
  const {HudOpen,WeldHud,HudTitle}=await server.ssrLoadModule('/src/rig/Hud.jsx')
  for(const en of [false,true]){
    const tr=label=>lang(label,en)
    const s={p:{...defaults,length:5000},revision:'R04*',u:.449,shot:'auto',week:evaluateWeek(defaults,options),loads:[20,30,80,40,10,50]}
    const markup=(comp,props={})=>renderToStaticMarkup(React.createElement(comp,{s,tr,...props}))
    const fold=markup(HudTitle,{title:tr(stages[2])})
    assert.match(fold,/R04\*/)
    assert.match(fold,/aria-expanded="true"/)
    assert.match(markup(HudOpen),/aria-expanded="false"/)
    const weld=markup(WeldHud,{op:4})
    assert.match(weld,/2370/)
    assert.match(weld,/4740/)
    const output=markup(CampusHud)
    const anchors=markup(CampusAnchors,{pins:{current:[]}})
    assert.doesNotMatch(output,/中桅杆|awaiting weld|产量时间轴|七日预计完工/)
    assert.ok(output.includes(tr('厂区导览|Site tour')))
    assert.ok(output.includes(tr('制造办公室|Plant office')))
    assert.ok(output.includes(tr('厂区鸟瞰|Aerial')))
    assert.ok(anchors.includes(tr('31 台风险|31 at risk')))
    if(en)assert.doesNotMatch(fold+output+anchors+weld,/[一-鿿]/)
  }
})
test('Baked weld asset uses real vertex colors, carriage is registered and the tool tip meets the weld while scrubbing',async()=>{
  const {seamMotion}=await import('../src/rig/seam.js')
  const buf=readFileSync('public/rig/weld.glb')
  const detail=await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'')
  const src=scene.clone(true)
  src.add(detail.scene)
  const support=src.getObjectByName('WeldBed')
  assert.ok(support.children.length>0&&support.children.every(o=>o.geometry.attributes.color&&o.material.vertexColors))
  for(const length of [4400,4800,5500]){
    const p={...defaults,length},root=new T.Group(),demo=cell(2,root,m,src,p,layout(p))
    let count
    const point=n=>root.getObjectByName(n).getWorldPosition(new T.Vector3())
    for(const u of [.4,.41,.433,.449,.476,.488,.499,.449]){
      const pass=seamMotion(p,u)
      demo.update(u,60*u,4,6)
      root.updateMatrixWorld(true)
      const contact=point('Contact wire')
      const seam=point('Tool tip')
      assert.ok(contact.distanceTo(seam.clone().add(new T.Vector3(0,pass.lift,0)))<1e-5,JSON.stringify({contact,seam,u}))
      assert.ok(Math.abs(seam.x-pass.x)<1e-6)
      assert.equal(pass.on,u>=.41&&u<.488)
      assert.ok(root.getObjectByName('WeldBed').visible)
      const deposited=root.getObjectByName('Deposited metal')
      assert.equal(deposited.count,Math.floor(Math.ceil(pass.path/.006)*pass.run))
      if(u===.449){
        if(count!=null)assert.equal(deposited.count,count)
        count=deposited.count
        assert.ok(pass.dolly>.999)
      }
    }
    demo.update(.449,0,4,100)
    assert.ok(!root.getObjectByName('WeldBed').parent.visible)
    assert.ok(root.getObjectByName('Fixture').visible)
    demo.update(.249,0,2,5)
    assert.ok(!root.getObjectByName('Shuttle').visible)
  }
})
test('Complete order groups ten parts and every route works in both languages',()=>{
  const week=evaluateWeek(defaults,options),sim=run(defaults)
  assert.equal(stationPart[5],WHOLE)
  assert.ok(!stationPart.includes(4))
  assert.deepEqual(fitTimes.map(fittingPart),parts.map((_,i)=>i))
  assert.equal(fittingPart(1),WHOLE)
  for(const en of [false,true]){
    const tr=name=>lang(name,en)
    for(const unit of [1,week.output+1,week.total]){
      const lots=parts.map((_,i)=>lotInfo(week,unit,i,7))
      for(let selected=WHOLE;selected<parts.length;selected++){
        const s={p:defaults,sim,tab:4,selected,week,unit,lots,day:7,hours:4,node:0,revision:'R01'}
        const order=renderToStaticMarkup(React.createElement(BusinessDesk,{s,tr}))
        const design=renderToStaticMarkup(React.createElement(Desk,{s:{...s,page:1,explode:0},base:sim,tr}))
        if(en)assert.doesNotMatch(order+design,/[一-鿿]/)
        if(selected===WHOLE){
          for(const name of parts)assert.ok(order.includes(tr(name).replaceAll('&','&amp;'))&&design.includes(tr(name).replaceAll('&','&amp;')))
          assert.ok(order.includes(lots.filter(l=>l.state>=2).length+'/10'))
          assert.ok(order.includes(tr('演示主机装调|Play rig assembly')))
          assert.doesNotMatch(order+design,/aria-pressed="true"|MM-00|SP-01/)
          const response=answer('RD-'+unit,s,tr)
          assert.equal(response.selected,WHOLE)
          assert.equal(response.unit,unit)
        }else{
          assert.ok(order.includes(lots[selected].lot))
          if(selected!==4)assert.doesNotMatch(design,/中桅杆侧板|Mast side plate|Edit mast/)
        }
      }
    }
  }
})
test('The sheave welding cell aligns both cheeks and its torch, and scrubs independently of the ten mast stations',()=>{
  const root=new T.Group(),demo=cell(2,root,m,scene,defaults,layout(defaults),6)
  const pose=u=>{demo.update(u,u*60);root.updateMatrixWorld(true)}
  assert.equal(operation(2,6,0).names.length,4)
  assert.equal(operation(2,4,0).names.length,10)
  assert.ok(duration(2,defaults,run(defaults),6)<duration(2,defaults,run(defaults),4))
  pose(0)
  const front=root.getObjectByName('Front cheek'),rear=root.getObjectByName('Rear cheek')
  const initial=front.position.clone()
  for(const t of [.25,.31,.45,.48,.54,.78,.91,1]){
    pose(t)
    assert.ok(Math.abs(front.position.z-rear.position.z-.636)<1e-6)
    if(t>.3&&t<.54){
      const wire=root.getObjectByName('Contact wire').getWorldPosition(new T.Vector3())
      assert.ok(wire.distanceTo(demo.tip.position)<.001)
    }
  }
  pose(0)
  assert.deepEqual(front.position,initial)
})

test('Delivery investigation checks the same at-risk order with one resource change at a time',async()=>{
  const {Briefing}=await server.ssrLoadModule('/src/rig/Briefing.jsx')
  const {orderCode,due,unit:riskUnit}=sample
  const first=checkOrder(baseline,riskUnit)
  assert.equal(orderCode,'RD-050')
  assert.equal(first.ready,parts.length-1)
  assert.equal(first.end.waiting,baseline.gap)
  assert.equal(first.missing.length,1)
  assert.equal(first.missing[0].part,baseline.issue)
  for(const choice of interventions){
    const decision=reviewScene(5,sample,choice)
    const trial=evaluateWeek(defaults,decision.option),check=checkOrder(trial,riskUnit)
    assert.equal(decision.unit,riskUnit)
    assert.equal(trial.total,baseline.total)
    assert.deepEqual(trial.days,baseline.choices[choice].days)
    assert.equal(trial.teams+trial.vehicles,baseline.teams+baseline.vehicles+1)
    if(choice===1){
      assert.equal(trial.output,baseline.output)
      assert.ok(check.fitted>due)
      assert.equal(check.clearedOn,undefined)
      assert.equal(decision.stage,undefined)
    }else{
      assert.equal(trial.gap,0)
      assert.equal(check.fitted,5)
      assert.equal(check.clearedOn,6)
      assert.equal(check.ready,parts.length)
      assert.equal(decision.stage,5)
    }
    for(const en of [false,true]){
      const tr=label=>lang(label,en)
      for(let n=1;n<=5;n++){
        const s={stage:-1,review:sample,...reviewScene(n,sample,choice),week:n===5?trial:baseline,en}
        const html=renderToStaticMarkup(React.createElement(Briefing,{s,tr}))
        if(en)assert.doesNotMatch(html.replace('中文','').replace('>中<','><'),/[一-鿿]/)
        assert.doesNotMatch(html,/NaN|undefined|Invalid Date/)
        if([1,2,5].includes(n))assert.ok(html.includes(orderCode))
        if(n===5)assert.ok(html.includes(choice===1?'49':'12.28'))
        if(n===3){
          const [a,b]=segmentBounds(s)
          assert.equal(activeStep(2,a),4)
          assert.equal(activeStep(2,b),4)
        }
      }
    }
  }
})

test('A changed forecast drives the alert and never assigns a drive shortage to welding',async()=>{
  const {CampusAnchors}=await server.ssrLoadModule('/src/rig/CampusHud.jsx')
  const tr=name=>lang(name,false)
  const render=week=>renderToStaticMarkup(React.createElement(CampusAnchors,{s:{week,loads:[]},pins:{current:[]},tr}))
  const option={...options,order:55,extra:1,late:4}
  const week=evaluateWeek(defaults,option)
  const data=investigation(week,option,defaults)
  assert.equal(week.issue,7)
  assert.notEqual(data.orderCode,sample.orderCode)
  assert.equal(data.unit,week.output+1)
  assert.equal(data.before.missing[0].part,7)
  assert.ok(!data.welding)
  assert.ok(render(week).includes(week.promise.gap+' 台风险'))
  const ready=evaluateWeek(defaults,{...options,extra:1})
  assert.match(render(ready),/20 台风险/)
  const expedited=evaluateWeek({...defaults,dispatch:0,transit:1},{...options,extra:1})
  assert.match(render(expedited),/预计按期签收/)
  assert.doesNotMatch(render(expedited),/延期风险/)
  const revised={...options,order:64,vehicle:1},run2=evaluateWeek(defaults,revised)
  const review=investigation(run2,revised,defaults)
  assert.equal(review.trials.find(t=>t.i===2).option.vehicle,1)
  assert.equal(review.trials.find(t=>t.i===2).week.total,64)
})

test('The service-road lanes wrap continuously, with opposing traffic kept apart',async()=>{
  const {yardLane}=await server.ssrLoadModule('/src/rig/yardTraffic.js')
  const lanes=[yardLane(false),yardLane(true)]
  for(const lane of lanes){
    assert.ok(lane.total>800&&lane.total<1000)
    assert.deepEqual(lane.at(0),lane.at(lane.total))
    for(let i=0;i<lane.total;i+=.75){
      const a=lane.at(i),b=lane.at(i+.25)
      const dx=b.x-a.x,dz=b.z-a.z
      assert.ok(Math.hypot(dx,dz)>.24&&Math.hypot(dx,dz)<.251)
      assert.ok(Math.sin(a.yaw)*dx+Math.cos(a.yaw)*dz>.23)
    }
  }
  const north=lanes[0].at(100),opposite=lanes[1].at(-100)
  assert.ok(Math.abs(north.z-opposite.z)>5)
  assert.ok(Math.cos(north.yaw-opposite.yaw)<-.99)
})

test('Scene links remain available with folded controls and during order review',async()=>{
  const {SceneAccess,OfficeTargets,RigTargets}=await server.ssrLoadModule('/src/rig/CampusHud.jsx')
  for(const en of [false,true]){
    const tr=word=>lang(word,en)
    const render=(component,state)=>renderToStaticMarkup(React.createElement(component,{s:state,tr}))
    for(const [page,tab,stage,chapter] of [[0,0,-1],[1,0,-1],[2,0,-1],[2,1,-1],[2,2,-1],[2,3,-1],[2,4,-1],[3,0,-1],[3,0,2],[1,0,-1,2]]){
      const s={page,stage,tab,chapter,en,fold:true,sceneMenu:false}
      const closed=render(SceneAccess,s)
      assert.match(closed,/aria-expanded="false"/)
      assert.doesNotMatch(closed,/viewList/)
      const html=render(SceneAccess,{...s,sceneMenu:true})
      assert.match(html,/aria-expanded="true"/)
      const menu=html.split('class="viewList"')[1]?.split('</div></div>')[0]||''
      assert.ok(menu.includes(tr('工厂总览|Overview')))
      if(page===2&&tab===2){
        assert.ok(menu.includes(tr('生产车间|Shop floor')))
        for(const label of ['办公室全景|Office overview','物料准备|Materials','生产计划与交付|Planning &amp; delivery','班组与设备调度|Teams &amp; dispatch','生产异常协调|Exception response'])
          assert.ok(menu.includes(tr(label)),label)
      }else if(page===2){
        assert.ok(menu.includes(tr('制造办公室|Plant office')))
        assert.ok(menu.includes(tr('生产车间|Shop floor')))
      }else if(page===3&&stage<0){
        assert.ok(!menu.includes(tr('制造办公室|Plant office')))
        assert.ok(!menu.includes(tr('生产车间|Shop floor')))
      }else{
        assert.ok(menu.includes(tr('生产车间|Shop floor')))
      }
      for(const forbidden of ['产品与工艺设计|Product design','计划与仿真|Planning','套料编程|Nesting','单日试算|Shift','七日预测|Outlook','工单追踪|Order trace']){
        const term=tr(forbidden)
        assert.ok(!new RegExp(`(?:^|</svg>|>)${term}(?:<|$)`).test(menu),forbidden)
      }
      if(en)assert.doesNotMatch(html,/[一-鿿]/)
    }
    const consoles=render(OfficeTargets,{en})
    assert.equal(consoles.match(/<button/g).length,4)
    assert.ok(consoles.includes(tr('生产异常协调|Exception response')))
    const rig=render(RigTargets,{en})
    assert.ok(rig.includes(tr('零件备齐|Parts ready'))&&rig.includes(tr(stages[5])))
  }
})

test('Home markers stay continuous and the hall stays in frame across an entire idle orbit',async()=>{
  const {layoutLabels,bayMarkers}=await server.ssrLoadModule('/src/rig/anchorLayout.js')
  const axis=new T.Vector3(0,1,0),aim=new T.Vector3(0,1,0)
  const markers=[[6,-81,12,74],...bayMarkers.map((point,i)=>[i,...point])]
  for(const [w,h] of [[1920,1080],[1440,744],[1280,800],[1060,728],[800,600],[768,1024],[640,740],[430,840],[390,844],[375,667],[320,560],[840,390],[568,320],[1024,768],[1280,600],[360,640],[1366,768],[1536,864],[900,500],[920,630],[1180,640],[840,820],[700,420]]){
    const camera=new T.PerspectiveCamera(19,w/h,.1,3000)
    const distance=Math.max(194,334*h/w)*.5/Math.tan(19*Math.PI/360)
    camera.setViewOffset(w,h,0,w<=600?-.012*h:0,w,h)
    for(const en of [false,true]){
      let layout={}
      for(let angle=0;angle<=360;angle+=.25){
        camera.position.set(-1.23,.92,1).normalize().applyAxisAngle(axis,angle*Math.PI/180).multiplyScalar(distance).add(aim)
        camera.lookAt(aim);camera.updateMatrixWorld()
        for(const x of [-108,108])for(const y of [0,28])for(const z of [-64,64]){
          const p=new T.Vector3(x,y,z).project(camera)
          assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<.85)
        }
        const points=markers.map(([i,x,y,z])=>{
          const p=new T.Vector3(x,y,z).project(camera)
          return {i,x:(1+p.x)*w/2,y:(1-p.y)*h/2}
        })
        const prev=layout
        layout=layoutLabels(points,w,h,en)
        assert.equal(Object.keys(layout).length,markers.length)
        for(const {i,x,y} of points){
          const {a,b,rect}=layout[i]
          assert.ok(Math.abs(rect.l+rect.r-2*(x+a))<.001&&Math.abs(rect.t+rect.b-2*(y+b))<.001)
          if(!prev[i])continue
          const delta=Math.hypot(rect.l-prev[i].rect.l,rect.t-prev[i].rect.t)
          assert.ok(delta<5,`Jump at ${w}x${h}, angle ${angle}, marker ${i}: ${delta}px`)
        }
        const rects=Object.values(layout).map(v=>v.rect)
        for(const [i,a] of rects.entries()){
          assert.ok(a.l>=0&&a.t>0&&a.r<=w&&a.b<h)
          const compact=h<=680||w<=930,short=h<=500
          const top=short?44:w<790?55:Math.min(86,Math.max(58,h*.08))
          const right=short?37:compact?(w<411?43:57):Math.max(18,w*.021)+66
          const bottom=top+(short?31:compact?103:147)
          assert.ok(a.l>=right||a.b<=top||a.t>=bottom,`Map controls at ${w}x${h}, angle ${angle}`)
          for(const b of rects.slice(i+1))assert.ok(a.l>=b.r||a.r<=b.l||a.t>=b.b||a.b<=b.t,[w,h,angle,en].join('/'))
          for(const {x,y} of points)assert.ok(x<=a.l||x>=a.r||y<=a.t||y>=a.b)
        }
      }
    }
  }
})
test('Route viewer exercises every operation in the seven illustrative lines with finite, animated transforms',async()=>{
  const {routeCell,routeOperation,nextOperation}=await server.ssrLoadModule('/src/rig/routeCell.js')
  const {routesByLine}=await server.ssrLoadModule('/src/rig/productionRoutes.js')
  for(const [line,spec] of Object.entries(routesByLine)){
    let step=[0,0],n=0
    while(step){
      const op=routeOperation(line,...step),root=new T.Group()
      const c=routeCell(root,m,scene,defaults,layout(defaults),op)
      assert.ok(op.mode,op.label)
      const snapshots=new Set()
      for(const u of [0,.35,.72,1]){
        c.update(u,u*10,0,12)
        root.updateMatrixWorld(true)
        const sample=[]
        root.traverse(v=>{
          if(!v.isMesh)return
          assert.ok(v.matrixWorld.elements.every(Number.isFinite),op.label)
          sample.push(v.visible,...v.matrixWorld.elements)
        })
        snapshots.add(sample.join(','))
      }
      assert.ok(snapshots.size>1,op.label)
      step=nextOperation(line,...step);n++
    }
    assert.equal(n,spec.sections.flatMap(s=>s.steps).length)
  }
})

test('Pavement and road paint receive shadows without periodic or emissive bands',async()=>{
  const {grounds}=await server.ssrLoadModule('/src/rig/grounds.js')
  const scene=new T.Group()
  grounds(scene,m)
  const surfaces=scene.getObjectByName('Industrial estate').children.filter(o=>o.material?.isMeshStandardMaterial)
  assert.equal(surfaces.length,2)
  for(const {material,receiveShadow} of surfaces){
    assert.ok(receiveShadow&&material.roughness>.9&&!material.roughnessMap)
    assert.equal(material.emissive.getHex(),0)
    const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'}
    material.onBeforeCompile(shader)
    assert.doesNotMatch(shader.fragmentShader,/outgoingLight\s*\+=|\b(?:cos|sin|mod)\(/)
    assert.match(shader.fragmentShader,/#include <opaque_fragment>/)
  }
})

test('Frame fit-up, welding and finishing keep the operator and deposited metal on the same playhead',()=>{
  const root=new T.Group(),stage=cell(2,root,m,scene,defaults,layout(defaults),6)
  const at=u=>{stage.update(u,u*60,0,5);root.updateMatrixWorld(true)}
  const object=name=>root.getObjectByName(name)
  const pos=name=>object(name).getWorldPosition(new T.Vector3())
  const front=root.children.filter(o=>o.name==='Weld pass')[1]
  const cap=front.getObjectByName('Weld ripples')
  const dress=front.getObjectByName('Dressed seam')
  checkRobot(object('Articulated welder'))
  const pose=()=>['Optical pod','Left foot','Right foot','Hand contact'].map(name=>object(name).matrixWorld.toArray())
  at(0)
  assert.equal(object('Lifting yoke').visible,true)
  assert.equal(object('Hand torch').visible,false)
  assert.equal(object('Angle grinder').visible,false)
  assert.equal(cap.count,0)
  at(.4)
  assert.equal(object('Articulated welder').visible,false)
  assert.equal(object('Lifting yoke').visible,false)
  at(.69)
  const half=cap.count
  const mid=pose()
  assert.ok(half>0&&!dress.visible)
  assert.ok(pos('Hand contact').distanceTo(stage.tip.position)<1e-6)
  assert.ok(object('Hand torch').visible&&!object('Angle grinder').visible)
  let left=0,right=0
  for(let i=0;i<80;i++){
    at(.608+i*.002)
    const a=pos('Left foot').y,b=pos('Right foot').y
    assert.ok(Math.min(a,b)<1e-6)
    left=Math.max(left,a);right=Math.max(right,b)
    assert.ok(pos('Hand contact').distanceTo(stage.tip.position)<1e-6)
  }
  assert.ok(left>.045&&right>.045)
  at(.8)
  assert.ok(cap.count>half&&object('Angle grinder').visible&&!object('Hand torch').visible)
  const full=cap.count
  at(.9)
  assert.ok(dress.visible&&cap.count>0&&cap.count<full)
  assert.ok(pos('Grinding contact').distanceTo(stage.tip.position)<1e-6)
  at(1)
  assert.equal(cap.count,0)
  assert.ok(dress.visible)
  at(.69)
  assert.deepEqual(pose(),mid)
  assert.equal(cap.count,half)
  assert.equal(dress.visible,false)
})

test('Humanoid robots on the other fabrication routes have grounded feet and follow the work, including short lug passes',async()=>{
  const {routeCell,routeOperation}=await server.ssrLoadModule('/src/rig/routeCell.js')
  for(const [line,b,j] of [['MM',0,5],['MM',0,7],['MM',1,1],['UM',0,4],['LM',0,2],['BX',2,3],['SF',2,1]]){
    const op=routeOperation(line,b,j),root=new T.Group()
    const stage=routeCell(root,m,scene,defaults,layout(defaults),op)
    const point=name=>root.getObjectByName(name).getWorldPosition(new T.Vector3())
    const at=u=>{stage.update(u,u*10,0,4);root.updateMatrixWorld(true)}
    at(.24)
    const start=stage.manualAim.x
    const tip=op.mode==='grind'?'Grinding contact':'Hand contact'
    if(line==='MM')assert.ok(point(tip).distanceTo(stage.tip.position)<1e-6)
    at(.76)
    assert.ok(Math.abs(stage.manualAim.x-start)>.7)
    assert.ok(root.getObjectByName('Articulated welder').visible)
    assert.ok(Math.min(point('Left foot').y,point('Right foot').y)<1e-6)
    if(line==='MM')assert.ok(point(tip).distanceTo(stage.tip.position)<1e-6)
    if(line==='MM'&&j===7){
      at(.50)
      assert.ok(point(tip).y>stage.tip.position.y+.05)
    }
    root.traverseVisible(o=>{
      if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
    })
  }
})

function previewStation(i,changes={}){
  const p={...defaults,...changes},root=new T.Group()
  const station=cell(i,root,m,scene,p,layout(p),WHOLE)
  function at(u){
    station.update(u,60*u)
    root.updateMatrixWorld(true)
  }
  return {root,station,at,part:name=>root.getObjectByName(name)}
}
const globalPoint=o=>o.getWorldPosition(new T.Vector3())

test('Control operators and the assembly crew have articulated grips, grounded feet and repeatable poses',()=>{
  for(const i of [0,1,3,4,5]){
    const {root,station,at}=previewStation(i)
    const crew=root.getObjectsByProperty('name','Station technician')
    assert.equal(crew.length,i===5?2:1)
    for(const actor of crew){
      checkRobot(actor)
      const sample=u=>{
        at(u)
        for(const side of ['Left','Right']){
          const boot=actor.getObjectByName(side+' foot')
          assert.ok(Math.abs(globalPoint(boot).y)<1e-6)
        }
        const shot=station.shot()
        assert.ok(shot.span>0&&shot.width>0&&shot.eye.length()>.1)
        return globalPoint(actor.getObjectByName('Right gripper'))
      }
      const a=sample(.047)
      assert.ok(sample(.89).distanceTo(a)>.02)
      assert.ok(a.distanceTo(sample(.047))<1e-7)
    }
  }
})

test('The cutting tip tracks both holes and the lifted blank retains the full kerf on seek',()=>{
  const {station:c,part,at}=previewStation(0,{slot:3,hole:158})
  for(const u of [.18,.36,.611]){
    at(u)
    const tip=globalPoint(part('Jet exit'))
    assert.ok(tip.distanceTo(c.tool)<.009)
    assert.equal(c.liftFrame.visible,false)
  }
  at(.98)
  const heat=part('Heat tint 3')
  assert.equal(heat.geometry.drawRange.count,heat.geometry.index.count)
  assert.ok(c.liftFrame.visible)
  assert.ok(Math.abs(c.picks[0].position.y+.016-c.liftFrame.position.y)<1e-6)
  assert.ok(c.rests.every(o=>o.position.y<c.pivot.y-.7))
  at(.05)
  assert.equal(heat.geometry.drawRange.count,0)
  assert.ok(c.rests.every(o=>o.position.y>c.pivot.y-.01))
})

test('Machining stock, stops and both face traverses remain synchronized with the tool',()=>{
  for(const length of [4400,5500]){
    for(const i of [1,3]){
      const {part,at}=previewStation(i,{length})
      at(.01)
      const jaw=part('Hydraulic stop'),open=jaw.position.y
      at(.37)
      assert.ok(jaw.position.y<open-.16&&part('Machining chips').visible)
      if(i===1){
        const stock=part('Edge allowance'),land=part('Bevel land')
        assert.ok(Math.abs(land.scale.x+stock.scale.x-length/1000)<1e-6)
        assert.ok(Math.abs(globalPoint(stock).x-globalPoint(part('Edge contact')).x)<1e-6)
        at(.94)
        assert.ok(!stock.visible)
      }else{
        const first=part('Milled face 1'),last=part('Milled face 2')
        assert.ok(first.visible&&!last.visible)
        assert.ok(Math.abs(part('Flange contact').position.x-length/2000-.0446)<1e-6)
        at(.66)
        assert.equal(first.userData.travel,1)
        assert.ok(last.visible&&last.userData.travel<1)
        at(.94)
        assert.equal(last.userData.travel,1)
      }
      assert.ok(!part('Machining chips').visible)
      at(.02)
      assert.ok(i===1?!part('Bevel land').visible:!part('Milled face 1').visible)
    }
  }
})

test('Both atomizers reach the moving spray origins and coated parts clear the curing door',()=>{
  for(const length of [4400,4800,5500])for(const passes of [1,2]){
    const {root,station:c,at}=previewStation(4,{length,passes})
    const tips=root.getObjectsByProperty('name','Atomizer lip')
    assert.equal(tips.length,2)
    for(const u of [.17,.198,.32,.39,.49,.608]){
      at(u)
      assert.ok(c.spray.visible)
      for(const [j,tip] of tips.entries()){
        const expected=c.sprayTip.clone()
        if(j)expected.z*=-1
        assert.ok(globalPoint(tip).distanceTo(expected)<.001)
      }
    }
    at(1)
    assert.equal(c.spray.visible,false)
    assert.ok(c.focus.position.x-length/2000>2.3)
    assert.ok(c.focus.position.x+length/2000+.06<8.15)
    assert.ok(c.gates.every(g=>Math.abs(g.position.z)<.89))
    at(0)
    assert.ok(c.cursor.value<-length/2000&&c.back.value>length/2000)
  }
})

test('Hoist follows the selected mast height and the torque socket engages two different wheel studs',()=>{
  for(const length of [4400,5500]){
    const {at,part}=previewStation(5,{length})
    for(const start of fitTimes.slice(1)){
      at(start-1e-7)
      const previous=part('Lifting block').position.clone()
      at(start)
      assert.ok(previous.distanceTo(part('Lifting block').position)<1e-4)
    }
    at(.453)
    const hook=part('Lifting block'),mast=part('Middle')
    const ref=mast.localToWorld(new T.Vector3(3.117,10.29,0))
    assert.ok(Math.abs(ref.x-hook.position.x)<1e-6&&Math.abs(hook.position.y-ref.y-1.33-.241*1.35)<1e-6)
    at(.48)
    const seated=mast.position.clone()
    at(.487)
    assert.ok(mast.position.equals(seated))
    for(const [k,u] of [.8855,.9325].entries()){
      at(u)
      const a=(k+1)*Math.PI/5
      const stud=new T.Vector3(-2.305+.257*Math.cos(a),.62+.257*Math.sin(a),1.992)
      assert.ok(globalPoint(part('Drive socket')).distanceTo(stud)<.001)
    }
    at(.43)
    assert.equal(part('Torque wrench').visible,false)
  }
})

function checkRobot(actor){
  assert.equal(actor.userData.kind,'humanoid')
  assert.ok(actor.getObjectByName('Optical pod').userData.sensor)
  assert.equal(actor.getObjectsByProperty('name','Elbow drive').length,2)
  assert.equal(actor.getObjectsByProperty('name','Knee drive').length,2)
  const finishes=new Set()
  actor.traverse(o=>{if(o.isMesh)finishes.add(o.material.name)})
  for(const finish of ['Ceramic shell','Optical glass','Machined ring','Motor housing','Status inlay'])assert.ok(finishes.has(finish))
}

test('The distant chassis replaces the entire previous character subtree',()=>{
  const o=scene.getObjectByName('Operator')
  assert.equal(o.userData.kind,'humanoid')
  assert.ok(o.getObjectByName('Chassis')&&o.getObjectByName('Optical_pod'))
  o.traverse(p=>assert.doesNotMatch(p.name,/Sleeve|Jacket|Glove|Boot|Workwear|Leather/i))
  const bounds=new T.Box3().setFromObject(o)
  assert.ok(bounds.max.y>1.63&&bounds.max.y<1.82&&Math.abs(bounds.min.y)<.005)
})

test('Humanoid routes preserve the separate industrial arm timing across all seven lines',async()=>{
  const {cellArm,humanoid}=await import('../src/rig/simulation.js')
  const {routesByLine,lineSchedule}=await import('../src/rig/productionRoutes.js')
  const {routeOperation}=await server.ssrLoadModule('/src/rig/routeCell.js')
  let steps=0,mobile=0,arms=0
  for(const line of Object.keys(routesByLine)){
    const actual=lineSchedule(line,{...defaults,weld:3})
    for(const [b,lane] of actual.sections.entries())for(const [j,op] of lane.operations.entries()){
      const r=routeOperation(line,b,j)
      assert.doesNotMatch(r.owner+r.label,/人工|Manual/)
      assert.equal(op.automated,r.owner===cellArm)
      assert.equal(r.auto,op.automated)
      assert.equal(op.duration,r.minutes*(r.auto?2:1))
      if(r.owner===humanoid)mobile++
      if(r.auto)arms++
      steps++
    }
  }
  assert.equal(steps,70)
  assert.ok(mobile>0&&arms>0)
})

test('Welding optics stay optional and sheave spatter, wire and fume follow a reversible clock',async()=>{
  const {weldOptics}=await server.ssrLoadModule('/src/rig/weldOptics.js')
  assert.equal(weldOptics({isWebGLRenderer:true,extensions:{has:()=>false}}),null)
  const root=new T.Group(),stage=cell(2,root,m,scene,defaults,layout(defaults),6)
  const at=u=>{stage.update(u,u*60,0,5);root.updateMatrixWorld(true)}
  const find=name=>root.getObjectByName(name)
  const pool=find('Active weld pool'),smoke=find('Weld fume'),spatter=find('Hot particles')
  assert.ok(find('Sheave datum bench'))
  assert.ok(!find('Fixture'))
  at(.1);assert.equal(pool.visible,false)
  for(const [u,tool] of [[.4,'Contact wire'],[.68,'Hand contact'],[.91,'Grinding contact']]){
    at(u)
    assert.ok(pool.visible)
    assert.equal(smoke.visible,u<.8)
    assert.equal(spatter.count,u<.8?52:84)
    assert.ok(find(tool).getWorldPosition(new T.Vector3()).distanceTo(pool.position)<1e-5)
    const sample=spatter.instanceMatrix.array.slice(0,16*spatter.count)
    assert.ok(sample.every(Number.isFinite))
    at(1);assert.equal(pool.visible,false)
    at(u);assert.deepEqual(spatter.instanceMatrix.array.slice(0,16*spatter.count),sample)
  }
})

test('Shop effects follow the active tool, including a backward seek',()=>{
  const cut=previewStation(0),jet=cut.part('Cutting jet')
  for(const u of [.18,.98,.18]){
    cut.at(u)
    assert.equal(jet.visible,u===.18)
    assert.equal(cut.station.emitter.intensity>0,jet.visible)
    assert.ok(jet.position.distanceTo(cut.station.tool)<1e-6)
  }
  const coat=previewStation(4),clouds=coat.root.getObjectsByProperty('name','Spray mist')
  assert.equal(clouds.length,2)
  const tips=coat.root.getObjectsByProperty('name','Atomizer lip')
  for(const u of [.34,1,.46,0]){
    coat.at(u)
    for(const [i,cloud] of clouds.entries()){
      assert.equal(cloud.visible,coat.station.spray.visible)
      if(cloud.visible)assert.ok(cloud.localToWorld(new T.Vector3(0,.5,0)).distanceTo(globalPoint(tips[i]))<.001)
    }
  }
})

test('The first projection resumes partial edges without duplicating wires or changing solid views',()=>{
  const product=rigModel(scene,true)
  product.edges(1,-1)
  assert.equal(product.outlines.length,0,'a partial wire must not be attached')
  product.edges(1)
  const wire=product.outlines[0]
  assert.equal(wire.visible,false)
  product.edges(2)
  product.sync(defaults,layout(defaults),WHOLE,0,null,true)
  assert.equal(product.outlines[0],wire)
  assert.equal(product.outlines.length,product.units.length)
  assert.ok(product.outlines.every(w=>w.visible))
  product.sync(defaults,layout(defaults),WHOLE,0,null,false,true,0)
  assert.ok(product.outlines.every(w=>!w.visible))
})

test('Resuming a partially prepared cutting station preserves tool motion, transfer and contour lengths',async()=>{
  const {cuttingCellSteps}=await server.ssrLoadModule('/src/rig/surfaceCells.js')
  const plan=layout(defaults)
  const root=new T.Group(),build=cuttingCellSteps(root,m,defaults,plan)
  for(let n=0;n<4;n++)assert.equal(build.next().done,false)
  const bed=root.children[0]
  let step
  do{step=build.next()}while(!step.done)
  const resumed=step.value,live=cell(0,new T.Group(),m,scene,defaults,plan,WHOLE)
  assert.equal(root.children[0],bed)
  assert.equal(resumed.tracks.length,3)
  for(const {route} of resumed.tracks){
    const length=route.curves.reduce((n,line)=>n+line.v1.distanceTo(line.v2),0)
    assert.ok(Math.abs(length-route.getLength())<1e-9)
  }
  for(const u of [.2,.37,.62,.97,.18]){
    resumed.update(u,u)
    live.update(u,u)
    assert.ok(resumed.tool.distanceTo(live.tool)<1e-8)
    assert.ok(resumed.liftFrame.position.distanceTo(live.liftFrame.position)<1e-8)
    assert.ok(resumed.picks[0].position.distanceTo(live.picks[0].position)<1e-8)
  }
  const aborted=new T.Group(),other=cuttingCellSteps(aborted,m,defaults,plan)
  other.next()
  const count=aborted.children.length
  other.return()
  assert.equal(other.next().done,true)
  assert.equal(aborted.children.length,count)
})

test('A staged weld fixture reaches the same torch pose after a direct entry or interrupted warm-up',async()=>{
  const {frameCellSteps}=await server.ssrLoadModule('/src/rig/frameCell.js')
  const root=new T.Group(),build=frameCellSteps(root,m)
  assert.equal(build.next().done,false)
  assert.equal(build.next().done,false)
  let result
  do{result=build.next()}while(!result.done)
  const live=cell(2,new T.Group(),m,scene,defaults,layout(defaults),6)
  for(const u of [.05,.35,.9,.24]){
    result.value.update(u,u*60)
    live.update(u,u*60)
    assert.ok(result.value.tip.position.distanceTo(live.tip.position)<1e-7)
    assert.ok(result.value.manualAim.distanceTo(live.manualAim)<1e-7)
  }
})

test('Background GPU work restores layers, scissor, shadow and scene even if a warm-up draw fails',async()=>{
  const {workshopOptics}=await server.ssrLoadModule('/src/rig/weldOptics.js')
  const world=new T.Scene(),camera=new T.PerspectiveCamera(),root=new T.Group()
  const start=new T.Vector4(11,13,21,24),rect=start.clone()
  let target=null,testEnabled=false
  const renderer={
    isWebGLRenderer:true,extensions:{has:()=>true},shadowMap:{needsUpdate:true},
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t},
    getScissor:v=>v.copy(rect),getScissorTest:()=>testEnabled,
    setScissor:(...args)=>args.length===1?rect.copy(args[0]):rect.set(...args),
    setScissorTest:enabled=>{testEnabled=enabled},
    render(){
      assert.equal(testEnabled,true)
      assert.equal(renderer.shadowMap.needsUpdate,false)
      throw new Error('interrupted')
    }
  }
  for(let j=0;j<5;j++){
    const mat=new T.MeshBasicMaterial()
    mat.customProgramCacheKey=()=>String(j)
    root.add(new T.Mesh(new T.BoxGeometry(),mat))
  }
  root.visible=false
  const effect=workshopOptics(renderer)
  for(const connected of [false,true]){
    if(connected)world.add(root)
    assert.throws(()=>effect.primeCell(root,camera,world).next(),/interrupted/)
    assert.ok(root.children.every(o=>o.layers.mask===1))
    assert.equal(root.visible,false)
    assert.equal(root.parent,connected?world:null)
    assert.equal(target,null)
    assert.equal(testEnabled,false)
    assert.ok(rect.equals(start))
    assert.equal(renderer.shadowMap.needsUpdate,true)
  }
  effect.dispose()
})
