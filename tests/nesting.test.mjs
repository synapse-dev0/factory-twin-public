import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaults,solve,netArea,netYield,stock,csv} from '../src/nesting.js'

test('two repeated rows, same net yield and a larger reusable end strip',()=>{
  const {straight,compact}=defaults
  assert.equal(straight.strip,609)
  assert.equal(compact.strip,1374)
  assert.equal(compact.strip-straight.strip,765)
  assert.equal(netArea.toFixed(2),'13.01')
  assert.equal(netYield.toFixed(2),'48.28')
  assert.deepEqual(compact.parts.map(p=>p.angle),[0,180,0,0,180,0])
  assert.deepEqual(straight.parts.map(p=>p.angle),Array(6).fill(0))
  assert.deepEqual(compact,solve().compact)
})

function distance([x,y],[a,b],[c,d]){
  const t=Math.max(0,Math.min(1,((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2)))
  return Math.hypot(x-a-t*(c-a),y-b-t*(d-b))
}
function edges(p){
  const vertices=p.points.map(([x,y])=>[x+p.left,y+p.top])
  return vertices.map((point,i)=>[point,vertices[(i+1)%vertices.length]])
}
function side([x,y],[a,b],[c,d]){return (x-a)*(d-b)-(y-b)*(c-a)}
test('independent edge-to-edge checks across all gap and margin presets',()=>{
  for(const g of [10,15,20,25,30,40,50,75,100,150,200,300]){
    for(const m of [15,20,30,40,50,60,80,100,150,200,300,360]){
      const {straight,compact}=solve(g,m)
      assert.ok(compact.end<=straight.end)
      for(const p of [straight,compact]){
        const fits=p.parts.every(v=>v.left>=m&&v.top>=m&&v.left+v.width<=stock.length-m&&v.top+v.height<=stock.width-m)
        assert.equal(p.valid,fits)
        if(!fits)continue
        for(const a of p.parts)for(const b of p.parts){
          if(a.i>=b.i)continue
          for(const [u,v] of edges(a))for(const [r,s] of edges(b)){
            assert.ok(side(u,r,s)*side(v,r,s)>=0||side(r,u,v)*side(s,u,v)>=0)
            assert.ok(Math.min(distance(u,r,s),distance(r,u,v))>=g-1e-7)
          }
        }
      }
    }
  }
})
test('overflow diagnostics, input validation and exported sheet coordinates',()=>{
  const {straight,compact}=solve(25,360)
  assert.equal(straight.overflowX,46)
  assert.equal(compact.overflowY,55)
  assert.throws(()=>solve(-1,0),RangeError)
  assert.throws(()=>csv(compact,true),RangeError)
  assert.match(csv(defaults.compact,false),/B2,1525,1540,2235,1475,180,2/)
  assert.match(csv(solve(50,80).straight,true),/B2,2355,1605,2235,1475,0,2/)
})
test('full-width stock reuse checks and nominal contour lengths',async()=>{
  const {reserve,pathLengths}=await import('../src/nesting.js')
  assert.equal(reserve(defaults.straight,'1200'),-591)
  assert.equal(reserve(defaults.compact,'1200'),174)
  assert.equal(reserve(defaults.compact,'1374'),0)
  assert.equal(reserve(defaults.compact,''),null)
  assert.equal(reserve(defaults.compact,'7401'),null)
  assert.equal(reserve(solve(25,360).compact,'1200'),null)
  assert.match(csv(defaults.compact,false,1200),/1200,174/)
  assert.ok(pathLengths.every(v=>v>6&&v<12))
})
