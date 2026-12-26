import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'
import {assemblyBook,assemblies,instanceId,plateBook} from '../src/rig/partBook.js'
import {layoutBatch,place,problem,toMachine,nestDefaults,clash,profileStats,family} from '../src/rig/blankPlan.js'
import {defaults,parts} from '../src/rig/simulation.js'
const server=await createServer({configFile:false,server:{middlewareMode:true,ws:false,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
after(()=>server.close())
const {partView}=await server.ssrLoadModule('/src/rig/partView.js')
const book=assemblies(defaults),catalog=plateBook(defaults)
test('Ten engineering assemblies have unique occurrence IDs and distinct fabrication routes',()=>{
  const items=book.flat(),ids=items.flatMap(row=>row.positions.map((_,i)=>instanceId(row,i)))
  assert.equal(book.length,parts.length)
  assert.ok(book.every(a=>a.length>6&&new Set(a.map(v=>v.section)).size>=2))
  assert.equal(items.length,122)
  assert.equal(ids.length,754)
  assert.equal(new Set(ids).size,ids.length)
  assert.equal(catalog.length,22)
  for(const r of catalog){
    assert.ok([3,4,5,6].includes(r.index))
    assert.ok(profileStats(r).kg>0)
    for(const [x,y,d] of r.holes){
      assert.ok(x>d&&y>d&&x+d<r.dims[0]&&y+d<r.dims[1])
      for(let i=0;i<r.outline.length;i++){
        const [u,v]=r.outline[i],[a,b]=r.outline[(i+1)%r.outline.length]
        assert.ok(((a-u)*(y-v)-(b-v)*(x-u))/Math.hypot(a-u,b-v)>d)
      }
    }
  }
})
test('All 754 placements have a 3D mesh. Isolation and group selection preserve occurrence IDs',()=>{
  const scene=new T.Scene(),view=partView(scene)
  for(const [selected,rows] of book.entries()){
    const s={selected,p:defaults,spread:.72,scope:0,drawing:rows[0].id,occurrence:0}
    view.sync(s,true)
    assert.equal(view.root.children.length,rows.length)
    for(const [i,obj] of view.root.children.entries()){
      const r=rows[i]
      assert.equal(obj.count,r.qty)
      assert.ok(obj.boundingBox.min.toArray().every(Number.isFinite))
      assert.ok(obj.geometry.attributes.position.array.every(Number.isFinite))
    }
    for(const row of rows){
      const i=row.qty-1
      view.sync({...s,scope:1,drawing:row.id,occurrence:i},true)
      assert.ok(view.root.children.every(o=>o.visible===(o.userData.row.section===row.section)))
      view.sync({...s,scope:2,drawing:row.id,occurrence:i},true)
      const visible=view.root.children.filter(o=>o.visible)
      assert.equal(visible.length,1)
      assert.equal(visible[0].count,1)
      assert.equal(visible[0].userData.ids[0],i)
      assert.ok(view.root.scale.x>0&&Number.isFinite(view.root.scale.x))
    }
  }
  view.sync({p:defaults,selected:4,drawing:'MM-SP',scope:2,occurrence:1},true)
  const ray=new T.Raycaster(new T.Vector3(0,0,16),new T.Vector3(0,0,-1))
  assert.equal(view.pick(ray).id,'MM-SP-02')
})
test('Exploded part guides start and end at the matching instance for all 754 placements',()=>{
  const scene=new T.Scene(),view=partView(scene)
  let count=0
  for(const [selected,rows] of book.entries()){
    const s={selected,p:defaults,drill:true,scope:0,spread:0,occurrence:0,drawing:rows[0].id}
    view.sync(s,true)
    const center=(row,i)=>{
      const obj=view.root.getObjectByName(row.id),m=new T.Matrix4()
      obj.getMatrixAt(i,m)
      return obj.geometry.boundingBox.getCenter(new T.Vector3()).applyMatrix4(m)
    }
    const original=rows.map(row=>row.positions.map((_,i)=>center(row,i)))
    for(const [j,row] of rows.entries())for(let i=0;i<row.qty;i++){
      view.sync({...s,spread:.82,drawing:row.id,occurrence:i},true)
      assert.ok(view.seat.distanceTo(original[j][i])<.01,instanceId(row,i))
      assert.ok(view.endpoint.distanceTo(center(row,i))<.01,instanceId(row,i))
      assert.ok(view.endpoint.distanceTo(view.seat)>1,instanceId(row,i))
      count++
    }
  }
  assert.equal(count,754)
})
test('Nesting segregates gauges and grades, honours margin, kerf, clearance and grain, and accounts for missing profiles',()=>{
  for(const row of catalog)for(const stock of [0,1,2,3])for(const compact of [true,false]){
    const cfg={...nestDefaults,stock,compact,sets:2,lock:!compact}
    const b=layoutBatch(defaults,row,cfg)
    assert.equal(b.rows.reduce((n,v)=>n+v.qty,0)*2,b.qty+b.missing.length)
    assert.equal(b.valid,b.missing.length===0)
    assert.equal(b.issues.length,0)
    if(stock===0)assert.ok(b.valid)
    for(const page of b.boards){
      assert.ok(page.yield>0&&page.yield<100)
      for(const a of page.items){
        assert.equal(family(a.row),family(row))
        if(cfg.lock)assert.equal(a.angle%180,0)
        assert.equal(problem(a,page.items,b.w,b.h,b.edge,b.gap),'')
        assert.ok(a.poly.every(([x,y])=>x>=b.edge&&y>=b.edge&&x<=b.w-b.edge&&y<=b.h-b.edge))
      }
      assert.equal(page.path.steps.length,page.items.length*3)
    }
  }
})
test('Interlocking contours, manual moves, angle and simulated NC share the same coordinate system',()=>{
  const r=catalog.find(r=>r.id==='MM-GP')
  const u=place(r,0,50,50),v=place(r,1,382,50,180)
  assert.ok(u.x+u.w>v.x)
  assert.equal(clash(u,v,28),false)
  assert.equal(clash(u,v,37),true)
  const cfg={...nestDefaults,lock:false,moves:{'MM-GP-01':{x:5900,y:2200,angle:90}},nearest:true}
  const b=layoutBatch(defaults,r,cfg)
  assert.ok(b.valid)
  const page=b.boards[0],a=page.items.find(x=>x.id==='MM-GP-01')
  const m=toMachine(b,page,a.id),q=m.parts[m.slot]
  assert.equal(a.angle,90)
  for(const [i,[x,y,d]] of m.bores[m.slot].entries()){
    assert.ok(Math.abs((q.x+x)*1000+b.w/2-a.holes[i][0])<1e-6)
    assert.ok(Math.abs((q.z+y)*1000+b.h/2-a.holes[i][1])<1e-6)
    assert.ok(Math.abs(d*1000-a.holes[i][2])<1e-6)
  }
  const conflict=layoutBatch(defaults,r,{...cfg,moves:{'MM-GP-01':{x:b.edge,y:b.edge,angle:0}}})
  assert.ok(!conflict.valid&&conflict.issues.length>=2)
  assert.ok(!layoutBatch(defaults,r,{...cfg,lock:true}).valid)
})
test('Profiles, remnant, time and cut order respond to the trial without inventing area gains',()=>{
  const a=assemblyBook(4,defaults)[0]
  const straight=layoutBatch(defaults,a,{...nestDefaults,compact:false}),compact=layoutBatch(defaults,a)
  assert.equal(straight.qty,12)
  assert.ok(Math.abs(straight.yield-compact.yield)<1e-8)
  assert.ok(straight.boards[0].strip<compact.boards[0].strip)
  const p={...defaults,length:5230,hole:166,feed:1.8}
  const design=layoutBatch(p,a)
  const board=design.boards[0]
  assert.ok(design.kg>compact.kg)
  assert.ok(board.path.seconds>compact.boards[0].path.seconds)
  assert.equal(board.items[0].holes[0][0]-board.items[0].x,166)
  for(const [i,k] of board.path.steps.entries()){
    assert.equal(k.idx,i%3)
    assert.ok(k.end>k.begin&&k.begin===(board.path.steps[i-1]?.end||0))
  }
})
test('The physical cutting head follows the selected blank even on rotated stock or a single-part sheet',async ctx=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  globalThis.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})}
  ctx.after(()=>previous?Object.defineProperty(globalThis,'document',previous):delete globalThis.document)
  const {palette}=await server.ssrLoadModule('/src/workshop.js')
  const {cell}=await server.ssrLoadModule('/src/rig/cells.js')
  ctx.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const m=palette(()=>{})
  for(const [id,stock,angle] of [['MM-SP-02',0,0],['SF-SB-01',2,180],['SF-SG-02',0,90],['UM-LP-01',0,180]]){
    const row=catalog.find(v=>id.startsWith(v.id))
    const b=layoutBatch(defaults,row,{...nestDefaults,stock,lock:false,moves:angle?{[id]:{x:stock?100:5750,y:100,angle}}:{}})
    assert.ok(b.valid,id)
    const board=b.boards[0],plan=toMachine(b,board,id)
    const root=new T.Group(),job=cell(0,root,m,null,defaults,plan,row.index)
    for(const [i,t] of [.126,.308,.463].entries()){
      job.update(t,0)
      const [x,y]=board.path.steps.find(step=>step.id===id&&step.idx===i).start
      assert.ok(Math.abs(job.tool.x-(x-b.w/2)/1000)<1e-5,id)
      assert.ok(Math.abs(job.tool.z-(y-b.h/2)/1000)<1e-5,id)
    }
    for(const t of [1,.5,.2,.92,0])job.update(t,0)
  }
})


test('Single drawing mode supports repeat batches and reports oversized parts separately',()=>{
  const a=assemblyBook(4,defaults)[0],cfg={...nestDefaults,solo:true,sets:3}
  const six=layoutBatch(defaults,a,cfg)
  assert.equal(six.qty,6)
  assert.equal(six.rows.length,1)
  assert.equal(six.boards.length,1)
  const small=layoutBatch(defaults,a,{...cfg,stock:3})
  assert.equal(small.boards.length,0)
  assert.equal(small.valid,false)
  assert.equal(small.missing.length,6)
  const sheets=layoutBatch(defaults,a,{...cfg,counts:{[a.id]:15}})
  assert.ok(sheets.valid&&sheets.boards.length>1)
  assert.equal(sheets.boards.at(-1).items.at(-1).id,'MM-SP-15')
})

test('NC department preview keeps the order, revision, selected occurrence and nested bore positions',async()=>{
  const {default:React}=await import('react')
  const {renderToStaticMarkup}=await import('react-dom/server')
  const {BusinessDesk}=await server.ssrLoadModule('/src/rig/Control.jsx')
  const {ProgramPreview}=await server.ssrLoadModule('/src/rig/EngineeringExchange.jsx')
  const {options,evaluateWeek}=await import('../src/rig/horizon.js')
  for(const [selected,id] of [[4,'MM-SP-02'],[6,'SF-SG-02']]){
    const row=catalog.find(r=>id.startsWith(r.id))
    const batch=layoutBatch(defaults,row)
    const active=batch.boards.flatMap(b=>b.items).find(a=>a.id===id)
    const s={p:defaults,tab:2,unit:23,revision:'R02',selected,option:options,week:evaluateWeek(defaults,options),batch,active}
    for(const en of [false,true]){
      const tr=label=>label.split('|')[+en]||label.split('|')[0]
      const office=renderToStaticMarkup(React.createElement(BusinessDesk,{s,tr}))
      assert.doesNotMatch(office,/NC-23-R02|数控程序预览|NC preview/)
      const preview=renderToStaticMarkup(React.createElement(ProgramPreview,{s:{...s,lab:{section:2}},tr}))
      assert.ok(preview.includes('NC-23-R02-'+id))
      for(const [x,y] of active.holes)assert.ok(preview.includes('X '+x+'　Y '+y))
      if(en)assert.doesNotMatch(office+preview,/[一-鿿]/)
    }
  }
})

test('Plant CT-01 follows all mixed program coordinates and removes the correct slugs on both sheets',async ctx=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  globalThis.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){}})})}
  ctx.after(()=>previous?Object.defineProperty(globalThis,'document',previous):delete globalThis.document)
  const {palette}=await server.ssrLoadModule('/src/workshop.js')
  const {cell}=await server.ssrLoadModule('/src/rig/cells.js')
  const {plantRequest,mixedLayout}=await import('../src/rig/mixedCut.js')
  const {ncAt,blockTime}=await import('../src/rig/ncPlan.js')
  ctx.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const m=palette(()=>{})
  const layout=mixedLayout(plantRequest({},defaults,null,[1,2,3,4]),{first:6,edges:{6:1}})
  assert.equal(layout.boards.length,2)
  assert.equal(layout.boards[0].blocks[0].item.line.unit,4)
  for(const board of layout.boards){
    const root=new T.Group(),job=cell(0,root,m,null,defaults,{layout,board,batchRun:true},4)
    for(const block of board.blocks){
      const t=blockTime(board,block)
      job.update(t,t)
      const {x,y}=ncAt(board,t)
      assert.ok(Math.abs(job.tool.x-(x-layout.w/2)/1000)<1e-6)
      assert.ok(Math.abs(job.tool.z-(layout.h/2-y)/1000)<1e-6)
      assert.ok(root.getObjectByName(block.item.line.order+' / '+block.item.id))
    }
    for(const u of [1,0]){
      job.update(u,u)
      for(const a of board.items)assert.equal(root.getObjectByName('Workpiece disc '+a.i).visible,!u)
    }
  }
})
