import {ticketPoint} from './ledger.js'
import {cuttingLoad} from './loadPlan.js'
import {pathsOnSite} from './sitePlan.js'
// Metres in scene space. All of the business inputs here are illustrative.
export const defaults={priority:null,lossModel:false,dispatch:1,transit:2,skip:false,repairs:0,rework:0,hold:null,beds:1,travel:1,programs:null,frameStop:0,length:4800,hole:120,gap:25,edge:40,need:1200,compact:false,slot:0,feed:2.4,
  bevel:1.25,weld:6,mill:480,passes:1,check:75,fleet:2,target:12,teams:2}
export const ids=['Tracks','House','Linkage','Lower','Middle','Upper','Crown','Drive','Kelly','Ropes']
export const parts=['履带底盘|Crawler base','上车平台|Upper carriage','变幅机构|Linkage','下桅杆|Lower mast','中桅杆|Middle mast','上桅杆|Upper mast','滑轮架|Sheave frame','动力头|Rotary drive','钻杆与钻具|Kelly bar & bucket','卷扬钢丝绳|Hoist ropes']
export const stages=['套料切割|CNC cutting','下料件加工|Blank preparation','结构件焊接|Structural welding','机械加工|Machining','涂装|Coating','主机装调|Rig assembly']
export const welds=['导轨侧板组焊|Rail to side plate','槽体组焊|Channel fit-up','槽体内焊|Inside seam','上盖板组焊|Top plate fit-up','外焊缝焊接|External seams','外焊缝补焊|Seam repair','小件组对|Bracket fit-up','小件焊接|Bracket weld','校形|Straightening','打磨清渣|Grinding']
export const cellArm='工业机械臂|Industrial arm',humanoid='人形机器人|Humanoid robot'
export const operators=[cellArm,humanoid,cellArm,humanoid,cellArm,humanoid,humanoid,humanoid,'辅助厂房|Annex','辅助厂房 · 人形机器人|Annex · Humanoid robot']
export const steps=[
 ['钢板定位|Align','切割近端孔|First bore','切割远端孔|Second bore','切割外轮廓|Perimeter','提取板件|Lift plate'],
 ['侧板上料|Load','边缘坡口|Bevel edge','工件移交|Handover'],
 welds,
 ['定位装夹|Clamping','端面铣削|Milling','退刀复核|Retract'],
 ['上料|Feed','双侧喷涂|Spray','送入烘干室|Transfer','固化|Cure'],
 ['底盘就位|Base arrival','上车与变幅机构|Carriage & linkage','桅杆合装|Mast assembly','钻具装配|Fit tooling','整机检查|Final check']]
export const breakpoints=[[0,.126,.308,.463,.813],[0,.2,.78],welds.map((_,i)=>i/10),[0,.18,.83],[0,.168,.654,.901],[0,.17,.37,.63,.88]]
export const activeStep=(i,u)=>breakpoints[i].findLastIndex(t=>u>=t)
export const locations=[[-80,25.9],[-5,24.6],[-16.77,-18.6],[-74,-14.1],[51,-18.45],[56.7,25.09]]
export const mapIndex=[1,2,3,0,4,5]
// -1 is the complete rig, never an index into a component route.
export const WHOLE=-1
export const stationPart=[WHOLE,WHOLE,6,WHOLE,WHOLE,WHOLE]
export const fitTimes=[0,.17,.27,.37,.43,.49,.55,.63,.68,.77]
export const fittingPart=u=>u>=breakpoints[5].at(-1)?WHOLE:fitTimes.findLastIndex(t=>u>=t)
export const frameWeld={
  names:['架体组对|Frame fit-up','机械臂焊接|Arm welding','人形机器人补焊|Humanoid repair','打磨|Grinding'],
  times:[0,.23,.58,.8]
}
export function operation(i,part,u){
  const {names,times}=i===2&&part===6?frameWeld:{names:steps[i],times:breakpoints[i]}
  return {names,times,op:times.findLastIndex(t=>u>=t)}
}
export const partStation=[5,5,5,2,2,2,2,5,5,5]
export const names=['侧板|Side plate','连接板|Link plate','加强板|Gusset']
export const mm=v=>Math.round(1000*v)
export const clock=t=>Number.isFinite(t)?[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t)%60].map(x=>String(x).padStart(2,'0')).join(':'):'—'
export const shift=28800
const area=ps=>Math.abs(ps.reduce((s,[x,y],i)=>{let [a,b]=ps[(i+1)%ps.length];return s+x*b-y*a},0))/2
const perim=ps=>ps.reduce((s,[x,y],i)=>{let [a,b]=ps[(i+1)%ps.length];return s+Math.hypot(x-a,y-b)},0)
export function layout(p){
  const L=p.length/1000,e=p.edge,g=p.gap
  // Brackets share a tapered end. Turning the last part nests its taper into the second.
  const outlines=[
    [[-L/2,-.25],[L/2,-.25],[L/2,.25],[-L/2,.25]],
    [[-.3,-.25],[.3,-.25],[.1,.25],[-.3,.25]],
    [[-.25,-.25],[.25,-.25],[.05,.25],[-.25,.25]]]
  const bores=[[[p.hole/1000-L/2,0,.025],[L/2-.12,0,.025]],[[-.18,0,.039],[.026,0,.039]],[[-.14,0,.036],[.02,0,.036]]]
  const cuts=outlines.map((pts,i)=>perim(pts)+bores[i].reduce((sum,a)=>sum+2*Math.PI*a[2],0))
  const net=2*outlines.reduce((a,ps,i)=>a+area(ps)-bores[i].reduce((s,v)=>s+Math.PI*v[2]**2,0),0)
  const savings=p.compact?200-Math.ceil(g*(Math.hypot(1,.4)-1)):0
  const widths=[p.length,600,500],lefts=[e,e+p.length+g,e+p.length+600+2*g-savings]
  const parts=Array.from({length:6},(_,i)=>{
    const type=i%3,row=Math.floor(i/3),left=lefts[type],top=e+row*(500+g),width=widths[type]
    return {type,left,top,width,height:500,angle:type===2&&p.compact?180:0,id:['SP','LP','GP'][type]+'-0'+(row+1),x:(left+width/2-3700)/1000,z:(top+250-1820)/1000}
  })
  const end=lefts[2]+500,strip=Math.max(0,7400-end-g),valid=end+e<=7400
  const path=(slot)=>{
    const {x,z}=parts[slot];let pos=[-3.52,-1.63],rapid=0
    for(const [a,b,r=0] of [...bores[0],outlines[0][0]]){
      const dest=[x+a+r,z+b];rapid+=Math.hypot(pos[0]-dest[0],pos[1]-dest[1]);pos=dest
    }
    return 28+rapid/.6+cuts[0]*60/p.feed
  }
  return {valid,strip,save:savings,balance:strip-p.need,bores,outlines,parts,cuts,net,yield:net*100/(7.4*3.64),single:path(p.slot),cut:path(0)+path(3)+2*((cuts[1]+cuts[2])*60/p.feed+56)}
}
// One illustrative middle-mast kit per machine. Two transfers share an AGV pool.
export function run(p){
  const plan=layout(p),work=cuttingLoad(p),L=p.length/1000
  const seconds=[work?(work.valid?work.average:shift+1):plan.cut,180+120*L/p.bevel,860+L*3000/p.weld,300+L*60000/p.mill,780+L*100*p.passes,1260+6*p.check]
  // A plant-approved SF-W02 cycle changes only the affected portion
  // of the welding load, not all structural welding.
  if(p.joint?.weld)seconds[2]=Math.max(1,seconds[2]+p.joint.weld.seconds-600)
  const counts=[p.beds||1,1,p.teams,1,1,1,p.fleet]
  const lines=counts.map(()=>[]),pools=counts.map(n=>Array(n).fill(0))
  // Reserve reported trips before assigning new moves. They share the same
  // pool, including empty returns, and never stand in for a complete kit.
  for(const job of p.trips||[]){
    const unit=job.vehicle-1
    if(unit>=counts[6])continue
    pools[6][unit]=Math.max(pools[6][unit],job.end+160)
    lines[6].push({op:job.step==='PREP'?6:7,id:job.unit,ready:job.start,start:job.start,end:job.end,unit,ticket:job})
  }
  const blocked=new Set([p.hold,...(p.tickets||[])].filter(Boolean).map(a=>a.unit))
  const first=Math.min(...blocked)
  const releases=pools[0].map(()=>0)
  const pending=[],jobs=Array.from({length:p.target},(_,i)=>({id:i+1,ops:[]}))
  function post(j,k,ready){
    if(k===7&&(p.skip?blocked.has(j.id):j.id>=first))ready=Math.max(shift,ready)
    pending.push({j,k,ready})
  }
  for(const j of jobs)post(j,0,0)
  const route=[0,1,6,2,7,3,4,5]
  while(pending.length){
    pending.sort((a,b)=>a.ready-b.ready||a.j.id-b.j.id)
    const {j,k,ready}=pending.shift(),op=route[k],i=Math.min(op,6)
    const pool=pools[i],unit=pool.indexOf(Math.min(...pool))
    const held=op===5&&(p.skip?blocked.has(j.id):j.id>=first)
    const start=Math.max(ready,pool[unit],held?shift:0)
    const kit=i===0?++releases[unit]:0
    const end=start+(i===0&&work?work.elapsed(kit)-work.elapsed(kit-1):i===6?(op===6?260:410)*(p.travel||1):seconds[i])
    pool[unit]=end+(i===6?160:0)
    const evt={op,ready,start,end,unit,id:j.id}
    j.ops[op]=evt;lines[i].push(evt)
    if(k<7)post(j,k+1,end);else j.end=end
  }
  const rate=seconds.map((s,i)=>s/counts[i]).concat([(670*(p.travel||1)+320)/p.fleet])
  const summary=lines.map((line,i)=>{
    const events=line.flatMap(e=>e.start>e.ready?[[e.ready,1],[e.start,-1]]:[]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    let wait=0,peak=0
    for(const [,d] of events)peak=Math.max(peak,wait+=d)
    const idle=Array(counts[i]).fill(0);let starved=0
    for(const e of line){
      if(idle[e.unit]) starved+=Math.max(0,Math.min(shift,e.start)-idle[e.unit])
      idle[e.unit]=e.end
    }
    return {peak,starved}
  })
  const at=t=>lines.map((line,i)=>({done:line.filter(e=>e.end<=t).length,waiting:line.filter(e=>e.ready<=t&&e.start>t).length,busy:line.filter(e=>e.start<=t&&t<e.end+(i===6?160:0)).length}))
  return {work,jobs,lines,seconds,counts,summary,plan,at,limit:rate.indexOf(Math.max(...rate)),output:jobs.filter(j=>j.end<=shift).length}
}
// Daily illustrative plan: only time actually inside the shift is charged.
export function shiftLoads(sim){
  return sim.lines.slice(0,6).map((line,i)=>{
    const used=line.reduce((sum,e)=>sum+Math.max(0,Math.min(e.end,shift)-e.start),0)
    return Math.round(100*used/(sim.counts[i]*shift))
  })
}
// The plant overview animates the same allocation used by the daily table.
// Coordinates describe illustrative handoff lanes, not a vehicle controller.
export function deliveries(sim,t){
  return Array.from({length:sim.counts[6]},(_,unit)=>{
    const lane=unit*2.75
    const event=sim.lines[6].find(e=>e.unit===unit&&e.start<=t&&t<e.end+160)
    if(!event)return {x:26+lane,z:6,heading:Math.PI/2,loaded:false}
    const {start,end,id,op}=event,loaded=t<end
    if(event.ticket){
      const time=loaded?t:end-(t-end)*(end-start)/160
      const point=ticketPoint(event.ticket,time)
      return {...point,loaded,op,heading:point.heading+(loaded?0:Math.PI)}
    }
    const a=op===6?[[-5,6],[-39,6],[-39,-13],[13,-13]]:pathsOnSite.return
    const distances=a.slice(1).map(([x,z],i)=>Math.hypot(x-a[i][0],z-a[i][1]))
    let d=distances.reduce((x,y)=>x+y,0)*(loaded?(t-start)/(end-start):1-(t-end)/160)
    for(let i=0;i<distances.length;i++){
      const l=distances[i]
      if(d<=l||i===distances.length-1){
        const [x,z]=a[i],dx=a[i+1][0]-x,dz=a[i+1][1]-z
        return {x:x+dx*d/l,z:z+dz*d/l,heading:Math.atan2(-dz,dx),loaded,id,op}
      }
      d-=l
    }
  })
}
export function duration(i,p,sim,part){
  if(i===2&&part===6)return 22*Math.sqrt(defaults.weld/p.weld)
  return [22,13,80,14,16,23][i]*Math.sqrt(sim.seconds[i]/baseSeconds[i])
}
const baseSeconds=run(defaults).seconds
