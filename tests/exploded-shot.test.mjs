import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {assemblyFocus} from '../src/rig/assemblyFocus.js'
import {explodedShot,shotController} from '../src/rig/explodedShot.js'

test('The whole rig remains in one gradually widening, reversible camera shot',()=>{
  for(const aspect of [.53,1,1.4,2.4]){
    const eye=new T.OrthographicCamera()
    const controls={target:new T.Vector3()}
    const path=shotController(eye,controls)
    const sample=k=>{
      const shot=explodedShot(Math.min(k/40,1),Math.max(0,(k-40)/60),aspect)
      path.follow(shot,k/100)
      return [...eye.position.toArray(),...controls.target.toArray(),shot.tall,shot.yaw,shot.pitch]
    }
    const poses=Array.from({length:101},(_,i)=>sample(i))
    for(let i=100;i>=0;i--){
      assert.deepEqual(sample(i),poses[i])
      if(i){
        assert.ok(poses[i][6]>=poses[i-1][6])
        assert.ok(Math.abs(poses[i][7]-poses[i-1][7])<.04)
        assert.ok(Math.abs(poses[i][8]-poses[i-1][8])<.025)
        for(let k=3;k<=5;k++)assert.ok(Math.abs(poses[i][k]-poses[i-1][k])<.12)
      }
    }
    assert.ok(poses[100][6]>poses[40][6]*1.6)
    assert.ok(poses[70][7]>poses[40][7]+.4)
    assert.deepEqual(sample(100),poses[100])
    assert.deepEqual(sample(52),poses[52])
    assert.deepEqual(sample(86),poses[86])
  }
})
test('Pointer zoom holds on a paused pose and smoothly rejoins the shot during a seek',()=>{
  const eye=new T.OrthographicCamera(),controls={target:new T.Vector3()}
  const path=shotController(eye,controls)
  const go=p=>path.follow(explodedShot(1,p,1.4),.4+.6*p)
  go(.5)
  const offset=new T.Vector3(1,2,0)
  eye.zoom=6;eye.position.add(offset);controls.target.add(offset)
  const saved=eye.position.clone()
  go(.5)
  assert.ok(eye.position.equals(saved))
  assert.equal(eye.zoom,6)
  go(.52)
  assert.ok(eye.zoom>1&&eye.zoom<6)
  go(.73)
  assert.equal(eye.zoom,1)
  assert.ok(controls.target.equals(explodedShot(1,.73,1.4).target))
  const still=[0,.25,.55,1].map(p=>explodedShot(1,p,1.4,4800,true))
  assert.ok(still.every(v=>v.yaw===still[0].yaw&&v.pitch===still[0].pitch))
})

test('BOM selection eases from an assembly to a bolt, switches copies and restores the whole shot',()=>{
  const eye=new T.OrthographicCamera(),controls={target:new T.Vector3()}
  const path=shotController(eye,controls),lens=assemblyFocus(eye,controls,10)
  const wide=explodedShot(1,1,1.5),unit=new T.Mesh(new T.BoxGeometry(6,2,3))
  const bolt=new T.Mesh(new T.CylinderGeometry(.022,.022,.035,6))
  bolt.geometry.computeBoundingBox()
  const go=(time,index,copy=null)=>{
    if(lens.begin(index,time,false,copy))path.reset()
    const shot=lens.compose(wide,1.5,[unit],copy?bolt:null)
    path.follow(shot,1)
    eye.top=shot.tall/2;eye.bottom=-eye.top
    return shot
  }
  const start=go(0,0)
  bolt.position.x=1.5;bolt.updateMatrixWorld()
  assert.equal(go(1,0,'bolt/0').tall,start.tall)
  const mid=go(271,0,'bolt/0')
  assert.ok(lens.opacity[0]>.12&&lens.opacity[0]<1)
  const detail=go(541,0,'bolt/0')
  assert.ok(detail.tall<.1&&Math.abs(mid.tall**2-start.tall*detail.tall)<1e-7)
  assert.ok(detail.target.distanceTo(bolt.position)<.001)
  bolt.position.x=-1.5;bolt.updateMatrixWorld()
  assert.ok(go(550,0,'bolt/1').target.equals(detail.target))
  assert.ok(go(870,0,'bolt/1').tall>detail.tall)
  assert.ok(go(1200,0,'bolt/1').target.distanceTo(bolt.position)<.001)
  go(1201,-1)
  assert.deepEqual(go(1741,-1),wide)
  assert.ok(lens.opacity.every(a=>a===1))
})
