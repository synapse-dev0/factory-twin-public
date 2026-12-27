// Browsing a department and trying its settings never writes an engineering record.
// Resolve the same drawing for the list, desk, 3D scene and eventual signature.
import {models} from './engineeringBatch.js'
import {processFields,blankForNC} from './processPlan.js'
import {chooseJob,projectOf,taskKey,jobList,needed,done,dependencies,changeProject,signProject,studyProject} from './engineeringProjects.js'

export function teamQueue(e,model,k){
  const rows=jobList(model,e).map((_,i)=>projectOf(e,model,i)).filter(p=>needed(p).includes(k))
  const ready=[],pending=[],signed=[]
  for(const p of rows){
    if(done(p,k))signed.push(p)
    else if(dependencies(p,k).length)pending.push(p)
    else ready.push(p)
  }
  return {ready,pending,signed,rows:[...ready,...pending,...signed]}
}
// A job number is local to one machine. Only the department overview
// combines machines; the workbench BOM stays scoped to its current model.
export function processInbox(e,params,k=1){
  const queues=models.map((_,model)=>teamQueue(e,model,k))
  const actionable=queues.flatMap(q=>q.ready)
  const returned=actionable.filter(p=>p.returned===k)
  const ready=actionable.filter(p=>p.returned!==k)
  const pending=queues.flatMap(q=>q.pending),signed=queues.flatMap(q=>q.signed)
  const rows=[...returned,...ready,...pending,...signed]
  const records=new Map(rows.map(p=>{
    const project=studyProject(p,params)
    return [project.key,k===2?blankForNC(project):project]
  }))
  return {queue:{returned,ready,pending,signed,rows},records}
}

export function processPreview({queue,records},e,model,brief){
  if(records.has(brief))return records.get(brief)
  const work=queue.returned.length?queue.returned:queue.ready
  const local=projectOf(e,model)
  const preferred=work.find(p=>p.model===e.assignment?.model&&p.job===e.assignment?.job)
    ??work.find(p=>p.model===local.model)??work[0]
    ??queue.rows.find(p=>p.model===local.model&&p.job===local.job)
    ??queue.rows.find(p=>p.model===local.model)??queue.rows[0]
  return preferred&&records.get(taskKey(preferred.model,preferred.job))
}
export function teamJob(e,model,k,preferred){
  const {ready,rows}=teamQueue(e,model,k)
  return rows.find(p=>p.job===preferred)??ready[0]??rows.find(p=>p.job===projectOf(e,model).job)??rows[0]
}
const controls=[[],processFields,['reverse','rapid','nc'],['safe','parallel'],[]]
export function teamDraft(e,review,k){
  const {model,job,draft={}}=review
  let next=chooseJob(e,model,job)
  for(const key of controls[k]){
    if(!(key in draft))continue
    next=changeProject(next,{[key]:draft[key]})
  }
  return next
}
export function submitTeam(e,review,k,params){
  const original=projectOf(e,review.model,review.job)
  if(!needed(original).includes(k)||dependencies(original,k).length)return e
  const next=teamDraft(e,review,k)
  const signed=signProject(next,k,params)
  if(signed===next)return e
  return {...signed,assignment:{model:review.model,job:review.job}}
}
export function teamStudy(e,params,k,review){
  const model=review?.model??e.focus??0
  const selected=teamJob(e,model,k,review?.job)
  const choice={...review,model,job:selected?.job??projectOf(e,model).job}
  const r=studyProject(projectOf(teamDraft(e,choice,k)),params)
  if(k===1)r.draftBase=projectOf(e,model,choice.job).version
  if(k!==2||!r.row)return r
  const stock=blankForNC(r)
  return {...stock,segments:cutSegments(stock)}
}
export function portfolio(e,model){
  const {rows}=teamQueue(e,model,4)
  const issued=rows.filter(p=>done(p,4))
  const accepted=issued.filter(p=>{
    const item=e.inbox?.[taskKey(p.model,p.job)]
    return item?.version===p.version&&item.ack
  })
  return {total:rows.length,issued:issued.length,accepted:accepted.length,
    ready:rows.filter(p=>!done(p,4)&&!dependencies(p,4).length).length,
    returned:rows.filter(p=>p.returned!=null).length}
}
export const teamModes=[[],['route','fixture'],['program'],['robot','line'],['portfolio','review','forecast']]
export const teamTitles={
  route:'工艺路线|Process route',fixture:'工装试装|Fixture fit',program:'数控程序校验|NC verification',
  robot:'焊枪避让|Torch clearance',line:'产线出件间隔|Line cycles',portfolio:'项目进度|Portfolio',
  forecast:'交期预评估|Delivery forecast',review:'联合评审与发布|Review & release'
}
export const teamBooks=[null,
  ['工艺与工装工作台|Process & tooling workbench','毛坯到成品 · 加工余量与工装试装|Stock to finish · Allowances and fixturing'],
  ['套料编程工作台|Nesting & cutting workbench','跨单混排 · 切割编程 · 仿真校验|Mix orders · Program · Simulate'],
  ['自动化仿真工作台|Automation workbench','检查焊枪是否碰撞，比较产线出件间隔|Check torch clearance and compare station cycles'],
  ['项目管理工作台|Project management workbench','跟踪项目进度，核对评审资料与工厂签收|Track reviews, releases and plant receipts']
]
export function teamVerb(p,k){
  return [null,p.source===3?'核对加工要求|Check machining':p.source?'核对外协要求|Check subcontract':'确认工艺路线|Check process route',
    '校验切割程序|Verify toolpath','验证路径与耗时|Check path & cycles',done(p,4)?'查看发布记录|View release':'核对评审资料|Review package'][k]
}
export function jobName(r,tr){
  return tr(r.name)+(!r.model&&r.row&&!r.p.extraDrawing?' · '+tr(r.row.label):'')
}
// Length-weighted progress includes traverses. The cutter and the highlighted
// program row share this table, including after reversing the bore order.
export function cutSegments(r){
  let last,total=0
  const paths=[]
  const length=([x,y],[a,b])=>Math.hypot(a-x,b-y)
  const append=(points,hole)=>{
    const enter=total
    if(last)total+=length(last,points[0])
    const start=total
    for(let j=1;j<points.length;j++)total+=length(points[j-1],points[j])
    last=points.at(-1)
    paths.push({points,hole,enter,start,end:total})
  }
  for(const hole of r.holes){
    const [x,y,rad]=hole
    append(Array.from({length:65},(_,i)=>[x+rad*Math.cos(i*Math.PI/32),y-rad*Math.sin(i*Math.PI/32)]),hole)
  }
  if(r.outline.length)append([...r.outline,r.outline[0]])
  return paths.map(({start,end,enter,...entry},i)=>({...entry,start:start/total,end:end/total,enter:enter/total,
    seek:(start+end)/(2*total),code:'N'+String((i+1)*10).padStart(3,'0')}))
}
export const cuttingStep=(segments,u)=>segments.findIndex((seg,i)=>u<seg.end||i===segments.length-1)
export const torchLift=(safe,u)=>safe?.34*Math.max(0,Math.min(1,(.23-Math.abs(u-.5))/.15)):0
export const stationOf=(r,id)=>r.cycle[id]?id:r.bottleneck
