import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {aisles,makeWalkway,dispatchRoster,dispatchDesk,dispatchAisles} from '../src/rig/officeActivity.js'
import {staffGroup} from '../src/rig/officePeople.js'

test('Research walkers plant each support foot through corners and turn at both ends',()=>{
  for(const aisle of aisles){
    const route=makeWalkway(aisle,true)
    const prior=new Map(),lifts=[0,0]
    let pivot=false
    for(let i=0;i<=2400;i++){
      const {feet,x,z,yaw,amount,ahead}=route(i/50)
      assert.ok(Number.isFinite(ahead))
      for(const foot of feet){
        const px=x+foot.x*Math.cos(yaw)+foot.z*Math.sin(yaw)
        const pz=z+foot.z*Math.cos(yaw)-foot.x*Math.sin(yaw)
        const last=prior.get(foot.side)
        const down=foot.lift<1e-7
        if(last){
          const gap=Math.hypot(px-last.px,pz-last.pz)
          assert.ok(gap<.102,aisle.id+' continuous swing')
          if(down&&last.down)assert.ok(gap<.0001,aisle.id+' planted foot')
          if(!down&&last.down)lifts[foot.side>0?1:0]++
        }
        if(amount===0&&foot.lift>.01)pivot=true
        prior.set(foot.side,{px,pz,down})
      }
    }
    assert.ok(pivot&&lifts.every(n=>n>10),aisle.id+' walking and pivoting')
    assert.equal(makeWalkway(aisle)(0).feet,undefined)
  }
})

test('Research gait respects leg reach, pause and clearance including shoe shadows',()=>{
  const people=new T.Group()
  const roster=aisles.map((aisle,i)=>({look:i,height:i%2?1.036:.95,build:1,jacket:false,role:'walk',
    phase:.5*i,rate:1,route:makeWalkway(aisle,true),clearAt:aisle.clearAt,shirt:0x668899,pants:0x333333}))
  const contact=parent=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial())
    parent.add(mesh)
    return mesh
  }
  const build=staffGroup(people,roster,contact,'Test walkers',true)
  let result
  do{result=build.next()}while(!result.done)
  const draw=result.value
  const shadows=people.getObjectByName('Walking shoe shadows')
  const batch=name=>people.getObjectByName('Office staff / '+name)
  const m=new T.Matrix4(),scale=new T.Vector3()
  for(let i=0;i<840;i++){
    draw(i/20,true)
    for(const [part,length] of [['thigh',.413],['calf',.428]]){
      const mesh=batch(part)
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,m)
        scale.setFromMatrixScale(m)
        assert.ok(Math.abs(scale.y/roster[j>>1].height-length)<.0001,part+' should not stretch')
      }
    }
  }
  const prior=shadows.instanceMatrix.array.slice()
  draw(839/20,false)
  assert.deepEqual(shadows.instanceMatrix.array,prior)
  draw(839/20,false,false,1)
  for(let i=0;i<shadows.count;i++){
    shadows.getMatrixAt(i,m)
    assert.equal(m.determinant()===0,aisles[i>>1].clearAt===1)
  }
  draw(839/20,false)
  assert.deepEqual(shadows.instanceMatrix.array,prior)
  assert.ok(batch('head0').visible&&!batch('portrait0').visible)
})

test('Desk mouse stays on the worktop and a reviewer responds after the speaker',()=>{
  const root=new T.Group()
  const shared={height:1,build:1,look:1,phase:0,rate:1,yaw:0,x:0,z:0,jacket:false,
    side:1,angle:.84,shirt:0x558899,pants:0x434950}
  const roster=['desk','explainer','listener'].map((role,i)=>({...shared,role,mouse:i===0}))
  const build=staffGroup(root,roster,parent=>{
    const mesh=new T.Mesh()
    parent.add(mesh)
    return mesh
  },'Review',true)
  let done
  do{done=build.next()}while(!done.done)
  const draw=done.value
  const pos=(key,i)=>{
    const matrix=new T.Matrix4()
    root.getObjectByName('Office staff / '+key).getMatrixAt(i,matrix)
    return new T.Vector3().setFromMatrixPosition(matrix)
  }
  for(let i=0;i<120;i++){
    draw(i/10,true)
    const mouse=pos('mouse',0),hand=pos('handR',0)
    assert.ok(Math.abs(mouse.y-.741)<.00001)
    assert.ok(Math.abs(mouse.x-hand.x)<.018&&Math.abs(mouse.z-hand.z+.082)<.018)
  }
  draw(1.22,true)
  assert.ok(pos('handR',1).y>pos('handR',2).y+.15)
  draw(4.8,true)
  assert.ok(pos('handR',2).y>pos('handR',1).y+.15)
})

test('Both plant delegates turn their shoes towards the meeting and leave without a yaw jump',()=>{
  for(const aisle of dispatchAisles)for(const offset of [0,4.4,11.7,19.3]){
    const walk=makeWalkway(aisle,true)
    let previous
    for(let i=0;i<660;i++){
      const q=walk(offset+i/30,i>=30&&i<450)
      if(i>=330&&i<450){
        assert.equal(q.amount,0)
        assert.equal(q.attention,1)
        for(const foot of q.feet){
          assert.ok(foot.lift<.0001)
          assert.ok(Math.cos(q.yaw+foot.yaw-aisle.meetingYaw)>.99)
        }
      }
      if(i===450)assert.ok(Math.cos(q.yaw-previous)>.995)
      previous=q.yaw
    }
  }
})

test('Plant operators use the higher keyboard and keep the moving mouse on its own mat',()=>{
  const seats=Array.from({length:12},(_,i)=>({x:i*2,z:dispatchDesk.seatZ,side:i%2?1:-1,yaw:0}))
  const roster=dispatchRoster(seats,[])
  const root=new T.Group()
  const build=staffGroup(root,roster,parent=>{
    const mesh=new T.Mesh()
    parent.add(mesh)
    return mesh
  },'Plant office staff',true)
  let result
  do{result=build.next()}while(!result.done)
  const draw=result.value
  const batch=key=>root.getObjectByName('Office staff / '+key)
  const m=new T.Matrix4()
  function position(key,index){
    batch(key).getMatrixAt(index,m)
    return new T.Vector3().setFromMatrixPosition(m)
  }
  for(let frame=0;frame<260;frame++){
    draw(frame/20,true)
    let pointer=0
    for(const [i,person] of roster.entries()){
      if(person.role!=='desk')continue
      assert.ok(Math.abs(position('waist',i).y-dispatchDesk.hip)<.0001)
      const hand=position('handR',i)
      if(!person.mouse){
        assert.ok(hand.y+dispatchDesk.floor>dispatchDesk.keyTop)
        continue
      }
      const mouse=position('mouse',pointer++)
      assert.ok(Math.abs(mouse.x-person.x-dispatchDesk.padX)<.04)
      assert.ok(Math.abs(mouse.z-dispatchDesk.padZ)<.023)
      assert.ok(Math.abs(mouse.y+dispatchDesk.floor-dispatchDesk.padTop)<.001)
      assert.ok(Math.abs(mouse.x-hand.x)<.022&&Math.abs(mouse.z-hand.z+.082)<.023)
    }
    assert.equal(batch('mouse').count,pointer)
  }
})

test('Plant staff wear role-specific work jackets without office lanyards',()=>{
  const seats=Array.from({length:12},(_,i)=>({x:i*2,z:dispatchDesk.seatZ,side:1,yaw:0}))
  const meeting=Array.from({length:8},(_,i)=>({x:6.66+(i>>1)*1.56,z:i%2?2.407:-.067,yaw:i%2?0:Math.PI}))
  const roster=dispatchRoster(seats,meeting)
  assert.equal(roster.length,20)
  const root=new T.Group()
  const build=staffGroup(root,roster,parent=>{
    const mesh=new T.Mesh()
    parent.add(mesh)
    return mesh
  },'Plant office staff',true)
  let result
  do{result=build.next()}while(!result.done)
  result.value(8,true,true)
  const batch=key=>root.getObjectByName('Office staff / '+key)
  assert.equal(batch('collar0'),undefined)
  assert.equal(batch('collar1'),undefined)
  for(const [style,count] of [['manager',2],['planning',9],['floor',9]]){
    assert.equal(batch('jacket-'+style).count,count)
    assert.equal(batch('arm-'+style).count,count*2)
    assert.ok(batch('jacket-'+style).instanceMatrix.array.every(Number.isFinite))
  }
  assert.ok(roster.filter(p=>p.role==='walk').every(p=>p.uniform==='floor'))
  assert.equal(roster.find(p=>p.lead).uniform,'manager')
})
