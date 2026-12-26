import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {pathPose,distanceOf} from '../src/cameraPath.js'
import {workshopView} from '../src/rig/workshopView.js'

test('office entry settles aim and azimuth before the final forward movement',()=>{
  const to={look:new T.Vector3(-72,5.64,74),direction:new T.Vector3(.075,.622,1).normalize(),
    span:22.6,fov:35,x:.16,y:-.026,cover:0}
  for(let i=0;i<12;i++){
    const phi=i*Math.PI/6
    const from={look:new T.Vector3(0,1,0),direction:new T.Vector3(Math.cos(phi),.65,Math.sin(phi)).normalize(),
      span:194,fov:32,x:0,y:0,cover:1}
    const pose=t=>pathPose(from,to,t,'office')
    assert.deepEqual(pose(0),from)
    assert.deepEqual(pose(1),to)
    let previous=Infinity
    for(let frame=0;frame<=120;frame++){
      const p=pose(frame/120),d=distanceOf(p)
      assert.ok(d<=previous+1e-7)
      previous=d
      if(frame<90)continue
      assert.ok(p.look.distanceTo(to.look)<1e-9)
      assert.ok(p.direction.distanceTo(to.direction)<1e-9)
      assert.equal(p.x,to.x)
      assert.equal(p.y,to.y)
    }
  }
})

test('office culling preserves transforms and colour pairing after repeated reframing',()=>{
  const shop=new T.Group(),mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),180)
  const matrix=new T.Matrix4(),color=new T.Color()
  shop.add(mesh)
  for(let i=0;i<180;i++){
    mesh.setMatrixAt(i,matrix.makeTranslation(i%3*100,i,0))
    mesh.setColorAt(i,color.setRGB(i,0,0))
  }
  const crop=workshopView(shop)
  const camera=new T.PerspectiveCamera(40,1,.01,800)
  for(const x of [0,200,100,0,100]){
    camera.position.set(x,90,251)
    crop(camera)
    assert.equal(mesh.count,60)
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      assert.equal(matrix.elements[12],x)
    }
  }
  crop(null)
  assert.equal(mesh.count,180)
  const ids=new Set()
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,color)
    ids.add(matrix.elements[13])
    assert.equal(matrix.elements[13],color.r)
  }
  assert.equal(ids.size,180)
})
