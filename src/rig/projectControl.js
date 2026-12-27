import {program,goal} from './weldStudy.js'
import {pilotId,pilotOrder,currentStep,orderBy} from './factoryOrders.js'
import {recordOf,schedule,programs} from './projectPlan.js'
import {scheduleLoad} from './sharedLoad.js'
import {supplyMeasure} from './supplyMeasure.js'
import {studyProject} from './engineeringProjects.js'

export const optionsPM=['保留队列|Keep queue','试制优先|Pilot first','交期优先＋加班|Due date + overtime','试制顺延一天|Defer one day']
export const checkpoints={
  STOCK:'材质与版次|Grade & revision',CUT:'程序与补切|NC & recuts',SORT:'数量与标识|Count & IDs',PREP:'坡口与基准|Bevel & datum',
  MILL:'孔位与公差|Bore position',BUF:'工装签收|Fixture receipt',WELD:'碰撞与耗时|Clearance & cycle',QC:'焊缝与尺寸|Weld & size',
  PAINT:'涂层检验|Coating',KIT:'整套物料|Complete kit',GATE:'接口与批次|Interface & lot',FIT:'首件试装|First fit'
}
// Compare a shadow copy of this exact pilot against the same outstanding orders.
// The office alone applies a queue decision. No preview mutates a production order.
export function windowsPM(e,i,params){
  const r=recordOf(e,i),id=pilotId(i,r)
  const o=orderBy(e,id)||pilotOrder(e,i,params)
  const factory=e.factory||{},orders={...factory.orders}
  delete orders[id]
  const regular=factory.normalPolicy??factory.policy??0
  const before=scheduleLoad({...factory,orders,policy:regular})
  return optionsPM.map((label,choice)=>{
    const pilot={...o,priority:choice===1,defer:choice===3?1:0}
    const policy=choice===2?2:regular
    const load=scheduleLoad({orders:{...orders,[id]:pilot},policy,weld:factory.weld})
    const slot=load.results[id]
    const affected=before.orders.filter(a=>load.results[a.id].finish>before.results[a.id].finish).map(a=>a.id)
    const days=Math.max(0,(slot?.finish||0)-3-(r.retests||0),pilot.defer)
    return {choice,label,policy,days,wait:slot?.wait||0,bottleneck:slot?.bottleneck,affected,
      others:before.orders.length,cost:Math.max(0,load.cost-before.cost),late:load.late,blocked:load.blocked}
  })
}

export function windowChanged(a,b){
  return !a||!b||['days','wait','cost','policy','others','blocked','late','bottleneck'].some(k=>a[k]!==b[k])||
    a.affected.join()!==b.affected.join()
}
export const overBudget=r=>(r.window?.cost||0)+[0,1200,3600][r.strategy]>r.cap
export function readyToReport(o){
  return !!o?.dispatched&&!o.cancelled&&!o.hold&&!o.recheck&&!!currentStep(o)&&!o.route.slice(o.cursor).some(s=>s.control)
}

// The measured values below belong to a simulated first article, never WA-01
// or the generic engineering baseline. The shop repeats the signed trajectory.
export function inspectPilot(o,r,data={},params){
  const i=o.i,checks=[]
  const check=(owner,label,pass,value='')=>checks.push({owner,label,pass:!!pass,value})
  const codes=o.route.slice(0,o.cursor).map(a=>a.code)
  const fit=data.failed?2:.4
  let seconds=null
  if(i===1){
    const m=supplyMeasure(studyProject(o.file,params),{},data.fault==='supply'?1:0)
    check(0,'供货与设计接口|Supply / design',m&&!m.delta,m?m.offer+' / '+m.design:'—')
    check(4,'到货与备料|Receipt and kit',codes.includes('GATE')&&codes.includes('KIT'))
    check(1,'回转功能试验|Rotation test',data.fault!=='rotation')
  }else{
    if(i===2)check(data.fault==='material'?4:0,'实装板厚 / 设计|Thickness / design',o.thick===r.input.thick&&data.fault!=='material',
      (data.fault==='material'?r.input.base:o.thick)+' / '+r.input.thick+' mm')
    if(o.file.source===1){
      check(1,'外协到货检验|Subcontract inspection',codes.includes('GATE')&&data.fault!=='incoming')
      check(4,'外协件备齐|Supplier kit',codes.includes('KIT'))
    }else check(1,'工装与焊检|Fixture & quality',codes.includes('QC')&&data.fault!=='weld')
    if(codes.includes('WELD')){
      const study=o.robotReports?.filter(a=>a.code==='WELD').at(-1)||o.file.robotReport
      const same=study?.cfg&&(study.version===o.version||study.version===r.receipts?.[3]?.revision)&&study.code==='WELD'&&
        study.station===(i===0?'SF-W02':o.doc+'-W01')
      const model=same?program(study.cfg):null
      const valid=model&&!model.issues.length&&study.seconds===model.total
      const trial=valid?program(study.cfg,true):null
      check(3,'焊枪轨迹与避让|Torch clearance',trial&&!trial.issues.length)
      if(trial)seconds=trial.total
    }
    if(i===0)check(3,'试焊耗时 / 目标|Cycle / target',seconds!=null&&seconds<=goal,(seconds??'—')+' / '+goal+' s')
  }
  check(1,'装配偏差 / 限值|Fit / limit',fit<=1,fit+' / 1 mm')
  const issue=checks.find(c=>!c.pass)
  return {checks,seconds,fit,owner:issue?.owner,problem:issue?.label,pass:!issue,order:o.id,doc:o.doc,revision:o.version,
    serial:o.pieces[0].serial,project:programs[i].id}
}
export function permitClose(o,r){
  const a=r.inspection
  return !!o&&a?.pass&&!!a.serial&&a.serial===o.pieces?.[0]?.serial&&a.order===o.id&&a.project===o.project&&o.doc===a.doc&&o.version===a.revision&&a.revision===r.revision&&
    !o.hold&&!o.recheck&&!o.cancelled&&o.cursor===o.route.length&&a.checks.every(c=>c.pass)&&
    !schedule(o.i,r).missing.length&&(o.i!==0||Number.isFinite(a.seconds)&&a.seconds<=goal)
}
