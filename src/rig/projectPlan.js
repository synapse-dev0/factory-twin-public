// All project days are elapsed working days from the demo's change request.
// This is a trial workspace. Its evidence never signs production drawings.
import {projectOf,studyProject} from './engineeringProjects.js'
export const programs=[
  {id:'RD-24',model:0,job:0,name:'旋挖钻机产品改进|Drilling rig revision',focus:'滑轮架|Sheave frame',subject:'滑轮架焊接节拍复核|Welding cycle check',doc:'SF-SG',part:6,due:16,lot:'RD-T03',
    summary:'复核滑轮架焊接节拍和装配定位，核对工位试运行结果。|Check welding cycle and fixture alignment against the shop trial.'},
  {id:'EX-S-08',model:1,job:2,name:'小型挖掘机新品开发|Mini excavator launch',focus:'回转马达|Swing motor',subject:'回转马达供货规格核对|Motor fit review',doc:'EX-S-UP07',part:1,due:11,lot:'ES-T02',
    summary:'复核供货马达的安装接口和到货日期，安排回转平台试装。|Verify supplier interface and delivery before test fitting the motor.'},
  {id:'EX-M-12',model:2,job:1,name:'中型挖掘机产品升级|Medium excavator upgrade',focus:'动臂加强板|Boom doubler',subject:'动臂加强板增厚|Boom doubler revision',doc:'EX-M-BM07',part:3,due:12,lot:'EM-T01',
    summary:'加强板增厚后，需重新核对工装、切割程序和焊枪避让。|Check fixtures, cutting programs and torch clearance for the thicker plate.'}
]
export const programOrder=[2,1,0]
export const stagesPM=['方案策划|Scope','设计变更|Design','工艺准备|Process','工程验证|Validation','联合评审|Review','样机试制|Pilot','量产准备|Readiness']
export const departmentsPM=['产品研发部|Product R&D','工艺工装部|Tooling','套料编程部|Nesting','自动化工程部|Automation','制造办公室|Plant office','项目管理部|Project team','试制车间|Pilot shop','项目管理部|Project team']
export const strategyNames=['顺序验证|In sequence','并行验证|Parallel checks','并行验证与工装增援|Parallel + tooling support']
const titles=['设计复核|Drawing check','工装复核|Fixture check','试排与校验|NC check','轨迹验证|Robot check','备料与齐套|Kit check','联合评审|Joint review','样机试制|Pilot build','结果复核|Review result']
const outputs=['变更图纸与物料清单|Revised drawing and BOM','工艺卡与夹具复核单|Process and fixture report','新版试排与校验报告|Trial nest and program check','焊枪避让与节拍报告|Clearance and cycle study','物料与在制品处置确认|Stock and WIP disposition','试制放行单|Pilot authorization','首件试制记录|First build record','量产准备评审记录|Readiness report']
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
    to:model===2?thick+' mm':model===1?'A':(engineering.weldCase?.report||525)+' s'}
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
  const {strategy,lags}=state,small=i===1||!!state.source
  const parallel=strategy>0,support=strategy===2
  const rows=[]
  function add(id,duration,deps,stage,label=titles[id],output=outputs[id]){
    const before=rows.filter(r=>deps.includes(r.id))
    const wait=(lags[id]||0)+(id===6?((state.batch?2:0)+(state.capacityDelay||0)):0)
    const start=Math.max(0,...before.map(r=>r.end))+wait
    rows.push({id,wait,dept:departmentsPM[id],label,output,duration,deps,stage,start,end:start+duration,slack:0})
  }
  add(0,2,[],1,small?'供货规格核对|Supply spec':titles[0],small?'外购接口要求|Motor interface':outputs[0])
  add(1,support?2:3,[0],2,small?'试装方案|Test fit':titles[1],small?'安装基准与验收要求|Mounting and acceptance criteria':outputs[1])
  if(!small){
    add(2,2,[1],3)
    add(3,3,parallel?[1]:[1,2],3)
  }
  add(4,small?4:3,small&&!parallel?[1]:[0],2,small?'到货与齐套|Delivery and kits':titles[4],small?'供货规格与到货确认|Supply and delivery record':outputs[4])
  add(5,1,small?[1,4]:[2,3,4],4)
  add(6,3+(state.retests||0),[5],5)
  add(7,1,[6],6)
  const finish=rows.at(-1).end
  for(const r of [...rows].reverse()){
    const next=rows.filter(q=>q.deps.includes(r.id))
    r.slack=(next.length?Math.min(...next.map(q=>q.start-q.wait+q.slack)):finish)-r.end
    r.critical=r.slack===0
  }
  const due=programs[i].due,late=finish-due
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
  if(action==='budget'&&draft&&budgets.includes(data.cap)){
    const cap=data.cap
    return save({cap,strategy:plan.cost>cap?comparePM(i,{...s,cap})[0].strategy:s.strategy})
  }
  if(action==='strategy'&&draft&&strategyNames[data.id]&&budgets[data.id]<=s.cap)return save({strategy:data.id})
  if(action==='lag'&&draft&&plan.rows.some(r=>r.id===data.id)&&Number.isFinite(data.days))
    return save({lags:{...s.lags,[data.id]:Math.max(0,Math.min(6,Math.round(data.days)))}})
  if(action==='batch'&&draft&&[0,1].includes(data.id))return save({batch:data.id})
  if(action==='reset'&&draft)return save({lags:{},strategy:0,cap:3600,batch:0})
  if(action==='assign'&&draft)return save({phase:'assigned',evidence:[],input:data.input},'已分派验证任务|Checks assigned')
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
    return save({phase:'assigned',evidence:s.evidence.filter(id=>!affected.has(id)),revision:s.revision+1},
      '退回'+name[0]+'复核|Returned to '+name[1])
  }
  if(action==='replan'&&['assigned','review'].includes(s.phase))
    return save({phase:'draft',evidence:[],input:null,revision:s.revision+1},'重新协调，旧验证作废|Reopened, checks reset')
  if(action==='send'&&s.phase==='review'&&!plan.missing.length)return save({phase:'sent',approved:plan.finish},
    '模拟联合评审通过，试制单已发送|Simulated review passed and pilot issued')
  if(action==='accept'&&s.phase==='sent')return save({phase:'received'},'制造办公室签收|Plant receipt')
  if(action==='start'&&s.phase==='received')return save({phase:'trial'},'制造办公室派工|Plant dispatched')
  if(action==='report'&&s.phase==='trial'&&data.progress>=1){
    const failed=!!data.failed
    return save({phase:failed?'failed':'reported',deviation:failed?2:.4,actual:plan.finish},
      failed?'装配偏差 2 mm 超限，待复核|Fit 2 mm outside tolerance':'首件试制合格，等待复核 · 0.4 mm|First build passed · 0.4 mm')
  }
  if(action==='correct'&&s.phase==='failed')return save({phase:'assigned',evidence:s.evidence.filter(n=>n!==1&&n!==3&&n!==2),
    revision:s.revision+1,retests:(s.retests||0)+1},'返修复验增加 1 天|Rework adds one day')
  if(action==='close'&&s.phase==='reported')return save({phase:'closed'},'量产准备评审完成|Readiness review complete')
  return e
}
export const batchOf=(i,r)=>programs[i].lot+(r.batch?'-B':'-A')
