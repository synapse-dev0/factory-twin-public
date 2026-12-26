import {allocateTrips} from './ledger.js'
import {milestones} from './fulfilment.js'
import {lineSchedule} from './productionRoutes.js'
import {run,shift} from './simulation.js'

// Fixed demo cut-off. Only completed daily observations enter the estimator.
export const epoch=Date.UTC(2026,11,22)
export const dateOf=d=>new Date(epoch+86400000*d).toISOString().slice(5,10).replace('-','.')
export const codeOf=n=>'RD-'+String(n).padStart(3,'0')
import {idsShort} from './partBook.js'
export {idsShort}
export const caseNames=['当前配置|Current setup','增配一辆 AGV|Add one AGV','增派一个焊接班组|Add a welding team','补充班组并提前备料|Team and advance supply']
export const options={order:60,late:0,extra:0,vehicle:0,early:0}
export function alternative(i,o){
  return {...o,extra:i>=2?1:0,vehicle:i===1?1:0,early:i===3?1:0}
}
// Stages linked to a shop machine use its numeric id. Other stages represent supply events.
export const ops={
  draw:'图纸与工艺|Drawing & routing',plan:'制造计划|Production plan',sheet:'套料与编程|Nest & program',
  supply:'供方备货|Supplier allocation',road:'发货在途|In transit',receive:'收货检验|Incoming inspection',
  pick:'拣选组盘|Pick & palletize',store:'线边缓存|Line buffer',fit:'预装配|Preassembly',
  test:'功能检测|Function test',gear:'滑轮装配|Sheave fit',ready:'齐套交接|Kit handoff',out:'整机检验入库|Final inspection & receipt'}
const routes=[
  ['supply','road','receive','fit','test'],['supply','road','receive','pick','fit'],
  ['supply','road','receive','fit'],['sheet',0,1,2,3,4],
  ['sheet',0,1,2,3,4],['sheet',0,1,2,3,4],['sheet',0,1,2,4,'gear'],
  ['supply','road','receive','test'],['supply','road','receive','pick'],['supply','road','store']]
export const paths=routes.map(r=>['draw','plan',...r,'ready',5,'out'])
export const assemblyStep=[0,1,1,2,2,2,2,3,3,3]
export const history=Array.from({length:70},(_,i)=>{
  const d=i-69
  const hours=+(4.65+[.19,.12,.18,.37,.24,-.36,-.44][i%7]+.13*Math.sin(i*2.8)+.18*Math.cos(i*.65)-Math.max(0,i-37)*.036).toFixed(2)
  const weld=Math.floor(2*hours*3600/3260)
  return {d,hours,weld,done:Math.min(10,weld+(i%6===0?-1:i%5===1?1:0))}
})
// Autoregression with ridge regularisation, lag 1, lag 7 and trailing mean.
// Parameters are fitted at each rolling origin. No peek at hold-out targets.
const features=a=>[1,a.at(-1),a.at(-7),a.slice(-5).reduce((s,v)=>s+v,0)/5]
function fit(a){
  const M=Array.from({length:4},(_,i)=>Array.from({length:5},(_,j)=>+(i===j&&i!==0)*.08))
  for(let k=7;k<a.length;k++){
    const r=features(a.slice(0,k))
    for(let i=0;i<4;i++) for(let j=0;j<5;j++)M[i][j]+=r[i]*(j===4?a[k]:r[j])
  }
  for(let i=0;i<4;i++){
    const row=M[i],p=row[i]
    for(let n=i;n<5;n++)row[n]/=p
    for(let j=0;j<4;j++)if(i!==j){
      let f=M[j][i]
      for(let n=i;n<5;n++)M[j][n]-=f*row[n]
    }
  }
  const v=a.slice()
  return Array.from({length:7},()=>{
    const h=Math.max(0,Math.min(8,features(v).reduce((s,x,i)=>s+M[i][4]*x,0)))
    v.push(h);return h
  })
}
export function forecast(rows){
  const h=rows.map(r=>r.hours),errors=[],naive=[]
  for(let k=h.length-20;k<=h.length-7;k++){
    const next=fit(h.slice(0,k))
    next.forEach((v,j)=>{
      errors.push(Math.abs(v-h[k+j]))
      naive.push(Math.abs(h[k-7+j]-h[k+j]))
    })
  }
  const avg=a=>a.reduce((s,v)=>s+v)/a.length
  return {hours:fit(h),mae:avg(errors),weekly:avg(naive),delta:errors.sort((x,y)=>x-y)[Math.ceil(errors.length*.8)-1]}
}
export const model=forecast(history)
// Independent simulated observations for upstream supply, cutting and trips.
// Scale into the same 0–8 interval for fitting, then restore engineering units.
function signal(read,scale){
  const past=history.map((_,i)=>read(i))
  const a=forecast(past.map(v=>({hours:v/scale})))
  return {past,values:a.hours.map(v=>v*scale),mae:a.mae*scale,weekly:a.weekly*scale}
}
export const signals={
  supply:signal(i=>[8.36,11.44,11.67,11.5,11.36,11.25,11.1][i%7]+.13*Math.cos(i*1.7),2),
  cut:signal(i=>7.5+.2*Math.sin(i*.87)-.18*Math.cos(i*.6)-.012*Math.max(0,i-42),1),
  travel:signal(i=>11+.61*Math.sin(i*.89)+.51*Math.cos(i*.31)+.023*Math.max(0,i-31),2),
  // Optional additional losses, fitted on independent synthetic daily series.
  downtime:signal(i=>Math.max(0,11+9*Math.sin(i*1.19)+[0,0,15,1,8,3,0][i%7]+.85*Math.max(0,i-44)),10),
  reject:signal(i=>Math.max(0,3.7+1.3*Math.cos(i*.75)+.13*Math.max(0,i-42)),2),
  weld:{past:history.map(v=>v.hours),values:model.hours,mae:model.mae,weekly:model.weekly}
}
const series=(v)=>Array.from({length:7},()=>v)
export function week(p,o=options,estimate=model,delta=0){
  const inputs=estimate.inputs||signals
  const cap=run({...p,hold:null,tickets:[],trips:[],target:24,fleet:Math.min(4,p.fleet+o.vehicle),teams:4})
  const trips=allocateTrips(p.trips||[],cap.counts[6],p.travel)
  const shiftMax=cap.output
  const total=o.order,teams=Math.min(4,p.teams+o.extra)
  let sent=0,cut=0,welded=0,finished=0,assembled=0
  const holds=[p.hold,...(p.tickets||[])].filter(a=>a&&a.unit<=total).sort((a,b)=>a.unit-b.unit)
  const blocked=Array.from({length:10},(_,i)=>new Set(holds.filter(v=>v.index===i).map(v=>v.unit)))
  const skip=!!(p.skip&&holds.length)
  const fitted=new Set()
  const days=[],lots=Array.from({length:10},()=>series(0))
  const capacities=Object.fromEntries([['LM',3],['MM',4],['UM',5],['SF',6]].map(([key,i])=>[i,lineSchedule(key,p).capacity]))
  const speeds=[12,11,12,11,99,11,10,11,12,14]
  for(let j=0;j<7;j++){
    const use=p.joint?.usage[j]
    const busy=k=>use?Math.min(use[k],p.joint.caps[k]-(p.joint.mode===2?(k===5?70:32):0))*60:0
    const d=j+1,h=Math.min(8,Math.max(0,estimate.hours[j]+delta))
    const cutHours=inputs.cut.values[j],supply=Math.floor(inputs.supply.values[j])
    const travel=inputs.travel.values[j]*(p.travel||1)
    const reserved=trips.reduce((sum,t)=>sum+Math.max(0,Math.min(d*shift,t.end+160)-Math.max(j*shift,t.start)),0)
    const transport=Math.max(0,Math.floor((shift*cap.counts[6]-reserved)/(travel*60+320)))
    const plan=Math.ceil(d*total/7),limit=Math.min(shiftMax,p.target,transport,Math.floor((shift-busy(5))/cap.seconds[5]))
    // Single representative route per unit. Other lines have independent delivery calendars.
    sent=Math.min(total,sent+(o.early?14:supply))
    let release=cut
    const beds=p.beds||1
    const budget=Math.max(1,cutHours*3600-busy(0))
    if(cap.work){
      if(cap.work.valid){
        const bedTime=n=>cap.work.elapsed(Math.ceil(n/beds))
        const begin=bedTime(cut)
        while(release<sent&&bedTime(release+1)-begin<=budget)release++
      }
    }else release+=beds*Math.floor(budget/cap.seconds[0])
    cut=Math.min(sent,release,cut+Math.floor((shift-busy(1))/cap.seconds[1]),cut+transport)
    const downtime=p.lossModel?inputs.downtime.values[j]:p.repairs||0
    const rework=p.lossModel?.4*inputs.reject.values[j]:p.rework||0
    const lost=downtime*60+busy(2)
    const weldCap=Math.min(capacities[4],Math.floor(Math.max(0,teams*3600*h-lost)/(cap.seconds[2]*(1+rework/100))))
    welded=Math.min(cut,welded+weldCap)
    finished=Math.min(welded,finished+shiftMax,finished+Math.floor((shift-busy(3))/cap.seconds[3]),finished+Math.floor((shift-busy(4))/cap.seconds[4]))
    const available=lots.map((a,i)=>{
      const prior=a[j-1]||0
      const delay=i===7?Math.max(0,o.late-o.early):0
      a[j]=i===4?finished:Math.min(total,prior+(d<=delay?0:Math.min(capacities[i]??Infinity,speeds[i]+(o.early&&i!==7?1:0))))
      if(!skip&&blocked[i].size)a[j]=Math.min(a[j],Math.min(...blocked[i])-1)
      return a[j]
    })
    // A free slot can be filled by the next fully supplied serial only. Never
    // infer which unit is finished solely from cumulative output after a skip.
    const ceiling=Math.min(...available)
    const eligible=Array.from({length:ceiling},(_,n)=>n+1).filter(n=>(!skip||!blocked.some(b=>b.has(n)))&&!(p.joint?.ready[n]>d))
    const kits=eligible.length,done=Math.min(limit,kits-assembled)
    eligible.filter(n=>!fitted.has(n)).slice(0,done).forEach(n=>fitted.add(n))
    const limiting=available.indexOf(ceiling)
    assembled=fitted.size
    const prev=days.at(-1)
    const cutNow=cut-(prev?.cut||0),weldNow=welded-(prev?.welded||0)
    const bedTime=n=>cap.work?cap.work.elapsed(Math.ceil(n/beds)):cap.seconds[0]*Math.ceil(n/beds)
    const loadPct=[(bedTime(cut)-bedTime(cut-cutNow))/budget,cutNow*cap.seconds[1]/shift,weldNow/Math.max(1,weldCap),
      weldNow*cap.seconds[3]/shift,weldNow*cap.seconds[4]/shift,done*cap.seconds[5]/shift].map(v=>Math.max(0,Math.min(100,Math.round(100*v))))
    const counted=skip?available.map((n,i)=>n-[...blocked[i]].filter(id=>id<=n).length):available
    const firstRisk=Array.from({length:total},(_,i)=>i+1).find(n=>!fitted.has(n))||total
    days.push({d,plan,reserved,h,done,assembled,firstRisk,downtime,rework,fitted:[...fitted],cut,welded,finished,available:counted,ceiling:available,kits,waiting:cut-welded,
      loadPct,travel,transport,cutHours,supply,sent,cutNow,weldNow,
      short:Math.max(0,plan-assembled),stock:sent-cut,delivery:available[7],limit,weldCap,
      issue:holds[0]?.unit===firstRisk?holds[0].index:kits>assembled? -1:limiting,need:Math.max(0,Math.ceil((j+2)*total/7)-sent)})
  }
  const end=days.at(-1)
  const firstRisk=end.firstRisk
  const hold=holds[0]||null
  const issue=hold?.unit===firstRisk?hold.index:end.issue
  return {days,promise:milestones(days,total,p,teams),firstRisk,holds,skip,hold,total,output:assembled,gap:total-assembled,teams,shiftMax,issue,vehicles:Math.min(4,p.fleet+o.vehicle)}
}
export function evaluateWeek(p,o,estimate=model){
  const choices=caseNames.map((_,i)=>week(p,alternative(i,o),estimate))
  const now=week(p,o,estimate),low=week(p,o,estimate,-estimate.delta),high=week(p,o,estimate,estimate.delta)
  const best=choices.reduce((a,b,i)=>b.output>choices[a].output?i:a,0)
  return {...now,choices,low:low.output,high:high.output,best}
}
export function lotInfo(sim,unit,part,day){
  const dayOf=key=>sim.days.find(x=>key(x)>=unit)?.d??8
  const held=sim.holds?.some(v=>v.unit===unit&&v.index===part)
  const ready=held?8:dayOf(x=>(x.ceiling||x.available)[part]),finish=sim.days.find(x=>x.fitted?x.fitted.includes(unit):x.assembled>=unit)?.d??8
  const list=paths[part],eta=list.map((step,i)=>{
    if(i<2)return 0
    if(step===5||step==='out')return finish
    if(part===4){
      if(['sheet',0,1].includes(step))return dayOf(x=>x.cut)
      if(step===2)return dayOf(x=>x.welded)
      return ready
    }
    return Math.max(1,ready-Math.max(0,Math.floor((list.length-3-i)/2)))
  })
  const state=day>=finish?3:day>=ready?2:day>=eta[2]?1:0
  return {list,eta,ready,finish,state,risk:ready>7,part,unit,lot:idsShort[part]+'-'+String(unit).padStart(3,'0')}
}
export const isMast=i=>i>=3&&i<=5
export const statusLabels=['待开工|Planned','在制 / 在途|In progress','已齐套|Available','已装机|Fitted']
