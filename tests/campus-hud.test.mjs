import {test} from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true}
})

const {CampusHud,CampusSettings,ViewDock}=await server.ssrLoadModule('/src/rig/CampusHud.jsx')
const {BusinessDesk}=await server.ssrLoadModule('/src/rig/Control.jsx')
const {idleMotion}=await server.ssrLoadModule('/src/rig/idleMotion.js')
const {defaults,run,shiftLoads}=await server.ssrLoadModule('/src/rig/simulation.js')
const {options,evaluateWeek}=await server.ssrLoadModule('/src/rig/horizon.js')
const tr=label=>label?.split('|')[0]||''

function makeState(extra={}){
  const sim=run(defaults)
  return {
    page:0,tab:0,stage:-1,top:false,flow:false,layer:0,over:-1,menu:false,rail:false,
    autoMotion:true,autoOrbit:true,reducedMotion:false,campusAdjusted:false,campusTour:null,
    week:evaluateWeek(defaults,options),loads:shiftLoads(sim),sim,p:defaults,applied:defaults,
    option:options,appliedOption:options,revision:'R01',changed:false,unit:1,day:7,
    officeDesk:-1,dispatchBatch:false,stock:{pending:[]},
    ...extra
  }
}

test('ViewDock keeps only the three factory views and shows resetCampus only after camera adjustment',()=>{
  const defaultClosed=renderToStaticMarkup(React.createElement(ViewDock,{s:makeState({campusAdjusted:false,menu:true}),tr,set(){},reset(){}}))
  assert.doesNotMatch(defaultClosed,/resetCampus/)
  assert.ok(defaultClosed.includes('厂区鸟瞰'))
  assert.ok(defaultClosed.includes('车间剖视'))
  assert.ok(defaultClosed.includes('总平面'))
  assert.doesNotMatch(defaultClosed,/工艺流向|研发中心|计划与仿真|生产执行|生产车间|motionToggle/)

  const adjusted=renderToStaticMarkup(React.createElement(ViewDock,{s:makeState({campusAdjusted:true}),tr,set(){},reset(){}}))
  assert.match(adjusted,/resetCampus/)
})

test('CampusSettings decouples auto-orbit and site traffic toggles',()=>{
  const html=renderToStaticMarkup(React.createElement(CampusSettings,{
    s:makeState({autoOrbit:false,autoMotion:true}),tr,set(){}
  }))
  assert.ok(html.includes('id="campusSettings"'))
  assert.match(html,/aria-pressed="false"[^>]*>镜头自动环绕/)
  assert.match(html,/aria-pressed="true"[^>]*>厂区车辆与行车动态/)
})

test('idleMotion independently toggles camera orbit and site traffic on aerial overview',()=>{
  const prevDoc=globalThis.document
  globalThis.document={addEventListener(){},removeEventListener(){}}
  try{
    const dummyControls={addEventListener(){},removeEventListener(){},object:{position:{sub(){return this},applyAxisAngle(){return this},add(){return this}},lookAt(){}},target:{}}
    const m=idleMotion(null,dummyControls,dummyControls,()=>{})
    const bothOff=m.active({page:0,flow:false,top:false,autoMotion:false,autoOrbit:false},5000,false)
    assert.equal(bothOff.live,false)
    const siteOnly=m.active({page:0,flow:false,top:false,autoMotion:true,autoOrbit:false},5000,false)
    assert.equal(siteOnly.live,true)
    assert.equal(siteOnly.home,0)
    m.active({page:0,flow:false,top:false,autoMotion:false,autoOrbit:true},5000,false)
    const orbitOnly=m.active({page:0,flow:false,top:false,autoMotion:false,autoOrbit:true},8500,false)
    assert.equal(orbitOnly.live,true)
    assert.ok(orbitOnly.home>0)
    m.dispose()
  }finally{
    globalThis.document=prevDoc
  }
})

test('CampusHud renders tour narration, exit control, and desktop load percentages',()=>{
  const touring=renderToStaticMarkup(React.createElement(CampusHud,{
    s:makeState({layer:1,campusTour:{index:0,playing:true}}),tr,set(){},reset(){},playCampusTour(){},stopCampusTour(){}
  }))
  assert.ok(touring.includes('暂停导览'))
  assert.ok(touring.includes('退出导览'))
  assert.ok(touring.includes('1 / 7'))
  assert.ok(touring.includes('进入该区域'))
  assert.match(touring,/<small>\d+%<\/small>/)
})

test('ViewDock shows active cutaway label and buildings split removable roof from intact perimeter walls',async()=>{
  const T=await import('three')
  const {buildings}=await server.ssrLoadModule('/src/rig/buildings.js')
  const flowDock=renderToStaticMarkup(React.createElement(ViewDock,{s:makeState({flow:true}),tr,set(){},reset(){}}))
  assert.ok(flowDock.includes('车间剖视'))
  assert.match(flowDock,/aria-pressed="true"/)

  const prevDoc=globalThis.document
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})}
  try{
    const root=new T.Group()
    const update=buildings(root)
    const shell=root.getObjectByName('Main plant shell')
    const walls=root.getObjectByName('Main plant walls')
    const roof=root.getObjectByName('Main plant roof')
    assert.ok(shell&&walls&&roof)
    update({page:0,top:false,flow:true},300,1,0,0)
    assert.equal(shell.visible,true)
    assert.equal(walls.visible,true)
    assert.equal(roof.visible,false)
    update({page:0,top:false,flow:false},300,1,0,1)
    assert.equal(roof.visible,true)
  }finally{
    globalThis.document=prevDoc
  }
})

test('idleMotion preserves aerial orbit without resetting when toggling flow cutaway',()=>{
  const prevDoc=globalThis.document
  globalThis.document={addEventListener(){},removeEventListener(){}}
  try{
    const dummyControls={addEventListener(){},removeEventListener(){},object:{position:{sub(){return this},applyAxisAngle(){return this},add(){return this}},lookAt(){}},target:{}}
    const m=idleMotion(null,dummyControls,dummyControls,()=>{})
    m.active({page:0,flow:false,top:false,autoMotion:true,autoOrbit:true},1000,false)
    const before=m.active({page:0,flow:false,top:false,autoMotion:true,autoOrbit:true},5000,false)
    const after=m.active({page:0,flow:true,top:false,autoMotion:true,autoOrbit:true},5050,false)
    assert.ok(before.home>0)
    assert.ok(after.home>0)
    assert.equal(after.live,true)
    m.dispose()
  }finally{
    globalThis.document=prevDoc
  }
})

test('Office directory has one destination per room area with the timeline under planning',t=>{
  t.after(()=>server.close())
  const s=makeState({page:2,tab:2,office:true})
  const html=renderToStaticMarkup(React.createElement(BusinessDesk,{
    s,tr,set(){},go(){},trace(){},receipts(){},apply(){},restore(){},choose(){},start(){},
    engineering:{release:null,applied:null,inbox:{}}
  }))
  assert.ok(html.includes('预计完工'))
  assert.ok(html.includes('按期签收'))
  assert.ok(html.includes('产量时间轴'))
  assert.equal((html.match(/<button/g)||[]).length,5) // four areas and panel collapse
  assert.match(html,/物料准备.*生产计划与交付.*班组与设备调度.*生产异常协调/s)
  assert.doesNotMatch(html,/officeTimeline|plantException|查看排产与交付预测/)
})
