import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

async function withServer(fn){
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{await fn(server)}finally{await server.close()}
}

test('bindContextGuard prevents default, fires lost/restored callbacks and unbinds cleanly',async()=>{
  await withServer(async server=>{
    const {bindContextGuard}=await server.ssrLoadModule('/src/rig/webglGuard.js')
    const listeners=new Map()
    const canvas={
      addEventListener:(type,fn)=>listeners.set(type,fn),
      removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type)}
    }
    let lost=0,restored=0,prevented=false
    const unbind=bindContextGuard(canvas,{onLost:()=>lost++,onRestored:()=>restored++})
    assert.equal(listeners.size,2)
    listeners.get('webglcontextlost')({preventDefault:()=>{prevented=true}})
    assert.equal(prevented,true)
    assert.equal(lost,1)
    listeners.get('webglcontextrestored')({})
    assert.equal(restored,1)
    unbind()
    assert.equal(listeners.size,0)
  })
})

test('disposeSceneResources disposes geometry, single/array materials, textures and honors skip',async()=>{
  await withServer(async server=>{
    const {disposeSceneResources}=await server.ssrLoadModule('/src/rig/webglGuard.js')
    const count=()=>({n:0,dispose(){this.n++}})
    const texA=count();texA.isTexture=true
    const texB=count();texB.isTexture=true
    const borrowed=count()
    const geoA=count(),geoB=count(),inst=count()
    const matA={...count(),map:texA}
    const matB={...count(),normalMap:texB}
    const matC=count()
    const items=[
      {geometry:geoA,material:matA},
      {geometry:geoB,material:[matB,matC],isInstancedMesh:true,dispose:()=>inst.dispose()},
      {geometry:borrowed,material:matA}
    ]
    disposeSceneResources({traverse:cb=>items.forEach(cb)},{skip:new Set([borrowed])})
    assert.equal(geoA.n,1)
    assert.equal(geoB.n,1)
    assert.equal(inst.n,1)
    assert.equal(borrowed.n,0)
    assert.equal(matA.n,1)
    assert.equal(matB.n,1)
    assert.equal(matC.n,1)
    assert.equal(texA.n,1)
    assert.equal(texB.n,1)
  })
})

test('ErrorBoundary renders bilingual fallback, clears on retry/resetKey and invokes onRecover',async()=>{
  await withServer(async server=>{
    const {ErrorBoundary}=await server.ssrLoadModule('/src/rig/ErrorBoundary.jsx')
    let recovered=0
    const eb=new ErrorBoundary({en:false,resetKey:'a',onRecover:()=>{recovered++},children:React.createElement('span',null,'OK')})
    eb.setState=patch=>{eb.state={...eb.state,...(typeof patch==='function'?patch(eb.state):patch)}}
    assert.equal(renderToStaticMarkup(eb.render()),'<span>OK</span>')
    eb.state=ErrorBoundary.getDerivedStateFromError(new Error('boom'))
    const zh=renderToStaticMarkup(eb.render())
    assert.match(zh,/画面暂时异常/)
    assert.match(zh,/重试当前视图/)
    assert.match(zh,/返回厂区总览/)
    eb.props={...eb.props,en:true}
    const en=renderToStaticMarkup(eb.render())
    assert.match(en,/Display interrupted/)
    assert.match(en,/Back to overview/)
    assert.doesNotMatch(en,/[一-鿿]/)
    eb.componentDidUpdate({resetKey:'other'})
    assert.equal(eb.state.error,null)
    eb.state=ErrorBoundary.getDerivedStateFromError(new Error('boom'))
    eb.props={...eb.props,en:false}
    const tree=eb.render()
    const btns=tree.props.children.props.children[2].props.children
    btns[1].props.onClick()
    assert.equal(recovered,1)
    assert.equal(eb.state.error,null)
  })
})

test('All WebGL renderers guard context loss, secondary renderers release contexts, and timers pause',()=>{
  const view=readFileSync('src/rig/view.js','utf8')
  assert.match(view,/webglcontextlost/)
  assert.match(view,/webglcontextrestored/)
  for(const file of ['researchFloor.js','weldStudio.js','projectStudio.js','nestScene.js','linkedCell.js','cloudFlight.js']){
    const src=readFileSync('src/rig/'+file,'utf8')
    assert.match(src,/bindContextGuard/,`${file} missing bindContextGuard`)
    assert.match(src,/forceContextLoss/,`${file} missing forceContextLoss`)
  }
  assert.match(readFileSync('src/rig/nestScene.js','utf8'),/visibilitychange/)
  assert.doesNotMatch(readFileSync('src/rig/linkedCell.js','utf8'),/lerp\(new T\.Color/)
  assert.match(readFileSync('src/rig/FactoryLink.jsx','utf8'),/if\(!document\.hidden\)pos\(/)
  assert.match(readFileSync('src/rig/ProjectPilot.jsx','utf8'),/if\(disposed\|\|!host\.current\)return/)
  assert.match(readFileSync('src/rig/AutomationBench.jsx','utf8'),/if\(stopped\|\|!host\.current\)return/)
  const main=readFileSync('src/main.jsx','utf8')
  assert.match(main,/ErrorBoundary/)
  assert.match(main,/Promise\.race\(/)
  const app=readFileSync('src/rig/App.jsx','utf8')
  assert.match(app,/!a\.lab&&!a\.pmDesk&&!a\.weldView/)
  assert.match(app,/loadingRetry/)
})
