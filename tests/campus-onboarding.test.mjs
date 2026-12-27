import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-campus-onboarding-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx')||id.endsWith('/rig/PlantWeld.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testOnboardingHooks`
      )
      if(id.endsWith('/rig/EngineeringFloor.jsx'))return source.replace(
        "import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'",
        `import React from 'react'\nconst {useEffect,useLayoutEffect,useMemo,useRef,useState}=globalThis.testOnboardingHooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testOnboardingHooks={
  useState(init){const i=idx++;if(!slots[i])slots[i]={v:typeof init==='function'?init():init};return [slots[i].v,a=>slots[i].v=typeof a==='function'?a(slots[i].v):a]},
  useRef:v=>slots[idx++]??={current:v},
  useEffect(){},
  useLayoutEffect(){},
  useMemo:f=>f()
}

const {App}=await server.ssrLoadModule('/src/rig/App.jsx')
const {STORAGE_KEY,onboardingSteps,contextualTips,emptyOnboarding,loadOnboarding,saveOnboarding,clearOnboarding,detectOnboarding,dismissTip,activeTipFor,onboardingSummary}=await server.ssrLoadModule('/src/rig/campusOnboarding.js')
const state=()=>slots[0].v

function render(){
  idx=0
  tree=App()
  markup=renderToStaticMarkup(tree)
  return markup
}

function collectButtons(o,items=[]){
  if(!o||typeof o!=='object')return items
  if(Array.isArray(o)){for(const a of o)collectButtons(a,items);return items}
  if(!o.props||o.props.hidden)return items
  if(typeof o.type==='function'){
    const k=idx
    if(o.type.name==='EngineeringFloor')idx=100
    if(o.type.name==='OfficeStudy')idx=150
    collectButtons(o.type(o.props),items)
    idx=k
    return items
  }
  if(o.type==='button')items.push([renderToStaticMarkup(o).replace(/<[^>]+>/g,'').trim(),o.props])
  collectButtons(o.props.children,items)
  return items
}

function click(text){
  const match=collectButtons(tree).find(([t])=>t===text||t.includes(text))
  assert.ok(match,`Button not found: ${text}`)
  match[1].onClick({stopPropagation(){}})
  return render()
}

function clickLabel(label){
  const match=collectButtons(tree).find(([,p])=>p['aria-label']===label)
  assert.ok(match,`Button aria-label not found: ${label}`)
  match[1].onClick({stopPropagation(){}})
  return render()
}

function setState(patch){
  slots[0].v={...slots[0].v,...patch}
  return render()
}

function withStorage(fn){
  const store=new Map(),prev=globalThis.localStorage
  globalThis.localStorage={
    getItem:k=>store.has(k)?store.get(k):null,
    setItem:(k,v)=>store.set(k,String(v)),
    removeItem:k=>store.delete(k)
  }
  try{return fn(store)}finally{globalThis.localStorage=prev}
}

test('campusOnboarding persists, validates corrupt JSON and resets cleanly',()=>{
  withStorage(store=>{
    assert.deepEqual(loadOnboarding(),emptyOnboarding())
    assert.equal(onboardingSteps.length,5)

    // Corrupt storage falls back safely
    store.set(STORAGE_KEY,'{not-json')
    assert.deepEqual(loadOnboarding(),emptyOnboarding())

    // Save and reload ignores unknown keys
    saveOnboarding({done:{layers:true,unknown:true},dismissed:{x:true}})
    assert.deepEqual(loadOnboarding(),{done:{layers:true},dismissed:{x:true}})

    // detectOnboarding returns same ref when nothing new matches
    const same=detectOnboarding({page:0,layer:0,onboarding:emptyOnboarding()})
    const next=detectOnboarding({page:0,layer:2,onboarding:same})
    assert.notEqual(next,same)
    assert.equal(next.done.layers,true)
    assert.equal(detectOnboarding({page:0,layer:2,onboarding:next}),next)
    assert.equal(onboardingSummary(next).completed,1)
    assert.equal(onboardingSummary(next).allDone,false)

    // Clear removes persisted state
    const cleared=clearOnboarding()
    assert.equal(store.has(STORAGE_KEY),false)
    assert.equal(onboardingSummary(cleared).completed,0)
  })
})

test('overview floating capsule, action beacons, natural auto-check and reset flow work in ZH and EN',()=>{
  withStorage(()=>{
    slots=[]
    render()

    // Resting overview: floating 0/5 pill, unvisited R&D dot, action-oriented beacons
    assert.match(markup,/class="campusGuide floating"/)
    assert.match(markup,/class="campusGuidePill"[^>]*>.*?新手探索.*?<code>0\/5<\/code>/s)
    assert.match(markup,/class="rdUnreadDot"/)
    assert.match(markup,/点此协调排产/)
    assert.match(markup,/点此调参模拟/)
    assert.doesNotMatch(markup,/class="beaconActionPill"[^>]*>[^<]*(节拍|待焊)/)
    assert.doesNotMatch(contextualTips.map(t=>t.text).join('\n'),/节拍/)

    // Expand checklist card and inspect all 5 steps
    click('新手探索')
    assert.equal(state().guideOpen,true)
    assert.match(markup,/class="campusGuideCard"/)
    for(const label of ['切换厂区图层','协调交付与异常','车间工位模拟','视角与全厂导航','认识研发中心']){
      assert.ok(markup.includes(label),`Missing step: ${label}`)
    }

    // Check English rendering of expanded card with zero Chinese leaks
    clickLabel('English')
    assert.match(markup,/Factory quick start/)
    assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)
    clickLabel('中文')

    // 1. Switch site layers (auto-checks layers)
    click('物料流向')
    assert.equal(state().onboarding.done.layers,true)
    assert.match(markup,/<code>1\/5<\/code>/)

    // 2. Enter office & open area (auto-checks office, switches to compact header trigger)
    click('制造办公室')
    assert.doesNotMatch(markup,/class="campusGuidePill"/)
    assert.match(markup,/class="campusGuideTrigger"/)
    click('生产计划与交付')
    assert.equal(state().onboarding.done.office,true)
    assert.equal(state().onboarding.dismissed.officeBeacon,true)
    assert.match(markup,/class="campusGuideTrigger"[^>]*>.*?<code>2\/5<\/code>/s)

    // 3. Enter welding work cell and open Parameter simulation (auto-checks cell)
    click('返回厂区总览')
    assert.doesNotMatch(markup,/点此协调排产/)
    assert.match(markup,/点此调参模拟/)
    click('结构件焊接')
    assert.equal(state().onboarding.dismissed.weldBeacon,true)
    click('参数模拟')
    assert.equal(state().onboarding.done.cell,true)
    click('返回厂区总览')
    assert.doesNotMatch(markup,/点此调参模拟/)
    click('结构件焊接')

    // 4. Open Factory map (auto-checks map)
    clickLabel('全厂导航')
    assert.equal(state().onboarding.done.map,true)
    clickLabel('收起全厂导航')

    // 5. Visit R&D center (auto-checks rd, hides rdUnreadDot; once landed in lab, hides CampusGuide)
    clickLabel('前往研发中心')
    assert.equal(state().onboarding.done.rd,true)
    assert.doesNotMatch(markup,/class="rdUnreadDot"/)
    setState({lab:{section:0,current:0,tool:''},region:null})
    assert.doesNotMatch(markup,/class="campusGuide/)

    // Return to overview: completed 5/5, reset via CampusSettings
    setState({lab:false,region:null,page:0,stage:-1,atlas:false,guideOpen:false})
    assert.match(markup,/探索完成/)
    assert.match(markup,/<code>5\/5<\/code>/)
    assert.match(markup,/class="resetOnboarding"/)
    click('重置新手引导')
    assert.equal(onboardingSummary(state().onboarding).completed,0)
    assert.match(markup,/class="rdUnreadDot"/)
    assert.match(markup,/<code>0\/5<\/code>/)
    assert.match(markup,/点此协调排产/)
    assert.match(markup,/点此调参模拟/)
  })
})

function findInput(o,label){
  if(!o||typeof o!=='object')return null
  if(Array.isArray(o)){for(const a of o){const r=findInput(a,label);if(r)return r}return null}
  if(!o.props||o.props.hidden)return null
  if(typeof o.type==='function'){
    const k=idx
    if(o.type.name==='EngineeringFloor')idx=100
    if(o.type.name==='OfficeStudy')idx=150
    const r=findInput(o.type(o.props),label)
    idx=k
    return r
  }
  if(o.type==='input'&&(o.props['aria-label']===label||String(o.props['aria-label']||'').includes(label)))return o.props
  return findInput(o.props.children,label)
}

test('Stage 2 contextual tips show once per plant view, dismiss cleanly and reset with onboarding',()=>{
  withStorage(()=>{
    assert.equal(contextualTips.length,5)
    slots=[]
    render()

    // Overview tip appears beside layers; dismissing persists and hides it
    assert.match(markup,/class="contextualTip anchor-layers"/)
    clickLabel('关闭引导提示')
    assert.equal(state().onboarding.dismissed.overview,true)
    assert.doesNotMatch(markup,/class="contextualTip/)

    // Office tip shows on office overview, auto-dismisses when opening a desk
    click('制造办公室')
    assert.match(markup,/class="contextualTip anchor-topLeft"/)
    click('生产异常协调')
    assert.equal(state().onboarding.dismissed.office,true)

    // Briefing tip shows on central meeting table standby, auto-dismisses on starting a meeting
    assert.match(markup,/class="contextualTip anchor-topLeft"/)
    assert.ok(markup.includes('中央桌将升起七日双柱对比'))
    click('滑轮架底座停机')
    assert.equal(state().onboarding.dismissed.briefing,true)
    assert.doesNotMatch(markup,/class="contextualTip/)

    // Stage 2: issuing incident response emits CausalToast with real delta and overview CTA
    click('召集会商并比选方案')
    click('下达协调方案')
    assert.match(markup,/class="causalToast"/)
    assert.ok(markup.includes('20 → 40'))
    click('回厂区总览看变化')
    assert.equal(state().page,0)
    assert.equal(state().causalToast,null)

    // Work-cell tip shows on cutting cell, English renders zero Chinese leaks
    click('套料切割')
    assert.match(markup,/class="contextualTip anchor-workCell"/)
    clickLabel('English')
    assert.ok(markup.includes('Click Trial'))
    assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)
    clickLabel('中文')

    // Opening 工序试算 auto-dismisses cell tip; editing & applying emits CausalToast -> jumps to siteLoad
    click('参数模拟')
    assert.equal(state().onboarding.dismissed.cell,true)
    const feed=findInput(tree,'切割速度')
    assert.ok(feed,'切割速度 slider not found')
    feed.onChange({target:{value:'4'}})
    render()
    click('应用并演示')
    assert.match(markup,/class="causalToast"/)
    assert.ok(markup.includes('已应用套料切割参数模拟'))
    click('回厂区总览看负荷变化')
    assert.equal(state().page,0)
    assert.equal(state().layer,1)
    assert.equal(state().causalToast,null)

    // Daily plan tip shows on clean daily simulation; applying schedule emits CausalToast -> jumps to 03 Welding
    click('单班负荷 · 8 小时')
    assert.match(markup,/class="contextualTip anchor-topLeft"/)
    const target=findInput(tree,'当日目标')
    assert.ok(target,'当日目标 slider not found')
    target.onChange({target:{value:'18'}})
    render()
    assert.equal(state().onboarding.dismissed.daily,true)
    click('应用到本次模拟')
    assert.match(markup,/class="causalToast"/)
    assert.ok(markup.includes('前往 03 焊接工位看耗时'))
    click('前往 03 焊接工位看耗时')
    assert.equal(state().page,3)
    assert.equal(state().stage,2)
    assert.equal(state().causalToast,null)

    // Reset restores all tips cleanly; R&D hides tips and toasts
    click('重置新手引导')
    assert.deepEqual(state().onboarding,emptyOnboarding())
    assert.ok(activeTipFor({...state(),page:0,layer:0,top:false,flow:false}))
    assert.equal(activeTipFor({...state(),lab:{section:0}}),null)
    assert.deepEqual(dismissTip(emptyOnboarding(),'overview').dismissed,{overview:true})
    server.close()
  })
})
