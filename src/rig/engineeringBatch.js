// Mixed-order demonstration. Coordinates are illustrative layout units, never machine data.
export const projectCodes=['RD','EX-S','EX-M']
export const models=['旋挖钻机|Rotary rig','小型挖掘机|Mini excavator','中型挖掘机|Medium excavator']
export const codes=['A','B','C'], colours=['#ffb73e','#58d7c4','#79acff','#dd9dff','#ff937d','#afda76','#ffdc72']
export const batchCodes=[...codes,'D','E','F','G']
export {widths,profiles,solve} from './plateNesting.js'
export const labelFor=row=>[...new Set(row.map(a=>batchCodes[a.i]))].sort().join(' + ')
export const boardNo=k=>String(k+1).padStart(2,'0')
// One cutter, a shared shuttle and a single welding fixture. Each order needs
// both frames. Fixture slots are targets for arrival at the welding bay.
export const slots=[40,46,20]
export const stamp=t=>String(8+Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
export function trial(rows,urgent=false,firstCheck=false){
  const queue=rows.map((row,id)=>({row,id}))
  if(urgent)queue.sort((a,b)=>Number(b.row.some(p=>p.i===2))-Number(a.row.some(p=>p.i===2)))
  const ready=[0,0,0],restocked={}
  let time=0,vehicle=0
  for(const step of queue){
    step.start=time
    time+=3+step.row.length
    step.cutEnd=time
    // A single first-piece hold is charged to the first sheet in the queue.
    step.check=firstCheck&&step===queue[0]?4:0
    time+=step.check
    step.end=time
    step.depart=Math.max(time,vehicle)
    step.arrival=step.depart+4
    vehicle=step.arrival+3
    for(const {i} of step.row){
      if(i<3)ready[i]=step.arrival
      else restocked[i]=step.arrival
    }
  }
  const delay=ready.map((v,i)=>Math.max(v-slots[i],0))
  let bay=0
  const weld=[]
  for(const i of [2,0,1]){
    const start=Math.max(slots[i],ready[i],bay)
    bay=start+6
    weld[i]={start,end:bay}
  }
  return {queue,ready,restocked,delay,weld,end:Math.max(bay,vehicle-3),late:delay.filter(d=>d>0).length}
}
