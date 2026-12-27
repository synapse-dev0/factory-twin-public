import * as T from 'three'
import {makeExecution,programFor} from '../src/rig/batchOrders.js'
import {supplyMeasure} from '../src/rig/supplyMeasure.js'
import {plateLayout,platePitch} from '../src/rig/plateAnnotations.js'
import {parameters} from '../src/rig/partParameters.js'
import {plantRequest,mixedLayout} from '../src/rig/mixedCut.js'
import {ncLayout,ncAt,blockTime} from '../src/rig/ncPlan.js'
import {blankForNC,processPlan,processRoute} from '../src/rig/processPlan.js'
import {routeFrame,positionRoute} from '../src/rig/processPlayback.js'
import {referenceStudy,processCatalog} from '../src/rig/processCatalog.js'
import {cutSegments} from '../src/rig/departmentTasks.js'
import {projectOf,studyProject} from '../src/rig/engineeringProjects.js'
import {floorTransfers} from '../src/rig/floorTransfers.js'
import {aisles,makeWalkway} from '../src/rig/officeActivity.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {solve,labelFor,trial} from '../src/rig/engineeringBatch.js'

import {departments,approved,isSent,revision,inspectLayout,changePlan,handoff,requestRevision,publishPlan,applyQueue,rowsFor,routeOf} from '../src/rig/engineeringFlow.js'
test('The stock preview is reversible and separates geometry requirements from NC cutting order',()=>{
  const head={index:0,last:5}
  const item=studyProject(projectOf({},0,0))
  const before=JSON.stringify(item)
  const route=processRoute(item)
  assert.equal(route.length,5)
  assert.deepEqual(route[1].views.map(v=>v.id),['profile','rough'])
  for(const i of [0,1,2,3,4,5,4,1,3,0]){
    positionRoute(head,i)
    assert.equal(head.index,i)
    assert.equal(head.mix,1)
    const op=processPlan(item).steps[i].id
    const {drawing}=processPlan(item,{op})
    assert.equal(drawing.L,i===0?632:620)
    assert.deepEqual(drawing.holes.map(h=>2*h[2]),i<2?[]:i===2?[62,62]:[64,64])
  }
  assert.equal(routeFrame(-1,5).position,0)
  assert.equal(routeFrame(8,5).position,5)
  assert.equal(JSON.stringify(item),before)
})

test('Bore dimensions share the drawing datum and follow workbench edits',()=>{
  const p=projectOf({},0,0)
  const r=studyProject(p)
  assert.equal(platePitch(r.holes),255)
  const spec=parameters(r.base).original
  spec[3]=70;spec[5]=125
  const revised=studyProject({...p,spec,reverse:true})
  assert.equal(platePitch(revised.holes),245)
  assert.deepEqual(revised.holes[1],[125,220,35])
  const lug=projectOf({},1,0)
  const resized=parameters(studyProject(lug).base).original
  resized[0]+=10;resized[1]-=10
  const single=studyProject({...lug,spec:resized})
  assert.deepEqual(single.holes,[[432.19,338.48,190]])
  assert.equal(platePitch(single.holes),0)
  assert.equal(platePitch(studyProject(projectOf({},2,0)).holes),523.45)
  for(const drawing of [r,revised,single]){
    const view=new T.Matrix4().makeScale(1/(2*drawing.L),1/(2*drawing.W),1)
    const layout=plateLayout(drawing,view,1,490,400,true,true)
    assert.ok(layout.axisX.x>layout.datum.x)
    assert.equal(layout.axisY.y<layout.datum.y,!!drawing.model)
    assert.equal(layout.pitch,undefined)
    for(const {i,at,label} of layout.holes){
      const [x,y]=drawing.holes[i]
      assert.ok(Math.abs(at.x-layout.datum.x-122.5*x/drawing.L)<1e-6)
      assert.ok(Math.abs(Math.abs(at.y-layout.datum.y)-100*y/drawing.W)<1e-6)
      assert.ok(label.x>73&&label.x<490-73&&label.y>29&&label.y<400-29)
    }
  }
})
test('All 32 layout variants respect job segregation, geometry and sheet counts',()=>{
  for(const width of [560,600])for(let dedicated=0;dedicated<8;dedicated++)for(const separate of [true,false]){
    const spec={width,dedicated,separate}
    const rows=rowsFor(spec)
    assert.ok(inspectLayout(rows,spec).ok)
    for(const r of rows){
      if(separate||r.some(p=>dedicated&(1<<p.i)))assert.equal(new Set(r.map(p=>p.i)).size,1)
    }
    assert.equal(rows.flat().length,24)
    assert.equal(trial(rows,true).queue.length,rows.length)
  }
  const e={width:600}
  const rows=rowsFor(e)
  assert.equal(inspectLayout(rows,{...e,dedicated:1}).ok,false)
  assert.equal(inspectLayout(rows.slice(1),e).ok,false)
  rows[0][1].x=4
  assert.equal(inspectLayout(rows,e).ok,false)
  Object.assign(rows[0][1],{x:rows[0][0].x,y:rows[0][0].y})
  assert.equal(inspectLayout(rows,e).ok,false)
})
test('Approval invalidation respects ownership and isolates an issued batch until a new one is ready',()=>{
  let e={width:600}
  for(const k of [0,1,2,3]){
    assert.equal(approved(e),k)
    assert.equal(publishPlan(e),e)
    if(k!==2)assert.equal(handoff(e,k+1),e)
    else assert.ok(handoff(e,3).weldReady)
    e=handoff(e,k)
  }
  assert.equal(approved(e),4)
  const released=applyQueue(publishPlan(e),true)
  assert.equal(revision(released),1)
  assert.equal(isSent(released),true)
  assert.equal(publishPlan(released),released)
  assert.equal(requestRevision(released,1),released)
  const first=released.release
  for(const [i,patch] of [{dedicated:3},{coversFirst:true},{width:560},{separate:true},{priority:true}].entries()){
    const draft=changePlan(released,patch)
    assert.equal(approved(draft),[2,2,2,2,4][i])
    assert.equal(draft.release,first)
    assert.equal(draft.applied.priority,true)
    assert.equal(isSent(draft),false)
    assert.equal(revision(draft),2)
    let next=draft
    for(let j=approved(next);j<4;j++)next=handoff(next,j)
    const sent=publishPlan(next)
    assert.equal(sent.applied,null)
    assert.equal(sent.release.number,2)
    assert.deepEqual(sent.release.rows,rowsFor(draft))
    assert.deepEqual(routeOf(sent.release),patch.coversFirst?[2,3,0,1]:[0,1,2,3])
  }
  const back=changePlan(changePlan(released,{width:560},'stock'),{width:600})
  assert.equal(isSent(back),true)
  assert.equal(back.applied.priority,true)
  assert.equal(back.feedback,null)
})
test('MX-03 compares individual contour layouts and preserves material and due dates',()=>{
  const plan=solve(600,0,true)
  assert.deepEqual(plan.best.map(labelFor),['A + B','A + B','C'])
  assert.deepEqual([plan.rate(plan.base),plan.rate(plan.best)],['59.4','79.1'])
  for(const width of [600,560]){
    const {base,best,trials}=solve(width,0,true)
    assert.equal(best.length,width===600?3:4)
    assert.equal(base.length,best.length+1)
    assert.ok(trials.length>1&&trials.every(r=>r.length>=best.length))
    for(const rows of trials)assert.ok(inspectLayout(rows,{width}).ok)
    // Two plates of one left frame are cut on each of two separate sheets.
    assert.equal(best.filter(r=>r.some(p=>p.i===0&&p.side===0)).length,2)
    assert.ok(best.some(r=>r.some(p=>p.k>=2&&r.some(q=>q.k<2&&q.i!==p.i&&q.x>=p.x&&q.x<p.x+190))))
  }
})
test('Plant prioritisation changes the queue without editing releases or hiding a narrow-stock delay',()=>{
  const {best}=solve()
  assert.deepEqual(trial(best).ready,[26,26,37])
  assert.deepEqual(trial(best,true).ready,[37,37,15])
  assert.deepEqual(trial(best,true).queue.map(q=>q.id),[2,0,1])
  assert.deepEqual(trial(best).delay,[0,0,17])
  assert.equal(trial(best,true).late,0)
  assert.deepEqual(trial(solve(560).best,true).delay,[0,0,6])
})
test('Engineering scenes, handoff and plant queue render in both languages',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  t.after(()=>server.close())
  const {EngineeringFloor,ShiftStudy,OfficeLink}=await server.ssrLoadModule('/src/rig/EngineeringFloor.jsx')
  for(const en of [false,true])for(const width of [600,560]){
    const tr=a=>a.split('|')[+en]
    const ctx={tr,engineering:{model:1,release:{width,number:1},width},s:{lab:{},autoMotion:true}}
    const draw=c=>{
      const text=renderToStaticMarkup(createElement(c,{ctx}))
      assert.doesNotMatch(text,/NaN|Infinity|undefined/)
      if(en)assert.doesNotMatch(text,/[一-鿿]/)
      return text
    }
    assert.ok(draw(OfficeLink).includes('MX-03'))
    assert.ok(draw(ShiftStudy).includes('R01'))
    for(let section=-1;section<=4;section++){
      ctx.s.lab={section,transfer:section<0}
      if(section>=0){
        for(const expanded of [false,true]){
          ctx.s.lab.expanded=expanded
          const home=draw(EngineeringFloor)
          if(section===2){
            // The pilot now shares the nesting source selector with drawing trials.
            assert.match(home,/class="niSources".*<strong>(联合试制|Pilot batch)<\/strong><small>(履带梁混合套料|Frame nesting)<\/small>/)
            assert.doesNotMatch(home,/rdTaskButton mxTask/)
          }else{
            assert.match(home,/class="rdTaskButton mxTask".*MX-03/)
            assert.doesNotMatch(home.replace(/<button class="rdTaskButton mxTask".*?<\/button>/,''),/履带梁|Track frame|dpJob/i)
          }
          assert.ok(home.includes(tr(departments[section]).replaceAll('&','&amp;')))
          assert.doesNotMatch(home,/rdRoute|Mixed-order case|混单套料案例|展开管控/)
          assert.doesNotMatch(home,/dpExpand|还原面板|放大面板|Enlarge panel|Restore panel/)
          if(section===2){
            assert.ok(home.includes(tr('单图排样|Single drawing trial')))
            assert.ok(home.includes(tr('示例图纸|Sample drawings')))
            assert.match(home,/class="niSources".*aria-pressed="true".*class="rdTaskList niTrials"/)
            assert.doesNotMatch(home,/rdRole|预计用板|待本部门处理|Ready for this team/)
            continue
          }
          assert.match(home,/class="rdPickTask" aria-expanded="true"/)
          assert.doesNotMatch(home,/跨部门示例|Cross-team example/)
          assert.ok(home.includes(section===0?tr('滑轮架结构加强|Reinforce sheave frame'):tr('待本部门处理|Ready for this team')))
          assert.ok(home.includes('rdRole'))
          assert.doesNotMatch(home,/prStats|taskStatus|RD-1|核对板厚|Check thickness/)
          assert.ok(home.includes(section<=3?tr('工程任务|Engineering tasks'):tr('部门任务|Department tasks')))
        }
        ctx.s.lab={section,tool:'batch'}
      }
      const html=draw(EngineeringFloor)
      assert.doesNotMatch(html,/协作示意|Switch between example|整机与履带梁|Machine &amp; track frames/)
      if(section<0){
        assert.doesNotMatch(html,/智能套料演示|engBatch|transferHud|flowToggle|transferFile|transferOffice/)
        assert.equal(html.match(/class="engPin zone/g).length,5)
        assert.doesNotMatch(html,/rdBatch|mxTask|mxLens/)
      }else{
        assert.ok(html.includes('MX-03'))
        assert.match(html,/class="prScroll rdOverviewBody kitDesk"/)
      }
      if(section===4){
        assert.ok(html.includes('R01'))
        assert.ok(html.includes(en?'Sent to plant office':'已发送至制造办公室'))
        assert.doesNotMatch(html,/R02|Release to plant|发布并返回/)
        ctx.engineering.width=width===600?560:600
        const revision=draw(EngineeringFloor)
        assert.ok(revision.includes('R02'))
        assert.ok(revision.includes(en?'Awaiting':'待接收'))
      }
      if(section>=0){
        ctx.s.lab.expanded=true
        const expanded=draw(EngineeringFloor)
        for(const panel of [html,expanded]){
          const heading=panel.match(/class="engPanelHead"><div class="dpIdentity"><h2>([^<]+)<\/h2><span>([^<]+)<\/span>/)
          assert.ok(heading)
          assert.equal(heading[1].replaceAll('&amp;','&'),tr(departments[section]))
          assert.doesNotMatch(heading[2],/MX-03|履带梁|Track frame/i)
          assert.ok(panel.indexOf('dpIdentity')<panel.indexOf('kitDesk'))
          assert.ok(panel.includes(en?'Track frame pilot':'履带梁试制'))
          assert.ok(panel.includes('MX-03 / R01')||section===4&&panel.includes('MX-03 / R02'))
        }
        assert.doesNotMatch(expanded,/dpFlow|dpImpact|dpControls|mxLens|dpExpand/)
        assert.match(html,/engPanel projectPanel/)
      }
      if(section===2){
        assert.doesNotMatch(html,/79.1%|63.6%/)
        ctx.s.lab.mxBench='nest'
        const workbench=draw(EngineeringFloor)
        assert.ok(workbench.includes(width===600?'79.1%':'63.6%'))
        assert.match(workbench,/kitPair/)
      }
    }
  }
})
import {perimeter,stations,sectionAt,inFootprint,designDesks} from '../src/rig/engineeringPlan.js'
test('The office has two offset wings, a recessed terrace and five distinct selectable rooms',()=>{
  const area=perimeter.reduce((total,[x,z],i)=>{
    const [u,v]=perimeter[(i+1)%perimeter.length]
    return total+(x*v-z*u)/2
  },0)
  assert.equal(area,1170.5)
  assert.ok(area>2*31.5*18)
  stations.forEach(([x,z],i)=>{
    for(const dx of [-2,0,2])for(const dz of [-1,0,1])assert.equal(sectionAt(x+dx,z+dz),i)
  })
  for(const [x,z] of [[0,9],[-25,-10],[25,10],[20,-12]])assert.equal(inFootprint(x,z),false)
  for(const [x,z] of [[-20,1.2],[1,-12],[-10,-10],[12,1],[0,9],[24,12]])assert.equal(sectionAt(x,z),-1)
  for(const [zone,x,z] of designDesks)assert.equal(sectionAt(x,z),zone)
})
// Compare two points on one eye ray. A 24-bit depth buffer must be
// able to distinguish the floor joint from the finish immediately below.
function checkFloorPrecision(cam){
  for(const [x,z] of [[-24,.54],[4.5,1.3],[24,2.3]]){
    const base=new T.Vector3(x,0,z)
    const top=base.clone().lerp(cam.position,.002/cam.position.y)
    const gap=(base.project(cam).z-top.project(cam).z)*.5*(2**24-1)
    assert.ok(gap>12,'insufficient depth resolution for the 2 mm seam: '+gap)
  }
}
test('Actual floor builds and moves the camera through four cells and review without nonfinite transforms',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},plugins:[{
    name:'record-scene',enforce:'pre',transform(src,id){
      if(id.endsWith('researchFloor.js'))return src.replace('new T.WebGLRenderer(', 'new globalThis.RecordRender(')
    }
  }]})
  t.after(()=>server.close())
  const {createFloorCache}=await server.ssrLoadModule('/src/rig/floorCache.js')
  const {rigModel}=await server.ssrLoadModule('/src/rig/cells.js')
  const {designSnapshot}=await server.ssrLoadModule('/src/rig/engineeringFleet.js')
  const {defaults,run,ids}=await server.ssrLoadModule('/src/rig/simulation.js')
  const data=readFileSync('public/rig/mast.glb')
  const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
  const model=rigModel(scene,true)
  const p={...defaults,length:5100}
  const {palette}=await server.ssrLoadModule('/src/workshop.js')
  const {industrialFinish}=await server.ssrLoadModule('/src/rig/photometry.js')
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const finishes=palette(()=>{})
  industrialFinish(finishes)
  const plant={floor:finishes.floor,graphite:finishes.graphite,base:finishes.base,alloy:finishes.alloy,iron:finishes.iron,arm:finishes.amber,environment:new T.Texture()}
  const plan=run(p).plan
  let snapshot,created=0,released=0,rendered=0,queued=null,compiled=0,finishCompile,allocations=0
  let frame,world,cam,resizeFloor
  const event={addEventListener(){},removeEventListener(){}}
  const previews=new Map()
  const globals={
    RecordRender:class{
      constructor(){created++}
      shadowMap={}
      getRenderTarget(){return this.target||null}
      setRenderTarget(target){this.target=target}
      domElement={...event,style:{},ownerDocument:event,remove(){}}
      getPixelRatio(){return this.ratio}
      setDrawingBufferSize(w,h,r){allocations++;this.ratio=r}
      setSize(w,h){assert.equal(w,64);assert.equal(h,36)}
      compileAsync(){compiled++;return new Promise(resolve=>{finishCompile=resolve})}
      dispose(){released++}
      render(a,b){
        a.updateMatrixWorld(true);b.updateMatrixWorld(true)
        if(this.target){previews.set(a.name,{scene:a,cam:b,texture:this.target.texture});return}
        rendered++;world=a;cam=b
      }
    },
    document:{createElement:()=>({getContext:()=>new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})})})},
    window:{devicePixelRatio:1},requestAnimationFrame:f=>{frame=f},cancelAnimationFrame(){},
    ResizeObserver:class{constructor(fn){resizeFloor=fn} observe(){} disconnect(){}}
  }
  for(const [k,v] of Object.entries(globals)){globalThis[k]=v;t.after(()=>delete globalThis[k])}
  const make=()=>createFloorCache({
    designSnapshot(params,layout){
      snapshot=designSnapshot(model,params,layout,plant)
      return snapshot
    }
  },()=>({p,sim:{plan},page:0}),fn=>{
    queued=fn
    return ()=>{queued=null}
  })
  function tick(){
    const task=queued;queued=null
    task({timeRemaining:()=>0})
  }
  // A cancelled idle build has no active context or pending callbacks.
  const aborted=make()
  tick();tick();aborted.dispose()
  assert.equal(queued,null)
  assert.equal(created,0)
  const cache=make()
  let slices=0
  while(queued&&slices++<100)tick()
  assert.ok(slices>10&&slices<100)
  assert.equal(created,1)
  assert.equal(compiled,1)
  assert.equal(rendered,0)
  finishCompile();await Promise.resolve()
  tick()
  assert.equal(rendered,0)
  assert.equal(previews.size,1)
  tick()
  assert.equal(previews.size,2)
  assert.equal(rendered,0)
  let uploads=0
  while(queued&&uploads++<25)tick()
  assert.ok(uploads>1&&uploads<25)
  assert.equal(rendered,uploads)
  assert.equal(queued,null)
  assert.equal(frame,undefined)
  const inputs={current:{section:-1,rows:solve().best,width:600,model:2,motion:true,row:1,u:.74,reduced:true}}
  let lightReleases=0
  for(const [w,h] of [[1440,835],[1280,655],[1920,952],[1024,722],[390,770],[360,616],[760,396]]){
    const pins=Array.from({length:5},()=>({style:{setProperty(k,v){this[k]=v}},offsetWidth:w>800?150:100}))
    const host={...event,clientWidth:w,clientHeight:h,append(){}}
    inputs.current.section=-1
    inputs.current.ready=[0]
    const hud={offsetWidth:w>1050&&h>680?346:303,offsetHeight:w<=760?75:105,offsetTop:w<=560?42:18,style:{setProperty(){}}}
    hud.offsetLeft=w<=560?10:w-hud.offsetWidth-28
    inputs.current.flow={packet:floorTransfers(handoff({width:600},0))[0],paused:false,meter:{current:hud},clock:{},next(){}}
    const view=cache.attach(host,inputs,pins,()=>{},()=>{},p,plan)
    assert.equal(created,1)
    for(let section=-1;section<5;section++){
      inputs.current.section=section;frame(1000+section*100)
      assert.ok(cam.position.toArray().every(Number.isFinite))
      world.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
      assert.equal(world.background.getHex(),0x11161b)
      assert.equal(world.getObjectByName('Office district').visible,false,'no outside blocks after arrival')
      assert.equal(world.getObjectByName('Level 12 roof and curtain wall').visible,false)
      assert.equal(world.getObjectByName('Office equipment').visible,true)
      if(section===-1){
        assert.ok(world.getObjectByName('Engineering transfers').visible)
        assert.ok(inputs.current.flow.clock.progress>0)
        for(const pin of pins){
          if(parseFloat(pin.style.left)+pin.offsetWidth/2>hud.offsetLeft)
            assert.ok(parseFloat(pin.style.top)>=hud.offsetHeight+hud.offsetTop+42)
        }
        checkFloorPrecision(cam)
        const plate=world.getObjectByName('Engineering floor plate')
        assert.equal(world.getObjectsByProperty('name','Engineering workstation').length,46)
        assert.ok(world.getObjectByName('Engineering conference table'))
        assert.ok(world.getObjectByName('Drawing archive'))
        for(const feature of ['Stepped cutaway slab','Lift lobby','Review forum']){
          assert.ok(plate.getObjectByName(feature),feature)
        }
        let left=1,right=-1
        for(const [x,z] of perimeter)for(const y of [-.62,3.47]){
          const p=plate.localToWorld(new T.Vector3(x,y,z)).project(cam)
          assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1,'corners fit '+w+'x'+h)
          left=Math.min(left,p.x);right=Math.max(right,p.x)
        }
        assert.ok((right-left)/2>.83)
        for(const a of pins)for(const b of pins){
          if(a===b)continue
          const dx=Math.abs(parseFloat(a.style.left)-parseFloat(b.style.left))
          const dy=Math.abs(parseFloat(a.style.top)-parseFloat(b.style.top))
          assert.ok(dx>a.offsetWidth||dy>(w<=760?31:51),'label separation '+w+'x'+h)
        }
      }
      if(section>=0)assert.equal(world.getObjectByName('Engineering transfers').visible,false)
      if(section===-1)for(const pin of pins){
        assert.equal(pin.style.visibility,'visible')
        assert.ok(parseFloat(pin.style.left)<w&&parseFloat(pin.style.top)<h)
      }
    }
    for(const [i,[x,z]] of stations.entries()){
      inputs.current.section=i;frame(1500+i*53)
      const pt=new T.Vector3(x,[1.30,1.39,.92,1.465,1.04][i],z).project(cam)
      const hud=w>760?(Math.max(386,Math.min(.405*w,640))+Math.min(42,Math.max(18,w*.021)))/w:0
      if(i===1){
        // Frame the entire floor unit, not just the luminous rectangle.
        const mount=world.getObjectByName('Floor display frame')
        mount.traverse(o=>{
          if(!o.isMesh||o.material.transparent)return
          const bounds=new T.Box3().setFromObject(o,true)
          for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
            const point=new T.Vector3(x,y,z).project(cam)
            assert.ok(point.x>-.99&&point.x<.99-2*hud&&point.y>-.98&&point.y<.98,'floor display in frame '+[w,h,point.x,point.y])
          }
        })
      }
      assert.ok(Math.abs(pt.x+hud)<.09&&Math.abs(pt.y)<.45,'focus in uncovered area '+[i,w,h,pt.x,pt.y])
    }
    if(w>760){
      for(const batch of [true,false]){
        inputs.current.batch=batch
        for(const [i,[x,z]] of stations.entries()){
          inputs.current.section=i;frame((batch?1780:2020)+i*40)
          const pt=new T.Vector3(x,[1.30,1.39,.92,1.465,1.04][i],z).project(cam)
          const edge=w-Math.max(386,Math.min(.405*w,640))-Math.max(18,.021*w)
          assert.ok(Math.abs((1+pt.x)*w/2-edge/2)<.13*edge,'centre equipment beside the HUD')
        }
      }
    }
    assert.equal(world.environment,plant.environment)
    const uses=new Set()
    for(const container of [world,...Array.from(previews.values(),v=>v.scene)]){
      container.traverse(o=>{if(o.material)uses.add(o.material)})
    }
    for(const k of ['graphite','alloy','base','iron','arm'])assert.ok(uses.has(plant[k]),k)
    assert.deepEqual(plant.floor.map.repeat.toArray(),[6,4])
    const carpets=world.getObjectsByProperty('name','Office carpet')
    assert.ok(carpets.length>=16)
    assert.equal(new Set(carpets.map(m=>m.material.map)).size,1)
    const fabric=carpets[0].material.map
    assert.ok(fabric.generateMipmaps&&fabric.image.width>=512&&fabric.anisotropy>=4)
    const paths=world.getObjectsByProperty('name','Office terrazzo')
    assert.equal(paths.length,3)
    // The corridor has its own pale aggregate. Only surface relief comes from the plant.
    const terrazzo=paths[0].material
    if(w===1440){
      const shader={...T.ShaderLib.standard,uniforms:{}}
      terrazzo.onBeforeCompile(shader)
      const atlas=shader.uniforms.officeLight.value
      atlas.addEventListener('dispose',()=>lightReleases++)
      assert.equal(atlas.generateMipmaps,false)
      assert.equal(atlas.minFilter,T.LinearFilter)
      assert.match(shader.vertexShader,/instanceMatrix\*officeVertex/)
      assert.match(shader.fragmentShader,/texture2D\(officeLight,/)
      const rug={...T.ShaderLib.standard,uniforms:{}}
      carpets[0].material.onBeforeCompile(rug)
      assert.equal(rug.uniforms.officeLight.value,atlas)
      const {data,width,height}=atlas.image
      assert.ok(data.byteLength<=700*1024)
      const at=(x,z,c)=>data[4*(Math.floor((z/32+.5)*height)*width+Math.floor((x/56+.5)*width))+c]
      assert.ok(at(-25,-3,0)>at(-14,-3,0),'cool skylight at curtain wall')
      assert.ok(stations.every(([x,z])=>at(x,z,1)>200),'local task lighting')
      assert.ok(at(-26,-3,2)>100,'contact at the wall')
      const sun=Array.from({length:40},(_,i)=>at(-24,i/10-5,3))
      assert.ok(Math.max(...sun)>230&&Math.min(...sun)<150,'window mullions interrupt sunlight')
      assert.equal(at(0,0,3),0,'interior protected from direct sun')
    }
    assert.ok(paths.every(path=>path.material.map===terrazzo.map))
    assert.notEqual(terrazzo.map.source,plant.floor.map.source)
    assert.equal(terrazzo.roughnessMap.source,plant.floor.roughnessMap.source)
    assert.notEqual(terrazzo.roughnessMap,plant.floor.roughnessMap)
    assert.equal(terrazzo.bumpMap,terrazzo.roughnessMap)
    for(const m of [...paths,...carpets]){
      const {position,normal,uv}=m.geometry.attributes
      for(let i=0;i<position.count;i++)if(normal.getY(i)>.9){
        assert.ok(Math.abs(uv.getX(i)-m.position.x-m.scale.x*position.getX(i))<.00001)
        assert.ok(Math.abs(uv.getY(i)+m.position.z+m.scale.z*position.getZ(i))<.00001)
      }
    }
    assert.equal(world.getObjectsByProperty('name','Station technician').length,0)
    const staff=world.getObjectByName('Engineering office staff')
    assert.equal(staff.userData.roles.filter(role=>role==='desk').length,33)
    assert.equal(staff.userData.roles.length,62)
    assert.equal(staff.userData.roles.filter(role=>role==='mentor').length,2)
    assert.ok(staff.userData.roles.includes('presenter'))
    assert.ok(staff.userData.roles.includes('explainer'))
    assert.equal(staff.userData.roles.filter(role=>role==='walk').length,4)
    for(const batch of staff.children){
      assert.ok(batch.isInstancedMesh)
      assert.ok(batch.count>0&&batch.count<=batch.instanceMatrix.count,batch.name)
      assert.ok(batch.instanceMatrix.array.every(Number.isFinite),batch.name)
    }
    // Check the shared turntable, both excavator booms and their review copies.
    for(const name of ['Design rig','Compact excavator','Medium excavator']){
      const stands=world.getObjectsByProperty('name',name)
      assert.equal(stands.length,2)
      for(const stand of stands){
        const shell=stand.getObjectByName('House').children.find(o=>o.material?.name==='BodyPaint')
        assert.equal(shell.material.color.getHex(),0xf6b817)
        if(name!=='Design rig'){
          const front=stand.getObjectByName(name.split(' ')[0]+' bodyPaint')
          assert.ok(front.material.color.equals(shell.material.color))
        }
      }
    }
    const units=world.getObjectsByProperty('name','Design rig')
    assert.equal(units.length,2)
    for(const root of units)for(const [i,id] of ids.entries()){
      const part=root.getObjectByName(id)
      assert.ok(part.visible)
      assert.notEqual(part,model.units[i])
      assert.equal(part.children[0].geometry,model.units[i].children[0].geometry)
      assert.equal(part.children[0].material,model.units[i].children[0].material)
      assert.equal(part.scale.y,model.units[i].scale.y)
    }
    let disposed=0
    snapshot.borrowed.forEach(x=>x.addEventListener('dispose',()=>disposed++))
    const tower=world.getObjectByName('R&D lower storeys')
    const uniforms=new Set()
    let panes=0
    tower.traverse(o=>{
      if(!o.isMesh)return
      const mat=o.material,shader={...T.ShaderLib.basic,uniforms:{}}
      mat.onBeforeCompile(shader)
      assert.match(shader.vertexShader,/instanceMatrix\*rdPoint/)
      assert.match(shader.fragmentShader,/mix\(rdBackdrop,outgoingLight,rdLight\)/)
      assert.equal(shader.uniforms.rdBackdrop.value,world.background)
      assert.equal(mat.fog,false)
      assert.equal(mat.toneMapped,false)
      if(mat.map)panes++
      uniforms.add(shader.uniforms.rdApproach)
    })
    assert.ok(panes>0)
    assert.equal(uniforms.size,1)
    const [light]=uniforms
    assert.equal(light.value,0)
    const inside=world.getObjectByName('Office equipment')
    inside.traverse(o=>{if(o.isMesh)assert.notEqual(o.material.customProgramCacheKey(),'rd-lower-storeys')})
    const district=world.getObjectByName('Office district')
    const returns=new Map()
    let travelTime=2250
    for(const f of [0,.4,.62,.76,.82,1,.82,.76,.62,.4,0]){
      inputs.current.section=-1;inputs.current.travel={lift:1-f}
      frame(travelTime+=48)
      assert.equal(district.visible,f<.79)
      assert.equal(light.value,1-T.MathUtils.smoothstep(f,.34,.79))
      if(returns.has(f))assert.equal(returns.get(f),light.value,'departure retraces the same light curve')
      returns.set(f,light.value)
      assert.ok(cam.position.toArray().every(Number.isFinite))
      if(f===0)assert.ok(cam.position.y>300)
      if(f>.63)checkFloorPrecision(cam)
      assert.equal(world.getObjectByName('Office equipment').visible,f>.63)
      assert.equal(world.getObjectByName('Level 12 roof and curtain wall').visible,f<.84)
    }
    // Skip or cancel at altitude, including returning to an already cached floor.
    inputs.current.travel=null;frame(travelTime+48)
    assert.equal(district.visible,false)
    assert.equal(light.value,0)
    assert.equal(inside.visible,true)
    assert.equal(world.getObjectByName('Engineering transfers').visible,true)
    const trims=stations.map((_,i)=>world.getObjectByName('Task light '+i))
    assert.ok(trims.every(t=>!t.visible),'history keeps the work lights off')
    inputs.current.flow=null
    for(const ready of [[0],[1],[2,3],[3],[4],[]]){
      inputs.current.ready=ready
      pins.forEach((pin,i)=>{
        pin.offsetWidth=w>940?(ready.includes(i)?186:175):w>760?(ready.includes(i)?173:142):(ready.includes(i)?142:100)
        pin.offsetHeight=ready.includes(i)?(w>940?64:57):(w>940?51:31)
      })
      frame(travelTime+=80)
      for(const [i,light] of trims.entries()){
        const [x,z]=stations[i]
        assert.equal(light.visible,ready.includes(i))
        assert.equal(light.position.x,x)
        assert.equal(light.position.z,z)
        if(i===1)assert.ok(Math.abs(light.position.y-.099)<.001,'light follows the floor plinth')
        else assert.ok(light.position.y>.745&&light.position.y<.93)
        const box=new T.Box3().setFromObject(light)
        assert.ok(box.getSize(new T.Vector3()).x>1.6)
        assert.ok(light.geometry.attributes.position.array.every(Number.isFinite))
        if(light.visible){
          const tag=pins[i].style
          const a=parseFloat(tag['--tilt']),d=parseFloat(tag['--leader'])
          const desk=new T.Vector3(x,light.position.y,z+[.81,.36,.565,.4865,.635][i]).project(cam)
          assert.ok(Math.abs(parseFloat(tag.left)-Math.sin(a)*d-(1+desk.x)*w/2)<.01)
          assert.ok(Math.abs(parseFloat(tag.top)+Math.cos(a)*d-(1-desk.y)*h/2)<.01)
        }
      }
      for(const [i,a] of pins.entries())for(const [j,b] of pins.entries()){
        if(i>=j)continue
        const x=Math.abs(parseFloat(a.style.left)-parseFloat(b.style.left))
        const y=parseFloat(a.style.top)-parseFloat(b.style.top)
        assert.ok(x>=(a.offsetWidth+b.offsetWidth)/2+1||y>=a.offsetHeight+1||-y>=b.offsetHeight+1,
          'task pin collision '+[w,h,i,j,ready,x,y].join('/'))
      }
    }
    // The tour shares the actual monitor textures. Both validation desks
    // stay visible, and the final shot restores the complete floor.
    const eye=cam.position.clone()
    const cues=world.getObjectByName('Overview handoffs')
    const sheets=stations.map((_,i)=>world.getObjectByName('Desk preview '+i))
    const records=world.getObjectByName('Engineering transfers')
    Object.assign(inputs.current,{orientation:true,model:0,reduced:false})
    const sequence=[[0],[1],[2,3],[4],[]]
    for(const [index,ready] of sequence.entries()){
      Object.assign(inputs.current,{ready,overviewClock:{index,elapsed:1080}})
      frame(travelTime+=80)
      const travelling=cam.position.clone()
      for(const k of ready)assert.ok(sheets[k].material.opacity>0&&sheets[k].material.opacity<1)
      inputs.current.tourPaused=true
      frame(travelTime+=80)
      assert.ok(travelling.distanceTo(cam.position)<.00001,'pause holds camera')
      for(const k of ready)assert.equal(sheets[k].material.opacity,1,'pause makes the drawing fully opaque')
      inputs.current.tourPaused=false
      inputs.current.overviewClock.elapsed=1800
      frame(travelTime+=80)
      assert.equal(cues.visible,false)
      assert.equal(records.visible,false)
      if(index<4){
        assert.ok(eye.distanceTo(cam.position)>2)
        assert.ok(cam.position.y<eye.y)
        for(const k of ready){
          const [x,z]=stations[k]
          const p=new T.Vector3(x,1.05,z).project(cam)
          assert.ok(Math.abs(p.x)<.93&&p.y<-.32&&p.y>-.56,'desk in shot '+[w,h,index,k,p.x,p.y])
        }
      }else assert.ok(eye.distanceTo(cam.position)<.00001)
      const held=cam.position.clone()
      for(const [i,sheet] of sheets.entries()){
        if(ready.length&&!ready.includes(i)){
          assert.equal(pins[i].style.visibility,'hidden')
          assert.equal(pins[i].style['--leader'],'0px')
        }
        assert.equal(sheet.visible,ready.includes(i),'preview '+[i,index,w,h])
        if(!sheet.visible)continue
        const center=sheet.position.clone().project(cam)
        assert.ok(Math.abs(center.x)<1&&Math.abs(center.y)<1)
        const extent=new T.Vector3(.5,.5,0).applyMatrix4(sheet.matrixWorld).project(cam)
        const width=(extent.x-center.x)*w
        assert.ok(width>Math.min(w*.39,h*.56,650),'legible sample '+[i,w,h,width])
        assert.ok(extent.x<=1&&extent.y<.94&&center.x*2-extent.x>=-1)
        if(i===1||i===3)assert.equal(sheet.material.map,previews.get(i===1?'Tooling CAD model':'Offline welding simulation').texture)
      }
      inputs.current.overviewClock.elapsed=4050
      frame(travelTime+=80)
      assert.ok(held.distanceTo(cam.position)<.00001)
      assert.equal(cues.visible,index<4)
      if(index<4)assert.equal(cues.children.filter(o=>o.visible).length,[1,2,2,1][index])
      assert.equal(records.visible,false)
      assert.equal(previews.size,2)
    }
    Object.assign(inputs.current,{overviewClock:null,ready:[1],nearby:[0,2,3],model:2,reduced:true})
    frame(travelTime+=80)
    assert.ok(trims[1].material.opacity>trims[0].material.opacity)
    assert.deepEqual(trims.map(m=>m.visible),[true,true,true,true,false])
    assert.ok(!cues.visible&&sheets.every(sheet=>!sheet.visible))
    Object.assign(inputs.current,{orientation:false,nearby:null,ready:[]})
    view.suspend()
    const count=rendered
    frame(3000)
    assert.equal(rendered,count)
    assert.equal(disposed,0)
    assert.equal(released,0)
  }
  delete inputs.current.flow
  const handlers={}
  const host={...event,clientWidth:1440,clientHeight:835,append(){},
    getBoundingClientRect:()=>({left:0,top:0}),
    addEventListener:(k,f)=>handlers[k]=f,
    removeEventListener:k=>delete handlers[k]
  }
  const params={...p,length:4800}
  const next=run(params).plan
  let selection
  const tags=stations.map(()=>({style:{},offsetWidth:165,offsetHeight:56}))
  const view=cache.attach(host,inputs,tags,i=>selection=i,()=>{},params,next)
  let time=4000
  frame(time)
  // Check actual scaled geometry, including the installed monitor arms.
  function dimensions(o){
    return new T.Box3().setFromObject(o,true).getSize(new T.Vector3())
  }
  for(const name of ['Engineering workstation','Reference monitor']){
    const panels=world.getObjectsByProperty('name',name)
    assert.equal(panels.length,46)
    for(const panel of panels){
      const size=dimensions(panel)
      assert.ok(Math.abs(Math.hypot(size.x,size.y,size.z)-.686)<.01)
    }
  }
  const sheet=dimensions(world.getObjectByName('A0 nesting sheet'))
  assert.ok(Math.abs(sheet.x-1.189)<.001&&Math.abs(sheet.z-.841)<.001)
  const device=dimensions(world.getObjectByName('Roll plotter'))
  assert.ok(Math.abs(device.x-1.317)<.005&&Math.abs(device.z-.605)<.02&&Math.abs(device.y-.932)<.01,device.toArray())
  for(const name of ['Design rig','Compact excavator','Medium excavator']){
    const pair=world.getObjectsByProperty('name',name)
    assert.equal(pair.length,2)
    const [large,small]=pair.map(o=>new T.Box3().setFromObject(o,true)).sort((a,b)=>b.max.y-a.max.y)
    assert.ok(large.min.y>.871&&large.min.y<.875&&large.max.y<2)
    assert.ok(small.min.y>.798&&small.min.y<.803&&small.max.y<1.33)
    assert.ok(Math.abs(large.getSize(new T.Vector3()).y-2*small.getSize(new T.Vector3()).y)<.001)
  }
  // The physical office contains the displays only. Exercise the actual
  // cached render targets, including the first frame following preloading.
  assert.equal(previews.size,2)
  for(const [sim,panel,model] of [['Tooling CAD model','Fixture CAD display','Digital fixture'],['Offline welding simulation','Weld simulation display','Digital welding robot']]){
    const preview=previews.get(sim),display=world.getObjectByName(panel)
    assert.equal(world.getObjectByName(model),undefined)
    assert.ok(preview.scene.getObjectByName(model))
    assert.equal(display.material.map,preview.texture)
    const size=dimensions(display)
    const inches=panel==='Fixture CAD display'?135:85
    assert.ok(Math.abs(Math.hypot(size.x,size.y,size.z)-inches*.0254)<.01)
  }
  function insideMonitor(preview){
    const {scene,cam}=preview
    const extent=new T.Box3(),view=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const m=new T.Matrix4(),p=new T.Vector3()
    scene.traverse(o=>{
      if(!o.isMesh)return
      const pos=o.geometry.attributes.position
      for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
        if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)}
        else m.copy(o.matrixWorld)
        m.premultiply(view)
        for(let j=0;j<pos.count;j++)extent.expandByPoint(p.fromBufferAttribute(pos,j).applyMatrix4(m))
      }
    })
    assert.ok(extent.min.x>-.97&&extent.max.x<.97&&extent.min.y>-.84&&extent.max.y<.82,scene.name+JSON.stringify(extent))
  }
  const cad=previews.get('Tooling CAD model'),weld=previews.get('Offline welding simulation')
  const fixtureScreen=world.getObjectByName('Fixture CAD display')
  const standBox=new T.Box3().setFromObject(fixtureScreen.parent,true)
  const toe=new T.Box3().setFromObject(world.getObjectByName('Display floor contact'),true)
  const sideDesk=new T.Box3().setFromObject(world.getObjectByName('Tooling side desk'),true)
  assert.ok(Math.abs(toe.min.y)<.001&&standBox.max.y>2.2)
  assert.ok(sideDesk.min.x>standBox.max.x+.25,'station is clear of the screen')
  const plotMap=world.getObjectByName('Process sheet A3').material.map
  assert.ok(world.getObjectByName('CAD keyboard')&&world.getObjectByName('3D navigation controller'))
  assert.equal(cad.texture.image.width,1920)
  assert.ok(cad.scene.getObjectByName('Fixture workpiece / SF-SG'))
  const swing=cad.scene.getObjectByName('Swing arm 0')
  for(const open of [true,false]){
    Object.assign(inputs.current,{section:1,open,reduced:true});frame(time+=40)
    assert.equal(Math.abs(swing.rotation.y)>1,open)
    insideMonitor(cad)
  }
  for(const [model,j] of [[0,1],[1,0],[2,0],[0,0]]){
    const stamp=plotMap.version
    const r=studyProject(projectOf({},model,j))
    inputs.current.toolingProject=r;frame(time+=40)
    assert.ok(plotMap.version>stamp)
    const plate=cad.scene.getObjectByName('Fixture workpiece / '+r.part.id)
    assert.ok(plate&&plate.geometry.attributes.finish)
    assert.equal(cad.scene.getObjectByName('Datum pin 2').visible,r.row.holes.length>=2)
    insideMonitor(cad)
    const stable=plotMap.version
    frame(time+=40)
    assert.equal(plotMap.version,stable)
  }
  inputs.current.toolingProject=null
  for(const u of [0,.25,.5,.75,1]){
    Object.assign(inputs.current,{section:3,u});frame(time+=40)
    assert.equal(weld.scene.getObjectByName('TCP cursor').matrixWorld.elements[12],(u*2-1)*1.36)
    insideMonitor(weld)
  }
  // Both physical displays must use the same order geometry as dispatch,
  // then restore their own studies when the order is closed.
  function pickOrderObject(point,n,label){
    const hit=point.project(cam)
    const event={clientX:720*(1+hit.x),clientY:417.5*(1-hit.y),button:0}
    let selected=null
    inputs.current.orderPick=i=>selected=i
    handlers.pointerdown(event);handlers.pointerup({...event,clientX:event.clientX+28})
    assert.equal(selected,null,'dragging on '+label)
    handlers.pointerdown(event);handlers.pointerup(event)
    assert.equal(selected,n,'select '+label)
  }
  const mxRelease={width:600,rows:solve().best,number:1,coversFirst:true}
  const program=programFor(makeExecution(mxRelease,true),2).board
  Object.assign(inputs.current,{section:1,batch:true,model:2,open:true,orderRevision:1,orderPlan:mxRelease})
  frame(time+=60)
  assert.equal(cad.scene.getObjectByName('Digital fixture').visible,false)
  pickOrderObject(world.getObjectByName('Fixture CAD display').getWorldPosition(new T.Vector3()),0,'order fixture')
  const cover=cad.scene.getObjectByName('MX-03-C-L-3')
  assert.ok(cover&&cover.position.y>2)
  Object.assign(inputs.current,{open:false});frame(time+=60)
  assert.ok(cover.position.y<1.6)
  Object.assign(inputs.current,{section:2,rows:mxRelease.rows,study:solve(600,0,true)});frame(time+=60)
  const plane=world.getObjectByName('A0 nesting sheet')
  pickOrderObject(plane.getWorldPosition(new T.Vector3()),1,'second NC sheet')
  Object.assign(inputs.current,{section:3,study:null,orderProgram:program,u:.22});frame(time+=60)
  assert.equal(weld.scene.getObjectByName('Digital welding robot').visible,false)
  assert.ok(weld.scene.getObjectByName('MX-03-C-L-1'))
  pickOrderObject(world.getObjectByName('Weld simulation display').getWorldPosition(new T.Vector3()),0,'welding screen')
  Object.assign(inputs.current,{u:.74,weldSide:1});frame(time+=60)
  assert.ok(weld.scene.getObjectByName('MX-03-C-R-3'))
  Object.assign(inputs.current,{section:4,orderProgram:null,rows:mxRelease.rows});frame(time+=60)
  assert.ok(weld.scene.getObjectByName('Digital welding robot').visible)
  assert.ok(cad.scene.getObjectByName('Digital fixture').visible)
  const scheduleScreen=world.getObjectByName('Project schedule display').getObjectByName('Project schedule surface')
  function scheduleVisible(){
    let visible=false
    world.traverseVisible(o=>{if(o===scheduleScreen.parent)visible=true})
    return visible
  }
  assert.ok(scheduleVisible(),'the project desk shows the schedule and its stand')
  pickOrderObject(scheduleScreen.localToWorld(new T.Vector3(0,-.38,0)),2,'C on meeting display')
  Object.assign(inputs.current,{section:0,split:false});frame(time+=60)
  const demo=world.getObjectByName('Medium excavator')
  const track=demo.getObjectByName(ids[0])
  pickOrderObject(new T.Box3().setFromObject(track,true).getCenter(new T.Vector3()),0,'3D excavator')
  Object.assign(inputs.current,{batch:false,orderPlan:null,orderPick:null,model:2})
  for(const split of [true,false]){
    Object.assign(inputs.current,{section:0,split});frame(time+=40)
    assert.equal(world.getObjectByName('Display lift').visible,split)
  }
  // A preview must frame the requested geometry on the same design table.
  // Both review copies and the plant use the original, shared materials.
  const stand=world.getObjectByName('Design rig'),table=stand.parent
  const face=world.getObjectByName('Machined turntable face')
  const index=world.getObjectByName('Fixed turntable index')
  assert.equal(face.parent,table)
  assert.equal(index.parent.name,'Product model cabinet')
  assert.equal(face.material.map.image.width,1024)
  assert.equal(face.material.bumpMap,face.material.map)
  assert.ok(Math.abs(face.getWorldPosition(new T.Vector3()).y-.8735)<1e-6)
  assert.ok(new T.Vector3(0,0,1).transformDirection(face.matrixWorld).y>.999)
  const fixed=index.matrixWorld.clone(),plate=face.matrixWorld.clone()
  frame(time+=1400)
  assert.ok(!face.matrixWorld.equals(plate))
  assert.ok(index.matrixWorld.equals(fixed))
  const shell=stand.getObjectByName('House').children.find(o=>o.isMesh)
  const original=shell.material
  const startEye=cam.position.clone()
  for(const [model,n] of [[0,6],[1,3],[2,3]]){
    for(let j=0;j<n;j++){
      const r=studyProject(projectOf({},model,j),params)
      const measure=supplyMeasure(r,{})
      Object.assign(inputs.current,{model,inspection:{project:r,option:0,measure}})
      frame(time+=45)
      const object=r.part?world.getObjectByName('Checked drawing '+r.part.id):stand.getObjectByName(ids[r.index])
      assert.ok(object,r.key+' has a 3D target')
      const target=new T.Box3().setFromObject(object,true).getCenter(new T.Vector3())
      const at=target.clone().project(cam)
      assert.ok(Math.abs(at.x+.426)<.008&&Math.abs(at.y)<.008,r.key+' centred '+at.toArray())
      assert.ok(cam.position.distanceTo(target)<startEye.distanceTo(target),r.key+' closer')
      if(!model)assert.notEqual(shell.material,original)
      assert.notEqual(stand,world.getObjectsByProperty('name','Design rig')[1])
      if(r.part?.motor){
        const {geometry}=object.children[0]
        const [diameter,length]=r.part.dims
        const size=geometry.boundingBox.getSize(new T.Vector3())
        assert.ok(Math.abs(size.x-diameter)<.01&&Math.abs(size[r.part.axis]-length)<.01)
        assert.ok(geometry.attributes.position.count>1000)
      }
      assert.equal(world.getObjectsByProperty('name','Design rig')[1].getObjectByName('House').children.find(o=>o.isMesh).material,original)
      const frozen=table.rotation.y,eye=cam.position.clone(),atRest=face.matrixWorld.clone()
      const mark=measure&&object.getObjectByName('Measure '+measure.id)
      const finishes=[]
      if(measure){
        assert.ok(mark,measure.id+' has its own local witness mark')
        assert.equal(mark.children[0].material.color.getHex(),0x63ecce)
        object.traverse(o=>{
          if(o.isMesh&&o.parent!==mark)finishes.push([o,o.material,o.material.color.getHex()])
        })
        assert.ok(finishes.length)
      }
      Object.assign(inputs.current.inspection,{option:1,measure:supplyMeasure(r,{},1)})
      frame(time+=60)
      if(mark){
        assert.equal(mark.children[0].material.color.getHex(),0xff7035)
        for(const [o,mat,color] of finishes){
          assert.equal(o.material,mat)
          assert.equal(o.material.color.getHex(),color,measure.id+' keeps its finish')
        }
      }
      assert.ok(cam.position.distanceTo(eye)<1e-6)
      assert.equal(table.rotation.y,frozen)
      assert.ok(face.matrixWorld.equals(atRest))
      if(r.row){
        const plane=object.children[0].children.at(-1)
        assert.ok(plane.visible)
        const vp=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(plane.matrixWorld)
        const face=plane.worldToLocal(cam.position.clone()).z>0?1:-1
        const layout=bores=>plateLayout(r,vp,face,826,835,false,bores,1440,835)
        const {length,width,stock}=layout(false)
        assert.ok(length.visible&&width.visible&&stock.label.distanceTo(stock.at)>30)
        const {holes,pitch}=layout(true)
        assert.equal(holes.length,r.holes.length)
        for(const {at,label,i} of holes){
          const ring=plane.children[i*2+(face>0?1:0)].getWorldPosition(new T.Vector3()).project(cam)
          assert.ok(at.distanceTo(new T.Vector2((ring.x+1)*720,(1-ring.y)*417.5))<1,r.key+' tracks the installed bore')
          assert.ok(label.x>73&&label.x<826-73&&label.y>29&&label.y<835-29)
        }
        if(holes.length===2)assert.ok(pitch.visible,r.key+' has a legible pitch')
      }
    }
  }
  Object.assign(inputs.current,{model:0,inspection:null})
  frame(time+=45)
  assert.equal(shell.material,original)
  assert.ok(cam.position.distanceTo(startEye)<1e-5)
  assert.equal(world.getObjectByName('Checked drawing EX-M-TR16'),undefined)
  for(const id of ['DH-03','KB-01','EX-S-UP07','EX-M-TR16'])assert.equal(world.getObjectByName('Measure '+id),undefined)
  inputs.current.section=-1;frame(time+=40)
  for(const [i,[x,z]] of stations.entries()){
    const hit=new T.Vector3(x,1.03,z).project(cam)
    const pos={clientX:720*(1+hit.x),clientY:417.5*(1-hit.y)}
    selection=null
    handlers.pointerdown({...pos,button:2});handlers.pointerup(pos)
    assert.equal(selection,null,'panning does not enter a station')
    handlers.pointerdown({...pos,button:0});handlers.pointerup(pos)
    assert.equal(selection,i,'direct 3D selection')
  }
  inputs.current.section=0;frame(time+=40)
  selection=null
  const blank={clientX:170,clientY:100}
  handlers.pointerdown({...blank,button:0});handlers.pointerup({...blank,clientX:240})
  assert.equal(selection,null,'drags stay in the department')
  handlers.pointerdown({...blank,button:0});handlers.pointerup(blank)
  assert.equal(selection,-1,'clicking clear space returns to the overview')
  inputs.current.section=-1;frame(time+=40)
  Object.assign(inputs.current,{orientation:true,ready:[2,3],overviewClock:{index:2,elapsed:1400}})
  frame(time+=40)
  const preview=world.getObjectByName('Desk preview 2')
  assert.ok(preview.visible)
  const center=preview.position.clone().project(cam)
  const onPreview={clientX:720*(1+center.x),clientY:417.5*(1-center.y),button:0}
  handlers.pointerdown(onPreview)
  inputs.current.overviewClock=null
  frame(time+=40)
  assert.equal(preview.visible,false)
  handlers.pointerup(onPreview)
  assert.equal(selection,2,'a click on the enlarged output opens its own desk after tour interruption')
  const tourPlan=mixedLayout(plantRequest({},p))
  const reduced=inputs.current.reduced
  inputs.current.reduced=false
  const ncMap=preview.material.map
  const cues=world.getObjectByName('Overview handoffs')
  for(const index of [5,6,7,8]){
    Object.assign(inputs.current,{tourPlan,ready:index===6||index===7?[2]:[],overviewClock:{index,elapsed:2550}})
    frame(time+=40)
    if(index===5||index===8){
      assert.equal(preview.visible,false)
      assert.ok(cues.visible)
      assert.equal(cues.children.find(o=>o.visible)?.name,index===5?'Overview 5 to 2':'Overview 2 to 5')
    }else{
      assert.ok(preview.visible)
      assert.notEqual(preview.material.map,ncMap)
      if(index===7){
        assert.equal(preview.material.map,previews.get('Plant order cutting preview').texture)
        assert.equal(world.getObjectByName('NC sheet cutting station').visible,false)
      }
    }
  }
  Object.assign(inputs.current,{orientation:false,ready:[],overviewClock:null,tourPlan:null,reduced})
  frame(time+=40)
  assert.equal(preview.material.map,ncMap)
  assert.equal(cues.visible,false)
  // Validate the walkable width against the constructed floor, including
  // transformed instances of the desks, chair backs and glass partitions.
  const obstacles=[],floorPatches=[]
  for(const name of ['Engineering floor plate','Engineering workstations','Engineering conference table','Drawing archive','Demonstration furniture']){
    world.getObjectByName(name).traverse(o=>{
      if(!o.isMesh)return
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      const m=new T.Matrix4()
      for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
        if(o.isInstancedMesh){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)}
        else m.copy(o.matrixWorld)
        const b=o.geometry.boundingBox.clone().applyMatrix4(m)
        if(b.min.y<1.8&&b.max.y>.12)obstacles.push({b,name})
        if(name==='Engineering floor plate'&&Math.abs(b.max.y)<1e-5&&b.min.y<-.01)floorPatches.push(b)
      }
    })
  }
  // Raising depth precision cannot fix overlapping coplanar surfaces.
  assert.ok(floorPatches.length>=16)
  for(const [i,a] of floorPatches.entries())for(const b of floorPatches.slice(i+1)){
    const overlap=a.clone().intersect(b).getSize(new T.Vector3())
    assert.ok(overlap.x<.0001||overlap.z<.0001,'overlapping office floor finishes')
  }
  for(const aisle of aisles){
    const travel=makeWalkway(aisle)
    let closest=Infinity,near,px,pz,stops=0
    for(let i=0;i<=900;i++){
      const {x,z,amount,yaw}=travel(i*.05)
      assert.ok(Number.isFinite(yaw))
      if(i)assert.ok(Math.hypot(x-px,z-pz)<=aisle.speed*.051,aisle.id+' jumps between frames')
      if(amount===0)stops++
      px=x;pz=z
      for(const {b,name} of obstacles){
        const gap=Math.max(b.min.x-x,x-b.max.x,b.min.z-z,z-b.max.z)
        if(gap<closest){closest=gap;near=[x,z,name,b.min.toArray(),b.max.toArray()]}
      }
    }
    assert.ok(closest>.47,aisle.id+' obstacle at '+JSON.stringify(near))
    assert.ok(stops>30,aisle.id+' stops at its destination')
  }

  const people=world.getObjectByName('Engineering office staff')
  const hips=people.getObjectByName('Office staff / waist')
  const wrists=people.getObjectByName('Office staff / handR')
  const position=(batch,i)=>new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(batch.instanceMatrix.array,i*16))
  const hiddenIndices=batch=>Array.from({length:batch.count},(_,i)=>i)
    .filter(i=>batch.instanceMatrix.array[i*16+5]===0&&batch.instanceMatrix.array[i*16]===0&&batch.instanceMatrix.array[i*16+10]===0)
  const shadows=people.getObjectByName('Office contact shadows')
  const firstPair=people.userData.roles.indexOf('explainer')
  const walker=people.userData.roles.indexOf('walk')
  const eastWalkers=['Lift to virtual engineering','Tooling to CAD'].map(id=>walker+aisles.findIndex(a=>a.id===id))
  const tablets=people.getObjectByName('Office staff / tablet')
  function verifyFocus(desk){
    const near=firstPair+desk*2
    const expected=desk<0?[]:[near,near+1]
    if(desk===1)expected.push(...eastWalkers)
    assert.deepEqual(hiddenIndices(hips),expected,'clear the reviewers and the routes crossing the display')
    assert.deepEqual(hiddenIndices(wrists),expected)
    assert.equal(hiddenIndices(shadows).length,expected.length)
    assert.equal(hiddenIndices(tablets).length,desk===1?2:desk<0||desk===4?0:1)
  }
  inputs.current.motion=false
  for(const desk of [0,1,2,3,4,-1]){
    inputs.current.section=desk;frame(time+=45)
    verifyFocus(desk)
  }
  inputs.current.motion=true
  const start=position(hips,walker),key=position(wrists,0)
  inputs.current.motion=false
  const stable=people.children.map(m=>m.instanceMatrix.array.slice())
  for(let n=0;n<5;n++)frame(time+=50)
  people.children.forEach((m,i)=>assert.deepEqual(m.instanceMatrix.array,stable[i],m.name))
  inputs.current.motion=true
  for(let n=0;n<8;n++)frame(time+=50)
  assert.ok(position(hips,walker).distanceTo(start)>.38,'walk resumes after pausing')
  assert.ok(position(wrists,0).distanceTo(key)>.001,'typing resumes after pausing')
  inputs.current.reduced=false
  for(const i of [0,1,2,3,4,-1]){
    const last=cam.position.clone()
    inputs.current.section=i
    frame(time+=33)
    assert.ok(cam.position.distanceTo(last)<3,'controlled first step from '+i)
    if(i===1)verifyFocus(1)
    for(let step=0;step<28;step++){
      frame(time+=33)
      if(i===1)verifyFocus(1)
    }
    verifyFocus(i)
    assert.ok(cam.position.toArray().every(Number.isFinite))
    if(i>=0){
      const [x,z]=stations[i]
      const pt=new T.Vector3(x,[1.30,1.39,.92,1.465,1.04][i],z).project(cam)
      assert.ok(Math.abs(pt.z)<1,'station remains between camera clipping planes')
      assert.ok(pt.x> -1&&pt.x<.35&&Math.abs(pt.y)<1,'clear of the side panel '+i)
    }
  }
  inputs.current.reduced=true
  const workspace=world.getObjectByName('Engineering workbench')
  // A 1366 × 768 laptop leaves this viewport after both panels and the header.
  const originalSize={clientWidth:host.clientWidth,clientHeight:host.clientHeight}
  Object.assign(host,{clientWidth:1366-246-328,clientHeight:768-56})
  resizeFloor()
  for(const model of [0,1,2]){
    const r=studyProject(projectOf({},model,0))
    for(const op of ['stock','profile','rough','finish','fixture','check']){
      const process=processPlan(r,{op})
      Object.assign(inputs.current,{section:1,model,workspace:{mode:process.mode,process,r,topView:false}})
      frame(time+=40)
      const shown=[]
      workspace.traverseVisible(o=>{if(o.name)shown.push(o.name)})
      assert.ok(shown.includes('Workbench studio backdrop'))
      assert.equal(world.getObjectByName('R&D lower storeys').visible,false,'no slab behind the process model')
      assert.ok(!shown.includes('NC cutting point')&&!shown.includes('Weld positioner'))
      assert.equal(shown.includes('Slotted tooling table'),op==='fixture')
      const name=op==='fixture'?'Selected drawing':'Process stock '+r.part.id
      assert.ok(shown.includes(name))
      assert.equal(!!cam.view?.enabled,false,'no offset for old department sidebar')
      const playback=inputs.current.workspace.playback={index:process.steps.indexOf(process.op),mix:.45}
      frame(time+=40)
      const removed=workspace.getObjectByName('Removed stock / '+op)
      if(['profile','rough','finish'].includes(op)){
        assert.ok(removed?.parent.visible)
        assert.ok(removed.parent.position.z>0)
        assert.ok(removed.geometry.attributes.position.array.every(Number.isFinite))
      }
      if(op==='fixture'){
        assert.ok(Math.abs(workspace.getObjectByName('Swing arm 0').rotation.y)>1)
        assert.ok(shown.includes('Trial fillet A'))
        assert.ok(!shown.includes('Trial fillet B'))
        const paired=studyProject({...r.p,paired:true})
        inputs.current.workspace.r=paired
        inputs.current.workspace.process=processPlan(paired,{op})
        frame(time+=40)
        const pair=[]
        workspace.traverseVisible(o=>{if(o.name.startsWith('Trial fillet'))pair.push(o.name)})
        assert.deepEqual(pair,['Trial fillet A','Trial fillet B'])
      }else assert.ok(!shown.includes('Trial fillet A')&&!shown.includes('Trial fillet B'))
      playback.mix=1
      frame(time+=40)
      if(removed)assert.equal(removed.parent.visible,false)
      if(op==='check')assert.equal(workspace.getObjectByName('Slotted tooling table').parent.visible,false)

      const piece=workspace.getObjectByName(name),vertices=piece.geometry.attributes.position
      const point=new T.Vector3()
      for(let i=0;i<vertices.count;i++){
        point.fromBufferAttribute(vertices,i).applyMatrix4(piece.matrixWorld).project(cam)
        const y=(1-point.y)*host.clientHeight/2
        assert.ok(Math.abs(point.x)<1&&y>42&&y<host.clientHeight-94,name+' clears the trail and toolbar at '+op)
      }
    }
  }
  // In-process checks measure the part at their insertion point, not the
  // final drawing. Exercise both inspection overlays on the real stage.
  for(const model of [0,1,2]){
    for(const gateMethod of [0,1]){
      const r=studyProject({...projectOf({},model,0),semi:true,gateAfter:'semi',gateMethod})
      for(const op of ['semi','gate','finish']){
        const process=processPlan(r,{op})
        const playback={index:process.steps.indexOf(process.op),mix:.45}
        Object.assign(inputs.current,{model,workspace:{mode:process.mode,process,r,playback}})
        frame(time+=40)
        const mesh=workspace.getObjectByName('Process stock '+r.part.id)
        assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
        if(op==='gate'){
          const points=mesh.getObjectByName('Inspection features')
          assert.equal(points.geometry.attributes.position.count,r.row.holes.length*(gateMethod?12:4))
          assert.deepEqual(process.drawing.holes,process.semiHoles)
        }else{
          const removed=mesh.getObjectByName('Removed stock / '+op)
          assert.ok(removed.parent.visible)
          assert.ok(removed.geometry.attributes.position.array.every(Number.isFinite))
        }
      }
    }
  }
  const circularTable=workspace.getObjectByName('Drawing review table')
  assert.ok(circularTable.children.every(o=>['CylinderGeometry','RingGeometry'].includes(o.geometry.type)))
  for(const model of [0,1,2]){
    const parts=processCatalog(model,defaults,new Map())
    for(const shape of ['shaft','rod','ring','box','profile']){
      const item=parts.find(x=>x.part.shape===shape&&!x.part.bores?.length)
      if(!item)continue
      const r=referenceStudy({model,reference:item.part,draft:{semi:true,gateAfter:'semi',gateMethod:1}},defaults)
      for(const op of ['raw','machine','semi','gate','size','check']){
        const process=processPlan(r,{op})
        const playback={index:process.steps.indexOf(process.op),mix:.53}
        Object.assign(inputs.current,{model,workspace:{mode:process.mode,process,r,playback,drawing:process.machined||r.part}})
        frame(time+=40)
        const blank=workspace.getObjectByName('Machining blank')
        const witness=blank.parent.getObjectByName('Machining size witness')
        assert.ok(witness.geometry.attributes.position.array.every(Number.isFinite))
        assert.equal(blank.parent.getObjectByName('Inspection features').visible,op==='gate'||op==='check')
        assert.equal(blank.visible,op==='raw'||op==='machine')
        assert.equal(workspace.getObjectByName('Review drawing '+r.part.id).visible,op!=='raw')
        assert.ok(blank.children[0].geometry.attributes.position.array.every(Number.isFinite))
        assert.ok(blank.scale.toArray().every(v=>v>0&&Number.isFinite(v)))
        playback.mix=1
        frame(time+=40)
        assert.equal(blank.visible,op==='raw')
      }
    }
  }
  // Check actual mesh placement and reversible material removal, including
  // a backwards seek from the completed sheet to the very first pierce.
  for(const model of [0,1,2]){
    const r=blankForNC(studyProject(projectOf({},model,0)))
    const layout=ncLayout(r),board=layout.boards[0],clock={u:0}
    const nc={layout,board,clock,tab:'nest',item:board.items[0],paths:true}
    Object.assign(inputs.current,{section:2,model,workspace:{mode:'nc',r,nc}})
    frame(time+=40)
    const station=workspace.getObjectByName('NC sheet cutting station')
    assert.equal(scheduleVisible(),false,'no project schedule behind the nesting surface')
    const head=station.getObjectByName('NC cutting head')
    const slug=station.getObjectByName('NC slug 0/0')
    assert.ok(station.visible&&slug.visible&&!head.parent.visible)
    nc.tab='sim'
    for(const block of [board.blocks[0],board.blocks.at(-1)]){
      clock.u=blockTime(board,block)
      frame(time+=40)
      const {x,y}=ncAt(board,clock.u)
      assert.equal(scheduleVisible(),false,'no project display or stand behind the cutter')
      assert.ok(head.parent.visible)
      assert.ok(Math.abs(head.position.x-4.08*(x/layout.w-.5))<1e-6)
      assert.ok(Math.abs(head.parent.position.z-4.08*(layout.h/2-y)/layout.w)<1e-6)
    }
    clock.u=1
    frame(time+=40)
    assert.ok(!slug.visible&&!head.parent.visible)
    clock.u=0
    frame(time+=40)
    assert.ok(slug.visible&&head.parent.visible)
  }
  Object.assign(host,originalSize)
  resizeFloor()
  for(const [section,modes] of [['design','bom'],['route','fixture'],['program'],['robot','line'],['portfolio','review','forecast']].entries()){
    for(const mode of modes)for(const m of [0,1,2]){
      const r=studyProject(projectOf({},m,0))
      if(mode==='program')r.segments=cutSegments(r)
      inputs.current.anchor=mode==='design'&&m===0?{style:{},offsetWidth:162,offsetHeight:55,lastElementChild:{style:{}}}:null
      Object.assign(inputs.current,{section,model:m,workspace:{mode,r,u:.5,output:[1,3,2,3,4,4,5]}})
      frame(time+=40)
      assert.equal(world.getObjectByName('Office equipment').visible,false)
      assert.equal(world.getObjectByName('R&D lower storeys').visible,true)
      assert.equal(workspace.getObjectByName('Workbench studio backdrop').visible,false)
      assert.equal(workspace.visible,true)
      if(inputs.current.anchor){
        const pin=inputs.current.anchor
        assert.equal(pin.style.visibility,'visible')
        const [left,top]=[...pin.style.transform.matchAll(/([.0-9]+)px/g)].map(x=>Number(x[1]))
        const labelWidth=parseFloat(pin.lastElementChild.style.width)
        const theta=parseFloat(pin.lastElementChild.style.transform.slice(7))
        const part=workspace.getObjectByName('Design rig').getObjectByName(ids[6])
        const center=new T.Box3().setFromObject(part).getCenter(new T.Vector3()).project(cam)
        assert.ok(Math.abs((1+center.x)*720-left-162-labelWidth*Math.cos(theta))<.01)
        assert.ok(Math.abs((1-center.y)*417.5-top-27.5-labelWidth*Math.sin(theta))<.01)
      }
      let visible=0
      workspace.traverseVisible(o=>{
        assert.ok(o.matrixWorld.elements.every(Number.isFinite))
        if(o.isMesh){visible++;assert.ok(o.material?.isMaterial,mode+' material')}
      })
      assert.ok(visible>14,mode)
      const targets={line:['Station light 2',2],route:['Station light 0',0],portfolio:['Project stand 1',1],
        robot:['Torch clearance stop',0],forecast:['Daily output 4',4],fixture:['Fixture clamp 1',1]}
      if(targets[mode]||mode==='program'){
        let picked=null
        const work=inputs.current.workspace
        work.pick=id=>{picked=id}
        const [name,id]=targets[mode]||['NC cutting point',0]
        if(mode==='program'){
          work.u=r.segments[0].seek
          frame(time+=40)
        }
        const object=workspace.getObjectByName(name)
        const pos=object.getWorldPosition(new T.Vector3()).project(cam)
        const event={clientX:720*(1+pos.x),clientY:417.5*(1-pos.y),button:0}
        handlers.pointerdown(event);handlers.pointerup({...event,clientX:event.clientX+12})
        assert.equal(picked,null,'camera drag does not select '+mode)
        handlers.pointerdown(event);handlers.pointerup(event)
        assert.equal(picked,id,mode+' direct selection on model '+m)
      }
      if(mode==='route'){
        const work=inputs.current.workspace
        const bay=workspace.getObjectByName('Weld positioner')
        const centre=bay.getWorldPosition(new T.Vector3())
        const distance=cam.position.distanceTo(centre)
        assert.ok(bay.getObjectByName('Traveler '+r.part.id))
        assert.ok(bay.getObjectByName('Weld joint'))
        assert.equal(bay.getObjectByName('Opposed welding arm').visible,false)
        work.station=2
        work.r={...r,p:{...r.p,paired:true}}
        frame(time+=40)
        assert.ok(cam.position.distanceTo(centre)<distance*.55)
        assert.equal(bay.getObjectByName('Opposed welding arm').visible,true)
        const tip=bay.getObjectByName('Contact wire').getWorldPosition(new T.Vector3())
        const contact=bay.getObjectByName('Torch contact').getWorldPosition(new T.Vector3())
        assert.ok(tip.distanceTo(contact)<.002,'weld tool should reach its joint')
        work.station=null;frame(time+=40)
        assert.ok(Math.abs(cam.position.distanceTo(centre)-distance)<.001)
      }
      if(mode==='fixture'){
        const work=inputs.current.workspace
        const arm=workspace.getObjectByName('Swing arm 0')
        const fixed=arm.position.y
        assert.ok(workspace.getObjectByName('Slotted tooling table'))
        work.r={...r,p:{...r.p,clamped:false}}
        frame(time+=40)
        assert.ok(arm.position.y>fixed&&Math.abs(arm.rotation.y)>1.5)
        assert.equal(workspace.getObjectByName('Datum pin 1').visible,true)
        assert.equal(workspace.getObjectByName('Datum pin 2').visible,r.row.holes.length>=2)
      }
      if(mode==='review'){
        const item=workspace.getObjectByName('Review drawing '+r.part.id)
        assert.ok(item?.parent.visible)
        assert.ok(workspace.getObjectByName('Drawing review table').visible)
        const limits=new T.Box3().setFromObject(item,true)
        assert.ok(Math.abs(limits.min.y-workspace.position.y-.17)<.002)
      }
      if(mode==='program'){
        const plate=workspace.getObjectByName('Selected drawing')
        assert.ok(dimensions(plate).x>1.5)
        const c=plate.getWorldPosition(new T.Vector3()).project(cam)
        assert.ok(Math.abs(c.x)<1&&Math.abs(c.y)<1)
      }
      if(mode==='design'||mode==='portfolio'){
        const name=['Design rig','Compact excavator','Medium excavator'][m]
        const rig=workspace.getObjectByName(name)
        assert.ok(rig.visible)
        const box=new T.Box3().setFromObject(rig,true)
        const size=box.getSize(new T.Vector3())
        assert.ok(Math.max(...size.toArray())>(mode==='design'?2:1),mode+': '+size.toArray())
        const projected=box.getCenter(new T.Vector3()).project(cam)
        assert.ok(Math.abs(projected.y)<.8&&Math.abs(projected.x)<1,mode+': '+projected.toArray())
      }
    }
  }
  inputs.current.workspace=null
  inputs.current.section=-1
  frame(time+=40)
  assert.equal(workspace.visible,false)
  assert.equal(world.getObjectByName('Office equipment').visible,true)
  assert.ok(scheduleVisible(),'returning to the floor restores the project display')
  for(const rig of world.getObjectsByProperty('name','Design rig')){
    assert.equal(rig.getObjectByName(ids[4]).scale.y,1)
    assert.equal(rig.getObjectByName('SP').geometry,model.sideplate.geometry)
  }
  view.suspend()
  const allocated=allocations
  cache.attach(host,inputs,[],()=>{},()=>{},params,next).suspend()
  assert.equal(allocations,allocated)
  let freed=0
  snapshot.borrowed.forEach(x=>x.addEventListener('dispose',()=>freed++))
  cache.dispose();cache.dispose()
  assert.equal(lightReleases,1)
  assert.equal(freed,0)
  assert.equal(released,1)
  const instant=make()
  tick()
  instant.attach(host,inputs,[],()=>{},()=>{},p,plan)
  assert.equal(queued,null)
  frame(4100)
  instant.dispose()
  assert.equal(released,2)
  // A late compile must never resize a visible canvas back to 64 x 36.
  const early=make()
  while(queued)tick()
  assert.equal(compiled,2)
  early.attach(host,inputs,[],()=>{},()=>{},p,plan)
  finishCompile();await Promise.resolve()
  assert.equal(queued,null)
  frame(4300)
  early.dispose()
  assert.equal(released,3)
})

import {flightPose,atSite,duration} from '../src/rig/cloudFlight.js'
test('Factory and tower follow the same reversible path with a single fully opaque changeover',()=>{
  assert.ok(duration<5)
  for(const from of [0,1]){
    let prev=flightPose(from,0),changes=0
    assert.equal(prev.lift+prev.veil,0)
    for(let i=1;i<=500;i++){
      const t=i*duration/500,v=flightPose(from,t),reverse=flightPose(1-from,duration-t)
      assert.ok(Math.abs(v.lift-prev.lift)<.01)
      assert.ok(Math.abs(v.lift-reverse.lift)<1e-7)
      if(v.swap!==prev.swap){
        assert.equal(v.veil,1)
        assert.ok(v.lift>.99)
        changes++
      }
      prev=v
    }
    assert.equal(changes,1)
    assert.equal(prev.lift+prev.veil,0)
  }
})
test('Cloud transit completes hands-free, conserves resources, pauses in the background and disposes on skip',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true},plugins:[{
    name:'probe-clouds',enforce:'pre',transform(src,id){
      if(id.endsWith('/rig/cloudFlight.js'))return src.replace('new T.WebGLRenderer(', 'new globalThis.RecordCloud(')
    }
  }]})
  t.after(()=>server.close())
  const {runFlight}=await server.ssrLoadModule('/src/rig/cloudFlight.js')
  let frame,batches=0,released=0,disposed=0
  const states={
    RecordCloud:class{
      domElement={remove(){}}
      setClearColor(){} setSize(w,h){assert.ok(w*h<=478000)} dispose(){disposed++}
      render(scene){
        const mat=scene.children[0].material
        assert.ok(Number.isFinite(mat.uniforms.phase.value))
        const texture=mat.uniforms.weather.value
        assert.equal(texture.image.data.length,64**3)
        if(!texture.onUpdate){texture.onUpdate=()=>{};texture.addEventListener('dispose',()=>released++)}
        batches++
      }
    },
    document:{hidden:false},requestAnimationFrame:f=>{frame=f},cancelAnimationFrame(){},
    ResizeObserver:class{observe(){} disconnect(){}}
  }
  for(const [k,v] of Object.entries(states)){globalThis[k]=v;t.after(()=>delete globalThis[k])}
  for(const from of [0,1,0]){
    let arrived=0,done=0,clock=performance.now()
    const volume={clientWidth:1920,clientHeight:1080,style:{},appendChild(){}}
    const host={querySelector:k=>k==='.cloudVolume'?volume:{style:{}},focus(){}}
    const route=atSite(from)
    const stop=runFlight(host,route,()=>{
      assert.equal(volume.style.opacity,1);assert.ok(route.covered);assert.ok(route.switched);arrived++
    },()=>done++)
    const pass=n=>{for(let i=0;i<n;i++)frame(clock+=40)}
    document.hidden=true;pass(160)
    assert.ok(!arrived&&!done&&!route.lift)
    document.hidden=false;pass(25)
    if(disposed===2){
      stop();pass(180)
      assert.ok(!arrived&&!done)
      continue
    }
    pass(120)
    assert.equal(arrived,1);assert.equal(done,1)
    assert.ok(route.lift===0&&volume.style.opacity===0)
    stop()
  }
  assert.ok(batches>90);assert.equal(released,3);assert.equal(disposed,3)
})
test('Narrow stock feedback can be resolved by trading one more sheet for an earlier delivery',()=>{
  const standard={width:600,approved:4}
  const sent=publishPlan(standard)
  let revision=changePlan(sent,{width:560},'stock')
  assert.equal(revision.feedback,'stock')
  revision=handoff(handoff(revision,2),3)
  revision=changePlan(revision,{priority:true})
  assert.equal(rowsFor(revision).length,4)
  assert.deepEqual(trial(rowsFor(revision),true).delay,[0,0,6])
  const recalled=requestRevision(revision,2)
  assert.equal(approved(recalled),2)
  const alternative=changePlan(recalled,{separate:true})
  assert.equal(publishPlan(alternative).release.number,1)
  const resolved=publishPlan(handoff(handoff(alternative,2),3))
  assert.equal(resolved.release.number,2)
  assert.equal(resolved.release.rows.length,5)
  assert.deepEqual(trial(resolved.release.rows,resolved.release.priority).delay,[0,0,0])
  assert.equal(sent.release.rows.length,3)
  assert.equal(resolved.feedback,null)
})
