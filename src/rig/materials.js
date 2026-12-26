import {assemblyBook,instanceId,machined} from './partBook.js'
import {layoutBatch,nestDefaults,family} from './blankPlan.js'
import {codeOf,idsShort,paths} from './horizon.js'
import {deliveries} from './simulation.js'
const pad=n=>String(n).padStart(2,'0')
export const event=(where,label,owner,step)=>({where,label,owner,step})
const action=event
export function itinerary(row){
  const plate=!!row.outline
  const events=plate?[
    action('STOCK','钢材库领料|Issue stock','WMS','sheet'),
    action('CUT','套料切割 · 余料入库|Cut & book remnant','CNC',0),
    action('SORT','分拣与组盘|Sort & palletise','WMS',1),
    action('PREP','下料件加工|Prepare blank','MES',1),
    action('BUF','送达焊接线边库|Deliver to weld buffer','RCS',2),
    action('WELD','结构件组焊|Structural weld','MES + IoT',2),
    ...(row.index===6?[]:[action('MILL','机械加工|Machining','MES',3)]),
    action('PAINT','涂装完成|Coating','MES',4)
  ]:row.process===machined?[
    action('STOCK','毛坯领用|Issue blank','WMS','pick'),
    action('MILL','机械加工|Machining','MES',3),
    action('QC','尺寸复核|Gauge check','QC','test')
  ]:[
    action('SUP','供方备货|Supplier allocation','EDI','supply'),
    action('SHIP','发货在途|Dispatch','EDI','road'),
    action('GATE','到货检验|Receive & check','WMS','receive'),
    action('PICK','拣选组盘|Pick & palletise','WMS','pick'),
    action('BUF','配送至线边库|Deliver to line','RCS','store')
  ]
  return [...events,action('KIT','交接至总成|Issue to assembly','MES','ready'),action('FIT','装机绑定|Fit to rig','MES',5)]
}
// A plan revision and the actual sheet coordinates identify a trial. An
// uncommitted re-layout must never inherit acknowledgements of the old cut.
export function passport(s){
  // A trip released before a draft layout edit must return to its original plate.
  const frozen=s.material?.snapshot
  if(frozen)s={...s,p:{...s.p,...frozen.settings},layouts:{...s.layouts,...frozen.layouts}}
  const rows=assemblyBook(s.selected,s.p)
  const row=rows.find(r=>r.id===s.drawing)||rows[0]
  const i=Math.max(0,s.occurrence||0),id=instanceId(row,i)
  const cfg=row.outline?(s.layouts?.[family(row)]||nestDefaults):null
  const batch=cfg&&layoutBatch(s.p,row,cfg)
  const board=batch?.boards.find(b=>b.items.some(a=>a.id===id))
  const part=board?.items.find(a=>a.id===id)
  const first=s.material?.first||s.unit,unit=first+Math.floor(i/row.qty)
  const order=codeOf(unit),lot=idsShort[row.index]+'-'+order.slice(3)
  const version='R'+pad(s.stockRev||s.version||1)
  const group=idsShort[row.index]+'-'+(cfg?.solo?row.code:row.material)+'-'+row.dims[2]
  const plateId=board?'PL-'+pad(first)+'-'+group+'-'+pad(board.n+1):null
  const serial=order+'/'+instanceId(row,i%row.qty)
  const linked=Object.values(s.engineering?.factory?.orders||{}).reverse().find(o=>
    o.origin==='sheet'&&o.unit===unit&&o.doc===row.id&&!o.cancelled)
  if(linked){
    const a=linked.pieces[i%linked.qty],piece=version+':'+linked.id+'/'+a.serial
    const events=linked.route.map(v=>event(v.code,v.label,v.owner===4?'WMS':'MES',v.stage))
    const source=linked.packet+'/'+(a.sheet+1)
    const keys=events.map((v,k)=>(k<2?version+':'+source:piece)+'/'+v.where)
    return {linked:linked.id,slot:a.n,blocked:!!linked.hold||a.cursor<2||a.cursor!==linked.cursor,
      piece,occurrence:i,rows,row:linked.part,id,serial:a.serial,first,unit,lot,order,source,program:linked.packet,
      events,keys,done:a.cursor,current:events[Math.min(events.length-1,a.cursor)],valid:true,
      board:null,batch:null,part:null,undoable:false,indexFor:step=>Math.max(0,paths[row.index].indexOf(step))}
  }
  const source=plateId||((row.outline?'—':row.process===machined?'BL-':'IN-')+(row.outline?'':id+'-'+pad(unit)))
  const program=plateId?'NC-'+pad(first)+'-'+s.revision+'-'+id:null
  const gross=board?batch.w*batch.h*row.dims[2]*.00000785:0
  const remnant=board?board.strip*batch.h*row.dims[2]*.00000785:0
  const signature=board?JSON.stringify([batch.w,batch.h,s.p.length,s.p.hole,board.items.map(a=>[a.id,a.x,a.y,a.angle])]):''
  const shared=version+':'+source+':'+signature
  const key=shared+'/'+serial
  const events=itinerary(row)
  const valid=(!row.outline||!!part&&batch.valid)&&unit<=s.option.order
  const keys=events.map((v,n)=>(board&&n<2?shared:key)+'/'+v.where)
  let done=0
  while(valid&&done<keys.length&&s.journal?.[keys[done]])done++
  const current=events[Math.min(events.length-1,done)]
  const progress=a=>{
    const u=first+Math.floor(a.i/a.row.qty)
    const prefix=shared+'/'+codeOf(u)+'/'+instanceId(a.row,a.i%a.row.qty)
    return {u,issued:!!s.journal?.[prefix+'/SORT'],fit:!!s.journal?.[prefix+'/FIT']}
  }
  const unpicked=board&&done>=2?board.items.filter(a=>!progress(a).issued).length:0
  const reuseKey=shared+'/REUSE',reused=!!s.journal?.[reuseKey]
  const undoable=done>0&&!(board&&done===2&&(reused||board.items.some(a=>progress(a).issued)))
  const indexFor=step=>Math.max(0,paths[row.index].indexOf(step))
  const {length,hole,edge,gap}=s.p
  const snapshot=board?{settings:{length,hole,edge,gap},layouts:{[family(row)]:cfg}}:null
  return {snapshot,reuseKey,reused,piece:key,occurrence:i,rows,row,part,board,batch,id,serial,first,unit,lot,order,source,program,events,keys,done,current,
    valid,progress,unpicked,undoable,indexFor,gross,remnant,loss:Math.max(0,gross-remnant-(board?.kg||0))}
}
export function acknowledge(journal,b,undo=false){
  if(b.linked)return journal
  if(!b.valid||(!undo&&b.done>=b.events.length)||(undo&&!b.undoable))return journal
  const next={...journal},i=b.done-(undo?1:0)
  if(undo)delete next[b.keys[i]]
  else next[b.keys[i]]={snapshot:['PREP','PICK'].includes(b.events[i].where)?b.snapshot:null,source:b.source,sheet:b.keys[0],piece:b.piece,serial:b.serial,unit:b.unit,
    drawing:b.row.id,index:b.row.index,first:b.first,i:b.occurrence,count:b.board?.items.length,
    net:b.board?.kg,gross:b.gross,loss:b.loss,strip:b.remnant,id:b.board&&i<2?'*':b.serial,step:b.events[i].where,seq:Math.max(0,...Object.values(journal).map(v=>v.seq))+1}
  return next
}
export function activeLoad(sim,hours){
  return deliveries(sim,hours*3600).map((v,i)=>({...v,vehicle:i+1})).find(v=>v.loaded)
}
export function shipment(sim,hours,advance=false){
  const t=hours*3600,events=sim.lines[6].filter(e=>e.start<28800)
  const active=!advance&&events.find(e=>e.start<=t&&t<e.end)
  return active||events.find(e=>e.start>t)||events[0]
}
