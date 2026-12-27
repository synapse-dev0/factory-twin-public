// All project days are elapsed working days from the demo's change request.
// This is a trial workspace. Its evidence never signs production drawings.
import {projectOf,studyProject} from './engineeringProjects.js'
export const programs=[
  {id:'RD-24',model:0,job:0,name:'旋挖钻机产品改进|Drilling rig revision',focus:'滑轮架|Sheave frame',subject:'滑轮架焊接耗时复核|Welding cycle check',doc:'SF-SG',part:6,due:16,lot:'RD-T03',
    summary:'复核滑轮架焊接耗时和装配定位，核对工位试运行结果。|Check welding cycle and fixture alignment against the shop trial.'},
  {id:'EX-S-08',model:1,job:2,name:'小型挖掘机新品开发|Mini excavator launch',focus:'回转马达|Swing motor',subject:'回转马达供货规格核对|Motor fit review',doc:'EX-S-UP07',part:1,due:11,lot:'ES-T02',
    summary:'复核供货马达的安装接口和到货日期，安排回转平台试装。|Verify supplier interface and delivery before test fitting the motor.'},
  {id:'EX-M-12',model:2,job:1,name:'中型挖掘机产品升级|Medium excavator upgrade',focus:'动臂加强板|Boom doubler',subject:'动臂加强板增厚|Boom doubler revision',doc:'EX-M-BM07',part:3,due:12,lot:'EM-T01',
    summary:'加强板增厚后，需重新核对工装、切割程序和焊枪避让。|Check fixtures, cutting programs and torch clearance for the thicker plate.'}
]
export const programOrder=[2,1,0]
export const stagesPM=['方案策划|Scope','设计变更|Design','工艺准备|Process','工程验证|Validation','联合评审|Review','样机试制|Pilot','量产准备|Readiness']
export const departmentsPM=['产品研发部|Product R&D','工艺工装部|Tooling','套料编程部|Nesting','自动化工程部|Automation','制造办公室|Plant office','项目管理部|Project team','试制车间|Pilot shop','项目管理部|Project team']
export const strategyNames=['顺序验证|In sequence','并行验证|Parallel checks','并行验证与工装增援|Parallel + tooling support']
const titles=['设计复核|Drawing check','工装复核|Fixture check','排样与校验|NC check','轨迹验证|Robot check','物料准备|Kit check','联合评审|Joint review','样机试制|Pilot build','结果复核|Review result']
const outputs=['变更图纸与物料清单|Revised drawing and BOM','工艺卡与夹具复核单|Process and fixture report','新版排样与校验报告|Trial nest and program check','焊枪避让与耗时报告|Clearance and cycle study','物料与在制品处置确认|Stock and WIP disposition','试制放行单|Pilot authorization','首件试制记录|First build record','量产准备评审记录|Readiness report']
export function programInfo(model,engineering,params){
  const def=programs[model]
  const file=studyProject(projectOf(engineering,model,def.job),params)
  const base=file.base?.dims?.[2]||45
  const thick=model===2?(file.thick&&file.thick!==base?file.thick:base+5):0
  const prior=engineering.inbox?.[file.key]
  // Net profile area excludes bores. Keep the proposed thickness separate
  // from the released BOM and use the same steel density as the drawing.
  const massChange=model===2?Number((file.weight/file.thick*file.part.qty*(thick-base)).toFixed(1)):0
  return {...def,base,thick,file,prior,massChange,live:model===2&&file.thick!==base,
    from:model===2?base+' mm':model===1?'B':'600 s',
    to:model===2?thick+' mm':model===1?'A':'525 s'}
}
export function projectTab(phase){
  if(phase==='draft')return 'impact'
  return ['assigned','review'].includes(phase)?'review':'pilot'
}
export const budgets=[0,1200,3600]
export const initialPM={cap:3600,strategy:0,lags:{},phase:'draft',evidence:[],history:[],batch:0,revision:1}
export const recordOf=(e,i)=>e?.programs?.[i]||initialPM
export const life={
  draft:'待协调|Planning',assigned:'验证中|Checking',review:'待联合评审|Review due',sent:'待工厂签收|Awaiting plant',received:'待派试制|Ready to dispatch',
  trial:'试制中|Pilot running',failed:'试制异常|Pilot issue',reported:'待结果复核|Review results',closed:'量产准备就绪|Ready for ramp-up'
}
export function schedule(i,state=initialPM){
  const {strategy,lags}=state,small=i===1||!!state.source,external=state.source===1
  const parallel=strategy>0,support=strategy===2
  const rows=[]
  function add(id,duration,deps,stage,label=titles[id],output=outputs[id]){
    const before=rows.filter(r=>deps.includes(r.id))
    const wait=(lags[id]||0)+(id===1&&support?state.supportWait||0:0)+(id===6?((state.supplyDays||0)+(state.batch?2:0)+(state.capacityDelay||0)):0)
    const start=Math.max(0,...before.map(r=>r.end))+wait
    rows.push({id,wait,dept:departmentsPM[id],label,output,duration,deps,stage,start,end:start+duration,slack:0})
  }
  add(0,2,[],1,external?'外协图纸核对|Subcontract drawing':small?'供货规格核对|Supply spec':titles[0],external?'外协图纸及质量要求|Drawing and quality requirements':small?'外购接口要求|Motor interface':outputs[0])
  add(1,support?2:3,[0],2,external?'到货验收方案|Receiving plan':small?'试装方案|Test fit':titles[1],small?'安装基准与验收要求|Mounting and acceptance criteria':outputs[1])
  if(!small){
    add(2,2,[1],3)
    add(3,3,parallel?[1]:[1,2],3)
  }
  add(4,small?4:3,small&&!parallel?[1]:[0],2,small?'到货与备料|Delivery and kits':titles[4],small?'供货规格与到货确认|Supply and delivery record':outputs[4])
  add(5,1,small?[1,4]:[2,3,4],4)
  add(6,3+(state.retests||0),[5],5)
  if(state.actual&&['reported','closed'].includes(state.phase)){
    const trial=rows.at(-1)
    trial.end=Math.max(trial.start+1,state.actual)
    trial.duration=trial.end-trial.start
  }
  add(7,1,[6],6)
  const finish=rows.at(-1).end
  for(const r of [...rows].reverse()){
    const next=rows.filter(q=>q.deps.includes(r.id))
    r.slack=(next.length?Math.min(...next.map(q=>q.start-q.wait+q.slack)):finish)-r.end
    r.critical=r.slack===0
  }
  const due=state.due??programs[i].due,late=finish-due
  const required=rows.filter(r=>r.id<5).map(r=>r.id)
  const missing=required.filter(id=>!state.evidence.includes(id))
  return {rows,finish,late,due,missing,required,strategy,cost:budgets[strategy],
    handoff:rows.find(r=>r.id===5).end,critical:rows.filter(r=>r.critical).map(r=>r.id)}
}
// Local decision aid. Prefer the least expensive feasible option, otherwise
// the shortest remaining delay. Do not remove a user's explicit hold dates.
export function comparePM(i,state){
  const list=strategyNames.map((_,strategy)=>schedule(i,{...state,strategy}))
  return list.sort((a,b)=>Number(a.cost>state.cap)-Number(b.cost>state.cap)||Math.max(0,a.late)-Math.max(0,b.late)||a.cost-b.cost)
}
export function pmChange(e,i,action,data={}){
  const s=recordOf(e,i),plan=schedule(i,s),draft=s.phase==='draft'
  const save=(changes,note)=>{
    const history=note?[note.split('|').map(t=>'R'+(changes.revision??s.revision)+' · '+t).join('|'),...s.history].slice(0,36):s.history
    return {...e,programs:{...e.programs,[i]:{...s,...changes,history}}}
  }
  if(action==='restart'&&s.phase==='closed'){
    const revision=s.revision+1
    const marker='R'+revision+' · 新一轮演示|R'+revision+' · New demonstration'
    return {...e,programs:{...e.programs,[i]:{...initialPM,revision,history:[marker,...s.history].slice(0,36)}}}
  }
  if(action==='due'&&draft&&Number.isInteger(data.day)&&data.day>=6&&data.day<=30)return save({due:data.day})
  if(action==='support'&&draft&&[0,1,2].includes(data.days))return save({supportWait:data.days})
  if(action==='budget'&&draft&&budgets.includes(data.cap)){
    const cap=data.cap
    return save({cap,strategy:plan.cost>cap?comparePM(i,{...s,cap})[0].strategy:s.strategy})
  }
  if(action==='strategy'&&draft&&strategyNames[data.id]&&budgets[data.id]<=s.cap)return save({strategy:data.id})
  if(action==='lag'&&draft&&plan.rows.some(r=>r.id===data.id)&&Number.isFinite(data.days))
    return save({lags:{...s.lags,[data.id]:Math.max(0,Math.min(6,Math.round(data.days)))}})
  if(action==='batch'&&draft&&[0,1,2].includes(data.id))return save({batch:data.id,firstSerial:s.firstSerial||2})
  if(action==='serial'&&draft&&s.batch===2&&Number.isInteger(data.n)&&data.n>=1&&data.n<=9999)return save({firstSerial:data.n})
  if(action==='reset'&&draft)return save({lags:{},strategy:0,cap:3600,batch:0,due:null,supportWait:0,capacityDelay:0,forecast:null})
  if(action==='assign'&&draft)return save({phase:'assigned',evidence:[],input:data.input,baseline:plan,window:null,inspection:null,problem:null,owner:null,simulated:[]},'已分派验证任务|Checks assigned')
  if(action==='check'&&s.phase==='assigned'){
    const ids=data.id==null?plan.missing:[data.id]
    if(!ids.every(id=>plan.missing.includes(id)))return e
    const evidence=[...s.evidence,...ids]
    const done=evidence.length===plan.required.length
    return save({evidence,phase:done?'review':'assigned'},done?'模拟验证结果已收齐|All simulated checks returned':'收到一项模拟验证结果|Simulated result received')
  }
  if(action==='return'&&s.phase==='review'&&plan.required.includes(data.id)){
    const affected=new Set([data.id])
    for(const row of plan.rows)if(row.deps.some(id=>affected.has(id)))affected.add(row.id)
    const name=departmentsPM[data.id].split('|')
    return save({phase:'assigned',evidence:s.evidence.filter(id=>!affected.has(id)),revision:s.revision+1,window:null,capacityDelay:0},
      '退回'+name[0]+'复核|Returned to '+name[1])
  }
  if(action==='replan'&&['assigned','review'].includes(s.phase))
    return save({phase:'draft',evidence:[],input:null,baseline:null,window:null,forecast:null,cycleRisk:false,results:{},receipts:{},simulated:[],capacityDelay:0,revision:s.revision+1},'重新协调，旧验证作废|Reopened, checks reset')
  if(action==='send'&&s.phase==='review'&&!plan.missing.length)return save({phase:'sent',approved:plan.finish},
    '模拟联合评审通过，试制单已发送|Simulated review passed and pilot issued')
  if(action==='accept'&&s.phase==='sent')return save({phase:'received'},'制造办公室签收|Plant receipt')
  if(action==='start'&&s.phase==='received')return save({phase:'trial'},'制造办公室派工|Plant dispatched')
  if(action==='report'&&s.phase==='trial'&&data.progress>=1){
    const a=data.inspection,failed=a?!a.pass:!!data.failed
    const actual=Number.isInteger(data.day)?data.day:null
    return save({phase:failed?'failed':'reported',deviation:a?.fit??(failed?2:.4),actual,inspection:a,blocked:false,
      owner:a?.owner,problem:a?.problem,cycleRisk:i===0&&a?.owner===3},
      failed?data.failed||a?.fit>1?'装配偏差 2 mm 超限，待复验|Fit 2 mm exceeds limit':a.problem.split('|').map((v,j)=>v+(j?' · Failed':' · 未达标')).join('|'):'首件记录已反馈，等待复核|Pilot reported for review')
  }
  if(action==='correct'&&s.phase==='failed'){
    const owner=s.inspection?.owner??1
    const invalidate=owner===0?[0,1,2,3,4]:owner===1?[1,2,3]:[owner]
    return save({phase:'assigned',evidence:s.evidence.filter(n=>!invalidate.includes(n)),
      revision:s.revision+1,retests:(s.retests||0)+1,actual:null,inspection:null,deviation:null,problem:null,blocked:false,
      owner:null,cycleRisk:false,capacityDelay:0,window:null,approved:null},
      '退回责任部门，复验增加 1 天|Returned to owner · retest adds one day')
  }
  if(action==='close'&&s.phase==='reported'&&(i!==0||s.inspection?.pass&&s.inspection.seconds>0&&s.inspection.seconds<=525))return save({phase:'closed'},'量产准备评审完成|Readiness review complete')
  return e
}
export const batchOf=(i,r)=>programs[i].lot+(r.batch===2?'-SN'+r.firstSerial:r.batch?'-B':'-A')

// Shared by the portfolio, meeting display and workbench.
export function portfolioPM(e){
  return programOrder.map(i=>{
    const r=recordOf(e,i),p=schedule(i,r),issue=r.blocked||r.phase==='failed'
    const closed=r.phase==='closed',review=['review','reported'].includes(r.phase)
    const risk=!closed&&(issue||r.stale||p.late>0||r.cycleRisk)
    const row=p.rows.find(a=>p.missing.includes(a.id)&&a.critical)||p.rows.find(a=>p.missing.includes(a.id))
    const owner=issue?r.owner??r.inspection?.owner??1:row?.id
    const next=r.stale?'重新确认试制时间|Refresh pilot window':closed?(r.rollout?'查看量产工单|Production order':'确认量产导入|Release production'):issue?'处理试制异常|Resolve pilot issue':
      review?r.phase==='review'?'评审试制放行|Authorize pilot':'复核量产条件|Check readiness':
      r.phase==='draft'?p.late>0?'比较赶工方案|Compare recovery plans':'分析变更影响|Inspect impact':
      r.phase==='assigned'?'追踪验证结果|Track checks':r.phase==='trial'?'查看试制工序|Track pilot':'跟踪签收与派工|Track dispatch'
    return {i,r,p,closed,review,risk,issue,owner,next,rank:closed?-1:issue?100:risk?50+Math.min(40,Math.max(0,p.late)):review?40:0}
  }).sort((a,b)=>b.rank-a.rank)
}
