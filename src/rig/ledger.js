// Rebuild balances from the current revision's acknowledgements. No mutation of
// projected orders, no inventory invented for work that has not been reported.
export function allocateTrips(events,fleet,travel=1){
  const free=Array.from({length:Math.max(1,fleet)},()=>0)
  return events.map(e=>{
    const start=Math.min(...free),v=free.indexOf(start)
    const end=start+Math.ceil((e.step==='PREP'?260:410)*travel)
    free[v]=end+160
    return {...e,vehicle:v+1,start,end}
  })
}
export function ledger(journal={},version=1,fleet=2,travel=1){
  const prefix='R'+String(version).padStart(2,'0')+':'
  const events=Object.entries(journal).filter(([key])=>key.startsWith(prefix)).map(([,e])=>e).sort((a,b)=>a.seq-b.seq)
  const latest=new Map(),strips=new Map(),jobs=new Map()
  const trips=allocateTrips(events.filter(e=>(!e.linked||e.unit)&&(e.step==='PREP'||e.step==='PICK')),fleet,travel)
  let tripIndex=0
  let sheets=0,cut=0,net=0,waste=0,issued=0,raw=0
  for(const e of events){
    if(e.id==='*'){
      if(e.step==='STOCK'){sheets++;raw+=e.gross}
      if(e.step==='CUT'){cut++;net+=e.net;waste+=e.loss;strips.set(e.sheet,e.strip)}
      if(e.step==='REUSE'){issued+=strips.get(e.sheet)||0;strips.delete(e.sheet)}
      continue
    }
    latest.set(e.piece,e)
    if((!e.linked||e.unit)&&(e.step==='PREP'||e.step==='PICK')){
      jobs.set(e.piece,trips[tripIndex++])
    }
    if(e.step==='BUF')jobs.delete(e.piece)
  }
  const pending=[...jobs.values()].map((j,k,all)=>({...j,queued:all.slice(0,k).some(x=>x.vehicle===j.vehicle)}))
  const pieces=[...latest.values()]
  const count=(...steps)=>pieces.filter(e=>steps.includes(e.step)).length
  const strip=[...strips.values()].reduce((n,x)=>n+x,0)
  return {trips,sheets,cut,strip,issued,raw,net,waste,pending,events:events.length,
    line:count('BUF'),kit:count('KIT'),fitted:count('FIT'),received:count('GATE'),sorted:count('SORT'),
    inProcess:pieces.length-count('BUF','KIT','FIT','GATE','SORT','PREP','PICK'),
    uncut:sheets-cut,unpicked:events.reduce((n,e)=>n+(e.step==='CUT'?e.count:e.step==='SORT'?-1:0),0)}
}
export function useStrip(journal,b){
  if(!b.board||!b.remnant||b.done<2)return journal
  const result={...journal}
  if(result[b.reuseKey])delete result[b.reuseKey]
  else result[b.reuseKey]={id:'*',step:'REUSE',sheet:b.keys[0],seq:1+Math.max(0,...Object.values(journal).map(e=>e.seq))}
  return result
}

// Dispatch and the 3D vehicle use the same ticket and elapsed time. The
// assembly run starts at the north store and joins the east transfer aisle.
export function ticketPoint(ticket,seconds){
  const path=ticket.step==='PREP'?[[-5,6],[-39,6],[-39,-13],[13,-13]]:[[-66,-76],[-66,-69],[-42,-69],[-42,6],[51,6],[51,19]]
  const lengths=path.slice(1).map(([x,z],i)=>Math.hypot(x-path[i][0],z-path[i][1]))
  const ratio=Math.min(1,Math.max(0,(seconds-ticket.start)/(ticket.end-ticket.start)))
  let distance=lengths.reduce((a,b)=>a+b,0)*ratio
  for(let i=0;i<lengths.length;i++){
    const [x,z]=path[i],dx=path[i+1][0]-x,dz=path[i+1][1]-z
    if(distance<=lengths[i]||i===lengths.length-1){
      return {x:x+dx*distance/lengths[i],z:z+dz*distance/lengths[i],heading:Math.atan2(-dz,dx),loaded:true,id:ticket.unit,ticket}
    }
    distance-=lengths[i]
  }
}
