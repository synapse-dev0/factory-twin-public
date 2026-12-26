import {test, after} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import * as T from 'three'

// Exercise the actual station builders and transforms without a GPU or browser.
const server = await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
after(()=>server.close())
const load = name=>server.ssrLoadModule('/src/'+name+'.js')
const {cutting}=await load('cutting')
const {weld,transport,coating}=await load('operations')
const {assembly,productView,components,split}=await load('product')
const {palette}=await load('workshop')
const {chapters}=await load('chapters')
const loadTexture=T.TextureLoader.prototype.load
T.TextureLoader.prototype.load=()=>new T.Texture()
const materials=palette()
T.TextureLoader.prototype.load=loadTexture
globalThis.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})}
after(()=>delete globalThis.document)
const stations=[(r,m)=>cutting(r,m,true),(r,m)=>cutting(r,m,false),transport,weld,coating,assembly]

function pose(root,station,u,duration){
  station.update(u,duration*u)
  root.updateMatrixWorld(true)
  const result=[]
  root.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    if(o.isMesh) assert.ok(o.material?.isMaterial)
    result.push([...o.matrixWorld.elements,o.visible,o.geometry?.drawRange.count])
  })
  return result
}

stations.forEach((build,i)=>test('工序 '+(i+1)+' 正放、倒拖及重播',()=>{
  const root=new T.Group(),station=build(root,materials)
  const [duration,points,actions]=chapters[i]
  assert.equal(points.length,actions.length)
  const start=pose(root,station,0,duration)
  for(const t of [...points,.475,.58,.78,.92,1,.21])pose(root,station,t,duration)
  assert.deepEqual(pose(root,station,0,duration),start)
  if(i<3)assert.deepEqual(station.picks.map(o=>o.userData.part),[[0,1,2,0,1,2],[1],[1,1,1,1,1,1]][i])
}))
test('三种板件的追踪、爆炸和全息复位',()=>{
  const root=new T.Group(),model=productView(root,materials)
  for(const [i,c] of components.entries()){
    model.bind(0,'trace',i,c.system)
    model.follow(.6,9,true)
    assert.equal(model.picks.filter(o=>o.material===materials.trace).length,2)
    assert.equal(model.picks[i].material,materials.trace)
    model.bind(5,'explode',i,c.system)
    model.follow(.6,12,false)
    assert.deepEqual(model.units[c.system].position.toArray(),split[c.system])
    model.bind(5,'holo',i,c.system)
    model.follow(.6,12,false)
    assert.ok(model.units.every(unit=>unit.position.length()===0))
  }
})

test('assembly projection follows the station clock in both directions',()=>{
  const model=productView(new T.Group(),materials)
  model.bind(5,'explode',1,3)
  model.follow(.3,6,true)
  const start=model.units[3].position.clone()
  assert.ok(start.y>1)
  model.follow(.5,10,true)
  assert.equal(model.units[3].position.length(),0)
  assert.ok(model.units[4].position.y>0)
  model.follow(.94,18.8,true)
  assert.ok(model.units.every(unit=>unit.position.length()===0))
  model.follow(.3,6,true)
  assert.ok(model.units[3].position.equals(start))
})
test('district, six plant markers and asset hover',async()=>{
  const {buildFactory,pins}=await load('factory')
  const root=new T.Group()
  const update=buildFactory(root,materials)
  for(let i=-1;i<pins.length;i++){
    update.highlight(i)
    update(i+1,new T.PerspectiveCamera())
  }
  assert.equal(pins.length,6)
  root.updateMatrixWorld(true)
  root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
})

test('district cladding, five process links and load bins',async()=>{
  const {buildFactory,stationsXZ:centers}=await load('factory')
  const {loadColor}=await load('site')
  const root=new T.Group(),update=buildFactory(root,materials)
  const shell=root.getObjectByName('Cladding'),routes=root.getObjectByName('Handoffs')
  for(const value of [0,.35,1,.8,0]){
    update.shell(value)
    assert.equal(shell.visible,value>0)
  }
  update.flow(true);update.highlight(3)
  update.measure([17,39,65,87,85,49])
  update(1,new T.PerspectiveCamera())
  assert.ok(routes.visible)
  assert.equal(routes.children.length,10)
  for(let i=0;i<5;i++){
    const link=routes.children[2*i]
    const path=link.geometry.parameters.path
    for(const u of [0,1]){
      const {x,z}=path.getPoint(u)
      assert.deepEqual([x,z],centers[i+u])
    }
    assert.equal(link.material.uniforms.emphasis.value,+[2,3].includes(i))
  }
  assert.equal(new Set([0,34,35,64,65,84,85,100].map(loadColor)).size,4)
  update.flow(false);update.measure(null);update(2,new T.PerspectiveCamera())
  assert.ok(!routes.visible)
})

test('exploded assembly can be scrubbed without moving the workshop clock',()=>{
  const model=productView(new T.Group(),materials)
  model.bind(3,'explode',1,3)
  for(const spread of [1,.5,0,.75]){
    model.follow(.51,9.69,false,spread)
    model.units.forEach((unit,i)=>assert.ok(unit.position.equals(new T.Vector3(...split[i]).multiplyScalar(spread))))
  }
})

test('continuous, reversible exterior to tool camera with no lost endpoints',async()=>{
  const {pathPose,distanceOf}=await load('cameraPath')
  const {stationsXZ,pins}=await load('factory')
  const aerial={look:new T.Vector3(0,5,0),direction:new T.Vector3(.53,.37,1).normalize(),fov:32,span:161,x:0,y:.03,cover:1}
  for(const [i,[x,z]] of stationsXZ.entries()){
    const detail={look:new T.Vector3(x,1,z),direction:new T.Vector3(.28,.52,1).normalize(),span:8,x:.17,y:.1,cover:0,fov:43}
    assert.equal(pins[i][0],x)
    assert.equal(pins[i][2],z)
    let last=aerial
    for(let j=0;j<=180;j++){
      const p=pathPose(aerial,detail,j/180,'in')
      const back=pathPose(detail,aerial,1-j/180,'out')
      assert.ok(p.look.distanceTo(back.look)<1e-9)
      assert.ok(Math.abs(distanceOf(p)-distanceOf(back))<1e-9)
      assert.ok(p.look.distanceTo(last.look)<1.6)
      assert.ok(p.span/last.span>.96 && p.span/last.span<1.00001)
      assert.ok(p.cover<=last.cover&&p.direction.y>0)
      last=p
    }
    assert.equal(last.cover,0)
    assert.ok(last.look.equals(detail.look))
  }
})
test('cell-to-cell travel rises over the runway and joins without a cut',async()=>{
  const {pathPose,distanceOf}=await load('cameraPath')
  const {stationsXZ}=await load('factory')
  const poses=stationsXZ.map(([x,z])=>({look:new T.Vector3(x,1,z),direction:new T.Vector3(.2,.3,1).normalize(),span:8,x:.17,y:.1,cover:0,fov:43}))
  for(let i=1;i<6;i++){
    const sample=t=>pathPose(poses[i-1],poses[i],t,'across')
    assert.ok(sample(.49999).look.distanceTo(sample(.50001).look)<.001)
    assert.ok(distanceOf(sample(.5))*sample(.5).direction.y>30)
    assert.ok(sample(1).look.equals(poses[i].look))
  }
})
test('moving workpiece, physical factory position and close-up stay in sync',async()=>{
  const {operationPose}=await load('cameraPath')
  const {stationsXZ}=await load('factory')
  for(const [i,build] of stations.entries()){
    const obj=new T.Group(),[x,z]=stationsXZ[i]
    obj.position.set(x,0,z)
    const station={obj,...build(obj,materials)}
    const base={look:new T.Vector3(x,1,z),direction:new T.Vector3(.6,.9,1).normalize(),span:12}
    const shot=t=>{station.update(t,t*chapters[i][0]);return operationPose(base,i,t,station)}
    const middle=shot(.45)
    assert.ok(middle.span<base.span)
    assert.ok(shot(1).look.equals(base.look))
    assert.ok(shot(.45).look.equals(middle.look))
    if(i===2)assert.equal(middle.look.x,x+station.carrier.position.x)
  }
})

test('B2 coordinates and angle drive nesting, product projection, both bores, outline and lift',async()=>{
  const {solve}=await load('nesting')
  const {bores,outlines}=await load('parts')
  const nest=cutting(new T.Group(),materials,true)
  const cnc=cutting(new T.Group(),materials,false)
  const model=productView(new T.Group(),materials)
  const pair=solve(50,80)
  for(const plan of [pair.straight,pair.compact,pair.straight]){
    const b=plan.parts[4],s=b.angle?-1:1
    nest.setPlan(plan,pair.straight)
    nest.update(1,19)
    model.setPlan(plan)
    cnc.setPlan(plan)
    cnc.update(0,0)
    for(const o of [nest.picks[4].parent,model.picks[4],cnc.picks[0]]){
      assert.equal(o.position.x,b.x)
      assert.equal(o.position.z,b.z)
      assert.equal(o.rotation.y,b.angle*Math.PI/180)
    }
    for(const [i,u] of [.126,.308,.463].entries()){
      const [x,z,r=0]=i===2?outlines[1][0]:bores[1][i]
      cnc.update(u,u*23)
      assert.ok(Math.abs(cnc.tool.x-b.x-s*(x+r))<1e-6)
      assert.ok(Math.abs(cnc.tool.z-b.z-s*z)<1e-6)
    }
    cnc.update(1,23)
    assert.equal(cnc.picks[0].position.x,b.x+1.65)
  }
})
test('static exterior has a single ground plane and hides workshop geometry',async()=>{
  const {buildFactory}=await load('factory')
  const root=new T.Group(),update=buildFactory(root,materials)
  update.shell(1)
  assert.equal(root.getObjectByName('Workshop').visible,false)
  const ground=root.getObjectByName('Apron')
  assert.equal(ground.geometry.type,'PlaneGeometry')
  assert.equal(Object.keys(ground.material.uniforms).length,0)
  update.shell(.93)
  assert.equal(root.getObjectByName('Workshop').visible,true)
})

test('all six selectable blanks drive the contour and hole start points',async()=>{
  const {defaults}=await load('nesting')
  const {bores,outlines}=await load('parts')
  const cnc=cutting(new T.Group(),materials,false),blank=cnc.picks[0]
  for(const plan of [defaults.compact,defaults.straight])for(const {i,type,x,z,angle} of plan.parts){
    cnc.setPlan(plan,i)
    assert.equal(blank.userData.part,type)
    for(const [k,u] of [.126,.308,.463].entries()){
      cnc.update(u,u*23)
      const [a,b,r=0]=k===2?outlines[type][0]:bores[type][k],s=angle?-1:1
      assert.ok(Math.abs(cnc.tool.x-x-s*(a+r))<1e-6)
      assert.ok(Math.abs(cnc.tool.z-z-s*b)<1e-6)
      assert.equal(blank.position.z,z)
    }
    cnc.update(1,23)
    assert.ok(blank.position.y>2)
  }
})

test('procedural tools match all trial positions and return to prior states on seek',async()=>{
  const {evaluate,recipes,vehicleAt,weldAt,previewPhase}=await load('process')
  const {defaults}=await load('nesting')
  const part=defaults.compact.parts[4]
  const {report,liveNote}=await server.ssrLoadModule('/src/ProcessStudy.jsx')
  for(let i=1;i<6;i++){
    const root=new T.Group(),station=stations[i](root,materials)
    for(const choice of [0,1]){
      const m=evaluate(i,{...recipes[i],offset:4,choice},part),u=previewPhase(m)
      for(const zh of [true,false]){
        const r=report(m,zh)
        for(const line of [r.reason,r.legend,r.formula,r.quality,r.name,liveNote(m,u,zh)]){
          assert.ok(line.length&&!/undefined|NaN/.test(line))
        }
      }
      const poseAt=f=>{
        station.update(f,17*f,m,true)
        root.updateMatrixWorld(true)
        const items=[]
        root.traverse(o=>items.push([o.visible,...o.matrixWorld.elements,o.geometry?.drawRange.count]))
        return items
      }
      const first=poseAt(u)
      if(i===1){
        station.update(.126,0,m,true)
        assert.ok(Math.abs(station.tool.x-m.points[1][0])<1e-8)
        assert.ok(Math.abs(station.tool.z-m.points[1][1])<1e-8)
      }
      if(i===2){
        const pose=vehicleAt(m,(u-.272)/.426)
        assert.equal(station.carrier.position.z,pose.z)
        assert.equal(station.carrier.position.x,station.cargo.position.x)
        assert.equal(station.carrier.position.z,station.cargo.position.z)
      }
      if(i===3){
        const {job}=weldAt(m,(u-.27)/.54)
        assert.equal(job.n,choice?2:1)
        assert.ok(station.beads[job.n].geometry.drawRange.count>0)
        assert.equal(station.beads[job.n].geometry.drawRange.count,station.beads[job.n+4].geometry.drawRange.count)
      }
      if(i===4){
        assert.equal(station.back.value<2.25,!!choice)
        assert.equal(station.dose.value,1)
      }
      if(i===5){
        assert.equal(station.markers[3].ring.material,materials.hot)
        assert.equal(station.scanner.visible,!!choice)
      }
      poseAt(.01);poseAt(1)
      if(i===5)assert.equal(station.focus.position.x,choice?4.38:0)
      assert.deepEqual(poseAt(u),first)
    }
  }
})
