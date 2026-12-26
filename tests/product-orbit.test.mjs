import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {productOrbit,autoOrbit} from '../src/rig/idleMotion.js'
import {advanceRig,play,seek,goLevel,retract,cursor,focusAssembly,overviewRig} from '../src/rig/rigSequence.js'
import {explodedShot,shotController} from '../src/rig/explodedShot.js'

test('The idle orbit preserves target, zoom and radius, and always reverses before the parts turn edge-on',()=>{
  for(const fps of [24,60])for(const [t,p] of [[0,0],[.8,0],[1,0],[1,.5],[1,1]]){
    const camera=new T.OrthographicCamera(), controls={object:camera,target:new T.Vector3()}
    const rig=productOrbit(controls),shot=explodedShot(t,p,1.5)
    shotController(camera,controls).follow(shot,0)
    camera.zoom=2
    const initial=camera.position.clone()
    const n=fps*15,step=2*Math.PI/((t?.44:.18)*n)
    let range=0
    for(let i=0;i<n;i++){
      rig.turn(step,t,p)
      const eye=camera.position.clone().sub(controls.target)
      const yaw=new T.Spherical().setFromVector3(eye).theta
      range=Math.max(range,Math.abs(yaw-shot.yaw))
      assert.ok(Math.abs(eye.length()-shot.radius)<1e-8)
      assert.ok(controls.target.equals(shot.target))
      assert.equal(camera.zoom,2)
    }
    assert.ok(t?range>.07&&range<.26:range>Math.PI)
    assert.ok(initial.distanceTo(camera.position)<1e-7)
  }
})

test('Idle movement resumes on completion, seek and blank click but respects stops and inspection',()=>{
  const s={page:1,autoMotion:true,explode:0,spread:0}
  for(const mode of [{inspect:1},{orbitActive:true},{reducedMotion:true},{autoMotion:false},{drill:true,scope:2},{pausedDir:-1},{freeze:true}])
    assert.equal(autoOrbit({...s,...mode}),false)
  Object.assign(s,play(s))
  assert.equal(autoOrbit(s),false)
  Object.assign(s,advanceRig(s,2.5))
  Object.assign(s,play(s))
  assert.equal(autoOrbit(s),false)
  Object.assign(s,play(s))
  Object.assign(s,advanceRig(s,3.75))
  assert.equal(cursor(s),1)
  assert.equal(autoOrbit(s),true)
  Object.assign(s,focusAssembly(s,{selected:7}))
  assert.equal(autoOrbit(s),false)
  Object.assign(s,overviewRig())
  assert.equal(cursor(s),1)
  assert.equal(autoOrbit(s),true)
  Object.assign(s,seek(s,.75))
  assert.equal(autoOrbit(s),true)
  Object.assign(s,goLevel(s,1))
  Object.assign(s,advanceRig(s,6.25))
  assert.equal(cursor(s),.4)
  assert.equal(autoOrbit(s),true)
  Object.assign(s,retract(s))
  Object.assign(s,advanceRig(s,6.25))
  assert.equal(cursor(s),0)
  assert.equal(autoOrbit(s),true)
})

test('Starting disassembly from the rear of the idle rig eases back into the standard path',()=>{
  const camera=new T.OrthographicCamera(),controls={object:camera,target:new T.Vector3()}
  const path=shotController(camera,controls)
  path.follow(explodedShot(0,0,1.55),0)
  productOrbit(controls).turn(Math.PI/.18,0)
  const direction=()=>camera.position.clone().sub(controls.target).normalize()
  for(let i=1;i<=160;i++){
    const prev=direction(),t=i/375
    const shot=explodedShot(Math.min(t/.4,1),Math.max(0,(t-.4)/.6),1.55)
    path.follow(shot,t)
    assert.ok(direction().angleTo(prev)<.045)
    if(i===160)assert.ok(Math.abs(new T.Spherical().setFromVector3(direction()).theta-shot.yaw)<1e-6)
  }
})
