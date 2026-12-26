import {family,layoutBatch} from './blankPlan.js'
import {assemblyBook} from './partBook.js'
// Each family has one repeating pattern on the shared cutting bed.
// A solo pattern supersedes the mix of the same gauge; other blanks are pre-kitted.
export function linkPattern(p,row,cfg){
  const key=family(row)
  return {...p,programs:{...p.programs,[key]:{index:row.index,id:row.id,cfg}}}
}
export function removePattern(p,key){
  const programs={...p.programs}
  delete programs[key]
  return {...p,programs:Object.keys(programs).length?programs:null}
}
export function cutPattern(batch){
  const totals={},completed={}
  let seconds=0
  // A set becomes available only once every required last perimeter has closed.
  for(const board of batch.boards){
    const rows=new Map(board.items.map(a=>[a.id,a.row]))
    for(const step of board.path.steps)if(step.idx===2){
      const r=rows.get(step.id)
      totals[r.id]=(totals[r.id]||0)+1
      if(totals[r.id]%r.qty===0)(completed[r.id]??=[]).push(seconds+step.end)
    }
    seconds+=board.path.seconds
  }
  const sets=Math.min(...batch.rows.map(r=>completed[r.id]?.length||0))
  const release=Array.from({length:sets},(_,k)=>Math.max(...batch.rows.map(r=>completed[r.id][k])))
  // All excess blanks and scrap time remain charged to this cycle.
  if(sets)release[sets-1]=seconds
  const valid=batch.valid&&sets>0
  return {valid,qty:batch.qty,sheets:batch.boards.length,seconds,sets,release,average:valid?seconds/sets:0,
    excess:batch.qty-sets*batch.rows.reduce((n,r)=>n+r.qty,0)}
}
const memory=new WeakMap()
export function cuttingLoad(p){
  if(!p.programs)return null
  const key=[p.length,p.hole,p.edge,p.gap,p.feed].join('/')
  const old=memory.get(p.programs)
  if(old?.key===key)return old.value
  const entries=Object.entries(p.programs).map(([key,{index,id,cfg}])=>{
    const row=assemblyBook(index,p).find(a=>a.id===id)
    return {key,id,index,gauge:row.dims[2],solo:cfg.solo,...cutPattern(layoutBatch(p,row,cfg))}
  })
  const valid=entries.every(a=>a.valid)
  const average=entries.reduce((sum,a)=>sum+a.average,0)
  // One shared machine, interleave jobs at each kit boundary.
  function elapsed(n){
    if(!n)return 0
    if(!valid)return 28801*n
    return entries.reduce((sum,a)=>sum+Math.floor(n/a.sets)*a.seconds+(a.release[n%a.sets-1]||0),0)
  }
  const value={entries,valid,average,elapsed}
  memory.set(p.programs,{key,value})
  return value
}
