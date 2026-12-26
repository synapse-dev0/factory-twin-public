import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {assemblies} from '../src/rig/partBook.js'
import {defaults} from '../src/rig/simulation.js'
import {partView,shapeOf} from '../src/rig/partView.js'
import {partMaterial,studioEnvironment,shellFinish} from '../src/rig/productFinish.js'
import {productContact} from '../src/rig/productContact.js'

const drawings=assemblies(defaults).flat()

test('All 122 drawings carry valid PBR attributes on one shared geometry per drawing',()=>{
  let places=0
  const dressed=[]
  assert.equal(drawings.length,122)
  for(const row of drawings){
    const g=shapeOf(row)
    const {position,normal,uv,finish,color}=g.attributes
    if(g.userData.fittings){
      assert.equal(g.groups.length,0,row.id)
      assert.ok(g.userData.fittings>1)
      dressed.push(row.id)
    }
    for(const a of [normal,uv,finish,color]){
      assert.equal(a.count,position.count,row.id)
      assert.ok(a.array.every(Number.isFinite),row.id)
    }
    assert.ok(finish.array.every(v=>v>=0&&v<=1))
    assert.ok(position.array.every(Number.isFinite))
    if(g.index)assert.ok(g.index.array.every(v=>v>=0&&v<position.count))
    if(['DH-08','DH-02','UP-03','TR-08','SF-05','MM-SP','TR-07'].includes(row.id)){
      assert.ok(new Set(finish.array.filter((_,i)=>i%2)).size>=2,row.id)
      assert.deepEqual(g.groups,[])
    }
    const shader={...T.ShaderLib.standard,uniforms:{}}
    const mat=partMaterial(row)
    mat.onBeforeCompile(shader)
    assert.ok(shader.vertexShader.includes('vFinish=finish;'))
    assert.ok(shader.fragmentShader.includes('metalnessFactor=vFinish.y;'))
    assert.equal(shader.vertexShader.includes('vLay='),row.shape==='rope')
    assert.ok(shader.uniforms.stockSpan.value.toArray().every(d=>Number.isFinite(d)&&d>0))
    places+=row.qty
    mat.dispose();g.dispose()
  }
  assert.equal(places,754)
  assert.deepEqual(dressed.sort(),[
    'DH-01','DH-02','DH-08','KB-07','KB-08','KB-09','LK-06','LM-12','MM-12','TR-06','TR-14','UM-12',
    'UP-01','UP-02','UP-03','UP-04','UP-06','UP-07','UP-08','UP-11'
  ])
})

test('Studio reflection panels have HDR headroom and painted and polished shells respond differently',()=>{
  const env=studioEnvironment()
  assert.equal(env.mapping,T.EquirectangularReflectionMapping)
  assert.equal(env.colorSpace,T.LinearSRGBColorSpace)
  assert.ok(env.image.data.some(v=>T.DataUtils.fromHalfFloat(v)>4))
  const chrome=shellFinish('Zinc',1,false),paint=shellFinish('Ceramic',1,false)
  assert.ok(chrome.metalness>paint.metalness&&chrome.roughness<paint.roughness)
  env.dispose()
})

test('Switching between focused and dimmed groups updates the opacity shader and preserves glass',()=>{
  const view=partView(new T.Scene())
  view.sync({selected:1,p:defaults,scope:0,spread:1,pack:true,ambient:true,drill:true},true)
  const hood=view.root.getObjectByName('UP-03').material,glass=view.root.getObjectByName('UP-08').material
  const version=hood.version
  for(const a of [.14,.3,1]){
    view.dock(new T.Vector3(),0,a,.001)
    assert.equal(hood.transparent,a<1)
    assert.equal(hood.opacity,a)
    assert.equal(glass.transparent,true)
    assert.equal(glass.depthWrite,false)
    assert.ok(glass.opacity<hood.opacity)
  }
  assert.equal(hood.version,version+2)
})

test('Contact shading skips faded objects and restores the scene and viewport target',()=>{
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1)
  const ghost=new T.Mesh(),hardware=new T.Mesh()
  ghost.material.opacity=.14
  scene.add(ghost,hardware)
  const effect=productContact(),original={}
  let target=original,passes=0
  const render={getPixelRatio:()=>2,getRenderTarget:()=>target,setRenderTarget:t=>target=t,clearDepth(){},
    render(s){
      if(s===scene){
        assert.equal(ghost.visible,false)
        assert.equal(hardware.visible,true)
        assert.ok(target.depthTexture)
        assert.ok(target.width<=1376)
      }else assert.equal(target,original)
      passes++
    }}
  effect.draw(render,scene,camera,1920,1080)
  assert.equal(passes,2)
  assert.equal(ghost.visible,true)
  assert.equal(scene.overrideMaterial,null)
  effect.dispose()
})

test('Single-part inspection preserves the original surface without selection tint',()=>{
  const view=partView(new T.Scene())
  view.sync({p:defaults,selected:7,drill:true,scope:2,spread:1,drawing:'DH-08',occurrence:0},true)
  const motor=view.root.getObjectByName('DH-08'),color=new T.Color()
  motor.getColorAt(0,color)
  assert.equal(color.getHex(),0xffffff)
  assert.equal(motor.material.emissiveIntensity,0)
  assert.equal(motor.count,1)
  assert.equal(view.root.children.filter(o=>o.visible).length,1)
})
