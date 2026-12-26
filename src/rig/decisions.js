import {week,codeOf,signals,model} from './horizon.js'
import {checkOrder} from './delivery.js'
// Counterfactuals hold the order, the due date and every unedited input fixed.
export function decisionStudy(p,option,base=week(p,option)){
  const unit=base.firstRisk??Math.min(base.total,base.output+1),before=checkOrder(base,unit)
  const end=before.end
  const cases=[]
  function add(key,title,patch={},adjust={},cost=1){
    const input={...p,...patch},o={...option,...adjust}
    const w=week(input,o)
    const after=checkOrder(w,unit)
    cases.push({key,title,p:input,option:o,w,after,cost,gain:w.output-base.output})
  }
  const team={extra:option.extra+1}
  if(base.hold&&!p.skip)add('skip','齐套台次先装|Fit ready rigs first',{skip:true})
  if(p.lossModel||p.repairs||p.rework)add('recover','消除停机与返工损失|Recover downtime and rework',{lossModel:false,repairs:0,rework:0})
  if(p.hold){
    add('release','补齐缺件|Release held part',{hold:null})
    if(base.teams<4)add('release-team','补齐缺件 + 焊接班组|Release + team',{hold:null},team,2)
  }
  if(base.vehicles<4)add('fleet','增配一辆 AGV|Add an AGV',{},{vehicle:option.vehicle+1})
  if(base.teams<4)add('team','增派一个焊接班组|Add a weld team',{},team)
  if(!option.early)add('supply','提前备料|Advance supply',{},{early:1})
  if(p.beds===1){
    add('cut','启用第二台切割机|Enable spare cutter',{beds:2})
    if(base.teams<4&&p.programs)add('cut-team','备用切割机 + 焊接班组|Cutter + weld team',{beds:2},team,2)
  }
  if(p.frameStop>0){
    add('repair','恢复滑轮架底座线|Restore base line',{frameStop:0})
    if(base.teams<4)add('repair-team','恢复底座线 + 焊接班组|Restore base + team',{frameStop:0},team,2)
  }
  if(option.late>0){
    add('drive','动力头按原期到货|Restore drive arrival',{},{late:0})
    if(base.teams<4)add('drive-team','到货恢复 + 焊接班组|Drive + team',{},{late:0,...team},2)
  }
  if(p.travel>1)add('traffic','恢复正常通行|Clear traffic',{travel:1})
  if(p.target<24)add('target','提高日目标至 24 台|Set daily target to 24',{target:24})
  const best=cases.filter(c=>c.gain>0).sort((a,b)=>b.gain-a.gain||a.cost-b.cost||a.after.fitted-b.after.fitted)[0]
  const reason=!base.gap?'按期完工|On schedule':base.hold?.unit===unit?(base.hold.vehicle?'待配送签收 · 未齐套|Awaiting receipt':base.skip?'缺料 · 其他齐套台次先装|Missing · ready rigs first':'单件缺料 · 按台序等待|Missing piece · FIFO wait'):base.issue<0?'装调或当班产能不足|Shift or assembly limit':
    base.issue===7?'动力头供应不足|Drive shortage':base.issue===6?'滑轮架齐套不足|Frame shortage':
    base.issue!==4?'配套件供应不足|Assembly supply short':
    end.waiting>0?'中桅杆待焊积压|Welding backlog':end.cut<base.total?
    (end.sent<base.total?'备料不足|Material shortage':p.travel>1&&cases.some(a=>['fleet','traffic'].includes(a.key)&&a.gain>0)?'转运受限|Transfer shortage':'下料能力受限|Cutting constrained'):'加工或装调受限|Processing limit'
  return {unit,code:codeOf(unit),base,before,cases,best,reason}
}

// Compare on the same receipt deadline. A carrier upgrade changes neither
// order size nor supply. Keep factory-only actions available for diagnosis.
export function receiptStudy(p,o,base=week(p,o)){
  const process=decisionStudy(p,o,base)
  const options=[]
  const faster=(p.dispatch??1)>0||(p.transit??2)>1
  const make=(key,title,patch,option,cost)=>{
    const input={...p,...patch}
    const w=week(input,option)
    options.push({key,title,input,option,w,cost,gain:w.promise.received-base.promise.received})
  }
  if(faster)make('direct','当日发运 · 次日到达|Same-day dispatch · next-day arrival',{dispatch:0,transit:1},o,1)
  for(const a of process.cases){
    options.push({...a,input:a.p,gain:a.w.promise.received-base.promise.received})
    if(faster&&a.key!=='fleet')make(a.key+'-direct',a.title.split('|').map((t,i)=>t+(i?' + express':' + 加急')).join('|'),{...a.p,dispatch:0,transit:1},a.option,a.cost+1)
  }
  const ranked=options.slice().sort((a,b)=>b.gain-a.gain||a.cost-b.cost||b.w.output-a.w.output)
  const best=ranked.find(c=>c.gain>0)
  return {options,ranked,best,process}
}

// Compare the same order under a fixed capacity assumption, a weekly
// seasonal baseline and the fitted forecast. No historical plant data.
export function signalImpact(p,o,key,current=week(p,o)){
  const past=signals[key].past.slice(-7)
  const fixed=['cut','weld'].includes(key)?8:past.reduce((a,b)=>a+b,0)/past.length
  function study(values){
    return week(p,o,key==='weld'?{hours:values}:{...model,inputs:{...signals,[key]:{values}}})
  }
  const reference=study(past.map(()=>fixed)),season=study(past)
  const change=current.days.find((d,i)=>d.done!==reference.days[i].done||d.received!==reference.days[i].received)?.d
  const used=!['downtime','reject'].includes(key)||!!p.lossModel
  const labels=[['cut','weld'].includes(key)?'每天 8 h|8 h daily':'近七日均值|7-day mean','上周同期|Last week','时序预测|Forecast']
  return {change,used,cases:[reference,season,current].map((w,i)=>({label:labels[i],output:w.output,received:w.promise.received}))}
}

// Evaluate real rosters first, then assign scarce express departures.
// Projected spend is incremental to the schedule being inspected.
export function recoveryStudy(p,o,base,limits){
  const baseline=base.teams
  const cases=[]
  const names=['维持现状|Current plan','按单加急|Targeted express','增派焊接班组|Add weld team','增派班组 + 按单加急|Team + targeted express']
  for(let i=0;i<4;i++){
    const add=i>=2,allowRush=!!(i%2)
    const reason=add&&(!limits.available||baseline>=4)?'无可用班组|No team available':
      add&&limits.teamFee>limits.budget?'预算不足|Over budget':null
    const option=add?{...o,extra:o.extra+1}:o
    const input={...p,priority:{...limits,baseline,allowRush}}
    const w=reason?null:i?week(input,option):base
    const a=w?.promise.allocation
    cases.push({key:'select'+i,title:names[i],reason,option,input,w,add,allowRush,
      spend:a?.spend||0,count:a?.units.length||0,gain:(w?.promise.received??base.promise.received)-base.promise.received})
  }
  const ranked=cases.filter(a=>!a.reason).sort((a,b)=>b.gain-a.gain||a.spend-b.spend||b.w.output-a.w.output)
  return {cases,best:ranked[0]}
}
