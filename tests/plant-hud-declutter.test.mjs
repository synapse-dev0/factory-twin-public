import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {renderToStaticMarkup} from 'react-dom/server'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'test-declutter-hooks',enforce:'pre',
    transform(source,id){
      if(id.endsWith('/rig/App.jsx'))return source.replace(
        "import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'",
        `import React from 'react'\nconst {useEffect,useState,useRef,useMemo,useLayoutEffect}=globalThis.testDeclutterHooks`
      )
    }
  }]
})

let slots=[],idx=0,markup='',tree=null
globalThis.testDeclutterHooks={
  useState(init){const i=idx++;if(!slots[i])slots[i]={v:typeof init==='function'?init():init};return [slots[i].v,a=>slots[i].v=typeof a==='function'?a(slots[i].v):a]},
  useRef:v=>slots[idx++]??={current:v},
  useEffect(){},
  useLayoutEffect(){},
  useMemo:f=>f()
}

const {App}=await server.ssrLoadModule('/src/rig/App.jsx')
const {showsProjection}=await server.ssrLoadModule('/src/rig/view.js')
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

function menuHtml(){
  const part=markup.split('class="viewList"')[1]
  assert.ok(part,'SceneAccess viewList not rendered')
  return part.split('</div></div>')[0]
}

test('showsProjection is restricted strictly to product design page 1',()=>{
  assert.equal(showsProjection(0),false)
  assert.equal(showsProjection(1),true)
  assert.equal(showsProjection(2),false)
  assert.equal(showsProjection(3),false)
})

test('shop floor panorama and work-cell close-ups are decluttered and unified under 生产车间',()=>{
  slots=[]
  render()
  // Overview has CampusSettings
  assert.ok(markup.includes('id="campusSettings"'))

  // Enter cutting work cell (stage 0)
  click('套料切割')
  assert.equal(state().page,3)
  assert.equal(state().stage,0)
  assert.ok(markup.includes('id="campusSettings"'))
  assert.doesNotMatch(markup,/class="playback"|class="modelTitle"|class="modelTools"|class="productZone"|class="weldArea"|class="crumb"|精简视图|整线对比|待焊 /)
  assert.match(markup,/class="sceneBack"[^>]*>.*?返回厂区总览/)
  assert.match(markup,/<h1>套料切割<\/h1>/)

  // Compact play/pause embedded in stepRail works
  assert.match(markup,/class="stepRail"[^>]*><button class="stepPlay"/)
  const prevRunning=state().running
  clickLabel(prevRunning?'暂停':'播放')
  assert.equal(state().running,!prevRunning)

  // SceneAccess shows only Overview + 生产车间
  clickLabel('切换场景')
  let menu=menuHtml()
  assert.ok(menu.includes('工厂总览'))
  assert.ok(menu.includes('生产车间'))
  for(const forbidden of ['研发中心','产品与工艺设计','计划与仿真','套料编程','单日试算','七日预测','工单追踪','生产执行']){
    assert.ok(!menu.includes(forbidden),`Unexpected menu item: ${forbidden}`)
  }

  // Switch to shop floor panorama
  click('生产车间')
  assert.equal(state().page,3)
  assert.equal(state().stage,-1)
  assert.ok(markup.includes('id="campusSettings"'))
  assert.match(markup,/<h1>生产车间<\/h1>/)
  assert.match(markup,/class="sceneTop".*?生产车间.*?<h1>生产车间<\/h1>/s)
  assert.doesNotMatch(markup,/class="modelTitle"|class="modelTools"|class="productZone"|class="crumb"/)
  assert.doesNotMatch(markup.split('class="sceneTop"')[1].split('</div>')[0],/生产执行/)
  clickLabel('切换场景')
  menu=menuHtml()
  assert.ok(menu.includes('工厂总览'))
  assert.ok(!menu.includes('制造办公室'))
  assert.ok(!menu.includes('研发中心'))

  // Welding cell (stage 2) omits weldArea and 待焊 shortcut, keeps part toggle in SceneAccess
  setState({page:3,stage:2,selected:4,sceneMenu:true})
  assert.doesNotMatch(markup,/class="weldArea"|待焊 /)
  menu=menuHtml()
  assert.ok(menu.includes('滑轮架'))
  assert.ok(menu.includes('工厂总览'))
  assert.ok(menu.includes('生产车间'))

  // English mode has zero Chinese leaks
  clickLabel('English')
  assert.match(markup,/<h1>Structural welding<\/h1>/)
  assert.doesNotMatch(markup.replace('中文','').replace('>中<','><'),/[一-鿿]/)
})

test('CampusSettings stays visible on office and daily plan, and product design retains projection',()=>{
  setState({en:false,page:2,tab:2,stage:-1,sceneMenu:false})
  assert.ok(markup.includes('id="campusSettings"'))

  setState({page:2,tab:1,stage:-1,sceneMenu:true})
  assert.ok(markup.includes('id="campusSettings"'))
  const menu=menuHtml()
  assert.ok(menu.includes('工厂总览'))
  assert.ok(menu.includes('制造办公室'))
  assert.ok(menu.includes('生产车间'))
  assert.ok(!menu.includes('套料编程'))
  assert.ok(!menu.includes('七日预测'))

  // Product design page 1 still keeps whole-rig projection
  setState({page:1,tab:0,stage:-1,sceneMenu:false})
  assert.match(markup,/class="productZone"/)
  server.close()
})
