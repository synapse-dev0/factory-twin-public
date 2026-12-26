import {test} from 'node:test'
import assert from 'node:assert/strict'
import {boundary,office,stores,gates,rounded,offset,intervals,length,pathsOnSite,ring} from '../src/rig/sitePlan.js'
import {defaults,run,deliveries} from '../src/rig/simulation.js'

function inside([x,z]){
  let ok=false
  boundary.forEach(([a,b],i)=>{
    const [c,d]=boundary[(i+1)%boundary.length]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)ok=!ok
  })
  return ok
}
test('All building corners and both edges of the freight loop lie inside the irregular parcel',()=>{
  for(const [x,z,w,d] of [[0,0,216,128],[...office,44,16],...stores]){
    for(const a of [-1,1])for(const b of [-1,1])assert.ok(inside([x+a*w/2,z+b*d/2]))
  }
  const loop=rounded(ring,16,true)
  for(const shift of [-5.75,5.75]){
    const edge=offset(loop,shift)
    assert.deepEqual(edge[0],edge.at(-1))
    intervals(edge,.5,p=>assert.ok(inside(p),'road at '+p))
  }
})
test('Goods routes have distinct gates and avoid the central islands',()=>{
  for(const key of ['inbound','dispatch']){
    const line=rounded(pathsOnSite[key],9)
    let crossings=0,previous=inside(line[0]),clearance=Infinity
    intervals(line,.1,p=>{
      const within=inside(p)
      if(within!==previous)crossings++
      previous=within
      clearance=Math.min(clearance,length(p,gates[key]))
      assert.ok(length(p,gates.staff)>10)
    })
    assert.equal(crossings,1)
    assert.ok(clearance>2&&clearance<4)
  }
})
test('Finishing is served from the mast line and the same pickup starts the simulated return',()=>{
  const {transfer,return:back}=pathsOnSite
  assert.deepEqual(transfer.at(-1),back[0])
  const sim=run(defaults)
  const event=sim.lines[6].find(e=>e.op===7)
  const vehicle=deliveries(sim,event.start)[event.unit]
  assert.deepEqual([vehicle.x,vehicle.z],back[0])
  for(const [line,door] of [[transfer,12],[back,-42]]){
    const crossing=[]
    intervals(rounded(line,9),.1,([x,z])=>{if(Math.abs(z+64)<.25)crossing.push(x)})
    assert.ok(crossing.length>=4&&crossing.every(x=>Math.abs(x-door)<1.5))
  }
})
