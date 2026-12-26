import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {excavatorBook} from '../src/rig/excavatorBook.js'
import {excavatorView} from '../src/rig/excavatorView.js'
import {assemblyPalette} from '../src/rig/productFinish.js'
import {seek} from '../src/rig/rigSequence.js'

const state=t=>({...seek(null,t),drill:false,selected:-1,occurrence:0})
const camera=new T.OrthographicCamera(-10,10,10,-10,.1,160)
function frame(shot,aspect){
  camera.position.setFromSphericalCoords(shot.radius,Math.PI/2-shot.pitch,shot.yaw).add(shot.target)
  camera.lookAt(shot.target)
  camera.top=shot.tall/2;camera.bottom=-camera.top
  camera.right=camera.top*aspect;camera.left=-camera.right
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
for(const model of [1,2]){
  const book=excavatorBook(model)
  test(book.code+' has a matching drawing and a clear pivot hole for every installed part',()=>{
    assert.equal(book.groups.length,model===1?10:9)
    assert.equal(book.names.some(label=>label.startsWith('推土铲')),model===1)
    const rows=book.groups.flat()
    assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
    assert.equal(rows.reduce((n,r)=>n+r.qty,0),model===1?609:605)
    assert.doesNotMatch(JSON.stringify(rows),/卷筒|桅杆|钻杆|钢丝绳/)
    for(const [i,group] of book.groups.entries()){
      for(const row of group){
        assert.equal(row.index,i)
        assert.equal(row.qty,row.positions.length)
        assert.equal(row.qty,row.targets.length)
        assert.equal(row.qty,new Set(row.targets.map(t=>t.join(','))).size)
        for(const [x,y,r] of row.bores||[]){
          // A bore must not break through any edge of its steel profile.
          for(const [j,[a,b]] of row.points.entries()){
            const [u,v]=row.points[(j+1)%row.points.length],dx=u-a,dy=v-b
            const t=T.MathUtils.clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy),0,1)
            assert.ok(Math.hypot(a+t*dx-x,b+t*dy-y)>r+30,row.id)
          }
        }
      }
    }
  })
  test(book.code+' travels reversibly in frame, with actual pickable, isolatable components',()=>{
    const scene=new T.Scene(),view=excavatorView(scene,book,assemblyPalette())
    const snapshot=()=>view.units.map(unit=>unit.children.map(mesh=>Array.from(mesh.instanceMatrix.array)))
    view.sync(state(0),null,camera)
    const installed=snapshot()
    view.sync(state(.4),null,camera)
    assert.deepEqual(snapshot(),installed)
    for(const unit of view.units)assert.ok(unit.position.length()>.5)
    for(const aspect of [1,1.65,2.2])for(const t of [0,.19,.4,.52,.68,.85,1]){
      const s=state(t)
      view.sync(s,null,camera)
      frame(view.shot(s,aspect),aspect)
      const vp=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
      const matrix=new T.Matrix4(),box=new T.Box3()
      for(const unit of view.units)for(const mesh of unit.children){
        for(let j=0;j<mesh.count;j++){
          mesh.getMatrixAt(j,matrix)
          box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.premultiply(mesh.matrixWorld).premultiply(vp))
          for(const axis of ['x','y','z'])assert.ok(box.min[axis]>=-1&&box.max[axis]<=1,mesh.name+' '+t)
        }
      }
    }
    const expanded=snapshot()
    view.units.forEach((unit,i)=>assert.notDeepEqual(expanded[i],installed[i]))
    const row=book.groups[3][0],s={...state(1),selected:3,drill:true,unitFocus:true,drawing:row.id,piece:row,occurrence:1}
    const active=view.sync(s,view.units.map((_,i)=>i===3?1:.14),camera)
    assert.equal(view.units[0].children[0].material.opacity,.14)
    assert.equal(view.units[3].children[0].material.opacity,1)
    const mesh=active.root.children[0]
    const point=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,0)
    const vertex=k=>new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,k)
    const triangle=point.add(vertex(1)).add(vertex(2)).divideScalar(3)
    const pose=new T.Matrix4()
    mesh.getMatrixAt(1,pose)
    triangle.applyMatrix4(pose).applyMatrix4(mesh.matrixWorld)
    const ray=new T.Raycaster()
    ray.setFromCamera(triangle.project(camera),camera)
    const hit=view.pick(ray,3)
    assert.equal(hit?.drawing,row.id)
    assert.equal(hit?.occurrence,1)
    view.sync({...s,scope:2},null,camera)
    assert.equal(view.units.filter(u=>u.visible).length,1)
    assert.equal(active.root.children.filter(m=>m.visible).length,1)
    assert.equal(mesh.count,1)
    assert.ok(view.shot({...s,scope:2},1.5).tall<view.shot(s,1.5).tall)
    view.sync(state(0),null,camera)
    assert.deepEqual(snapshot(),installed)
    for(const unit of view.units)assert.equal(unit.position.length(),0)
    view.sync(state(1),null,camera)
    assert.deepEqual(snapshot(),expanded)
    view.dispose()
    assert.equal(scene.children.length,0)
  })
}
