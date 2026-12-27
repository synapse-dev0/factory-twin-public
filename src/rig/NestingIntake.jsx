import {NestSources} from './NestSources'
import {orders,restockOrders,locked,jobsFor,batchId} from './batchOrders'
import {waitingFor,signed} from './engineeringFlow'
import {partCount} from './plateNesting'
import {models} from './engineeringBatch'
import {done,taskKey} from './engineeringProjects'
import {TrialList} from './TrialHandoff'
import {outdated} from './trialRequests'
import {cutConflict} from './cutFlow'
import {StockGroups} from './StockGroups'
import React from 'react'
import {IconChevronRight,IconCheck} from '@tabler/icons-react'
import {chooseStock,packetName} from './mixedCut'
import './nestingIntake.css'

function OrderList({ctx,selection,navigate}){
  const {tr,set,s,engineering:{cutting:state},cutRequest:request}=ctx
  const issued=!!state?.layout
  const {id}=request
  const {selected,issue,qty,group}=selection
  const conflict=issued&&!state.started&&cutConflict(ctx.engineering,request)
  const {lines}=group||{lines:[]}
  const all=selected.length===lines.length
  const choose=(items,g=group)=>set({cutOffice:null,cutChoice:chooseStock(id,s.cutChoice,g,items?.map(l=>l.unit))})
  const caption=state?.closed?'已登记|Reported':state?.started?'切割中|Cutting':issued?'待派工|Awaiting dispatch':state||lines.some(l=>l.accepted)?'待套料|Ready to nest':'示例工单|Sample orders'
  return <div className="rdDepartment rdTaskList niOrders">
    <h3>{tr('下料工单|Cut orders')}<code>{issued?packetName(state):id}</code><small>{tr(caption)}</small>
      <button className="niOffice" onClick={()=>navigate(5,true)} aria-label={tr('前往 制造办公室|Go to Plant office')}>
        {tr('制造办公室|Plant office')}<IconChevronRight/>
      </button>
    </h3>
    {conflict&&<p className="ncWarn">{conflict[0].part.id} · {tr(conflict[1])}</p>}
    {!issued&&!!lines.length&&<>
      <p>{tr('勾选同材同厚的工单，从上方工作台开始排样。|Select compatible orders and open the workbench above.')}</p>
      <StockGroups {...{tr,selection}} onSelect={g=>choose(null,g)}/>
    </>}
    {!lines.length&&<p>{tr('暂无待排工单|No outstanding orders')}</p>}
    <div className="rdTasks" role="group" aria-label={tr('下料工单|Cut orders')}>
      {lines.map(l=>{
        const checked=selected.includes(l)
        const toggle=()=>choose(checked?selected.filter(a=>a!==l):[...selected,l])
        return <div className="rdTaskRow" key={l.unit}>
          <button type="button" role="checkbox" aria-checked={checked} disabled={issued}
            className="rdTaskButton niOrder" onClick={toggle}>
            {!issued&&<i aria-hidden="true">{checked&&<IconCheck/>}</i>}
            <span><strong><code>{l.order}</code> {tr(models[l.file.model])} · {tr(l.part.label)}　× {l.qty}</strong>{' '}
              <small>{l.replenish&&tr('补件|Replenishment')+' · '}{l.repair?tr('紧急补切|Urgent re-cut')+' · ':l.accepted?tr('已签收|Accepted')+' · ':tr('示例|Sample')+' · '}{l.part.id} · R{String(l.version).padStart(2,'0')} · {l.part.material} · {l.row?.dims[2]??'—'} mm</small></span>
            <b>{tr('需料日|Need by')} {l.need}</b>
          </button>
        </div>
      })}
    </div>
    <div className="niTotal">
      <span>{tr(issued?'已提交|Submitted':'已选|Selected')} <b>{selected.length}</b> {tr('单|orders')} · <b>{qty}</b> {tr('件|pcs')}</span>
      {issued?<span>{tr('整板进度登记|Sheets reported')}　{state.booked.length} / {state.layout.boards.length}</span>:
        <button disabled={!lines.length} onClick={()=>choose(all?[]:lines)}>{tr(all?'取消全选|Clear all':'全选|Select all')}</button>}
    </div>
    {!issued&&!issue&&!all&&<p role="status">{tr('未选工单保留到下一批。|Unselected orders remain for the next batch.')}</p>}
    {!!state?.remaining?.length&&<p>{tr('待下批套料|Awaiting next batch')} · {state.remaining.map(l=>l.order).join(' / ')}</p>}
    {issued&&<button className="prBack" onClick={()=>navigate(5,true)}>
      {tr(state.closed?'查看进度记录|View sheet reports':state.started?'查看下料进度|View cutting progress':'前往制造办公室派工|Dispatch at the plant office')}<IconChevronRight/>
    </button>}
  </div>
}
function PilotOrders({ctx,fill,update}){
  const {tr,engineering:e}=ctx
  const fixed=locked(e),pending=waitingFor(e,2).length>0
  return <div className="rdDepartment rdTaskList niOrders">
    <h3>{tr('三机型联合试制|Three-model pilot')}<code>{batchId}</code><small>Q355B · 16 mm</small></h3>
    <p>{tr('三款机型各需一对履带梁。可勾选同材同厚的补库单一起排样。|Each product needs a pair of track frames. Add compatible replenishment jobs to the same nest.')}</p>
    <div className="rdTasks">{orders.map(o=><div key={o.id} className="niPilotLine">
      <code>{o.id}</code><span>{tr(o.name)}</span><small>{tr('左右梁 · 8 件|L/R · 8 pcs')}</small>
    </div>)}</div>
    <h3>{tr('可合并的补库单|Compatible stock orders')}<small>{tr('制造办公室|Plant office')}</small></h3>
    <div className="rdTasks">{restockOrders.map(o=>{
      const bit=1<<(o.i-3),checked=!!(fill&bit)
      return <div className="rdTaskRow" key={o.id}>
        <button type="button" className="rdTaskButton niOrder" role="checkbox" aria-checked={checked} disabled={fixed}
          onClick={()=>update({review:{pilot:true,fill:fill^bit}})}>
          <i aria-hidden="true">{checked&&<IconCheck/>}</i>
          <span><strong><code>{o.id}</code>{tr(o.name)}</strong><small>{o.parts.map(a=>tr(a)).join(' · ')}</small></span>
          <b>{tr('8 件|8 pcs')}</b>
        </button>
      </div>
    })}</div>
    <div className="niTotal"><span>{tr('已选|Selected')} <b>{jobsFor(fill).length}</b> {tr('单|orders')} · <b>{partCount(fill)}</b> {tr('件|pcs')}</span></div>
    <p>{tr(pending?'可先模拟排样。设计清单签发、工艺卡发布后才能提交切割程序。|Trial nesting is open. Release the BOM and routing before submitting NC.':
      signed(e,2)?'已提交切割程序，可查看后续工序。|NC submitted. Review downstream steps.':'工艺已发布，可在仿真校验后提交切割程序。|Routing issued. Verify the simulation before submitting NC.')}</p>
    <button className="prBack" onClick={()=>ctx.openOrders(2)}>{tr('查看试制流程与交付状态|View pilot workflow and deliverables')}<IconChevronRight/></button>
  </div>
}
export function NestingIntake({ctx,teamData,update,navigate,group,changes,samples,trials}){
  const {tr}=ctx
  const {queue,selection}=teamData
  const tickets=ctx.engineering.trials||[]
  const requests=tickets.filter(t=>!t.report&&!outdated(t,ctx.engineering,ctx.s.p))
  const ready=queue.ready.length+queue.returned.length
  const drawings=queue.pending.filter(p=>done(p,0))
  const pending=rows=>rows.filter(p=>!done(p,0))
  const {pilotInbox,pilotFill}=teamData
  const switchSource=id=>update({review:id==='pilot'?{pilot:true}:id==='drawing'?{drawings:true}:null,listTop:0})
  const state=ctx.engineering.cutting
  const recuts=(state?.remaining||[]).filter(l=>l.repair)
  const completed=tickets.filter(t=>t.report&&!outdated(t,ctx.engineering,ctx.s.p))
  const drawingHint=tr('研发与工艺|Engineering')+' · '+(requests.length?requests.length+' '+tr('项排样申请|trial requests'):ready?ready+' '+tr('项待处理|pending'):tickets.length?tickets.length+' '+tr('份排样记录|trial records'):queue.rows.length+' '+tr(samples.length===queue.rows.length&&!drawings.length?'张示例图纸|samples':'张图纸|drawings'))
  return <>
    <IntakeSteps ctx={ctx} update={update} tr={tr} trials={trials} pilot={pilotInbox}/>
    <h3 className="ncTaskHeading">{tr('任务清单|Assignments')}<small>{tr('选择任务后进入上方工作台|Select a task, then open the workbench')}</small></h3>
    {recuts.length>0&&<button className="mixLink ncWarn" onClick={()=>navigate(5,true)}>{tr('切割异常 · 待补切|Rejected · Re-cut pending')} {recuts.length} · {tr('前往制造办公室|Plant office')}<IconChevronRight/></button>}
    <NestSources ctx={ctx} source={pilotInbox?'pilot':trials?'drawing':'orders'}
      sources={{selection,pilotFill,switchSource}} inbox drawingHint={drawingHint}/>
    {pilotInbox?<PilotOrders ctx={ctx} fill={pilotFill} update={update}/>:
      !trials?<OrderList {...{ctx,selection,navigate}}/>:
      <section className="rdTaskList niTrials">
        <TrialList {...{ctx,update}}/>
        {tickets.length>0&&<h4>{tr('图纸库与项目校验|Drawing library and project checks')}</h4>}
        <div className="rdHandoff">
          <span>{tr('产品研发部供图 · 工艺工装部确认下料要求|R&D drawings · Process & Tooling requirements')}</span>
          <button onClick={()=>navigate(4)}>{tr('项目管理部|Project Management')}<IconChevronRight/></button>
        </div>
        <p>{tr('无需工单，选一张图纸即可模拟排样。工艺确认后可提交校验结果，模拟排样不会派工。|Trial any drawing without a work order. Once the process is approved, submit results for review only.')}</p>
        {!!queue.returned.length&&group('退回修订|Returned for revision',queue.returned)}
        {!!queue.ready.length&&group('工艺已确认 · 待校验|Process approved · Verify program',queue.ready)}
        {!!drawings.length&&group('研发已签发 · 可提前模拟排样|Issued by R&D · Early trial',drawings)}
        {!!pending(changes).length&&group('设计变更 · 待签发|Design changes · Awaiting release',pending(changes))}
        {!!pending(samples).length&&group('示例图纸|Sample drawings',pending(samples))}
        {!!queue.signed.length&&group('已校验|Verified',queue.signed)}
      </section>}
    <details className="ncArchive"><summary>{tr('交付与反馈|Delivery history')} · {completed.length+queue.signed.length+(ctx.engineering.cutHistory?.length||0)+Number(!!state?.layout)}</summary>
      {completed.map(t=><button key={t.id} onClick={()=>update({review:{trialId:t.id,brief:t.id}})}>{t.id}　{t.study.part.id} · {tr(t.reviewed?'申请部门已阅|Reviewed by requester':t.from?'已反馈工艺工装部|Returned to Process':'已反馈产品研发部|Returned to R&D')}</button>)}
      {queue.signed.map(p=><button key={p.model+'-'+p.job} onClick={()=>navigate(4)}>{teamData.records.get(taskKey(p.model,p.job))?.part?.id+' · R'+p.version} · {tr('已校验 · 项目评审|Verified · Project review')}</button>)}
      {[state,...(ctx.engineering.cutHistory||[]).slice().reverse()].filter(c=>c?.layout).map(c=><button key={c.request.id} onClick={()=>c.started?ctx.followOrder(c.request.lines[0].repair?.id||packetName(c)+'/'+c.request.lines[0].order):navigate(5,true)}>
        {packetName(c)} · {tr(c.closed?'进度已登记|Reported':c.started?'执行中|Cutting':'待派工|Pending dispatch')} {c.booked.length}/{c.layout.boards.length}
        {!!c.rejects?.length&&' · '+tr('报废|Scrap')+' '+c.rejects.length}</button>)}
      <p>{tr('排样结果反馈给申请部门，程序验证结果交项目评审，生产任务由工厂派工。|Return trials to requesters, checks to project review and production to the plant.')}</p>
    </details>
  </>
}

function IntakeSteps({tr,trials,pilot,ctx,update}){
  const step=ctx.s.lab.ncStep,select=ncStep=>update({ncStep})
  const names=['需求接收|Intake','排样寻优|Nest','切割编程|Program','仿真校验|Verify','成果交付|Deliver']
  const brief=[
    trials?'核对申请人、图号和版次，区分设计轮廓与工艺预孔。|Check requester, revision and nominal or pilot bores.':
      pilot?'试制清单来自项目，补库需求来自制造办公室。|Project frames and plant stock orders.':'按需料日、工艺版本和库存选取可混排的自制板件。|Group in-house blanks by need date, release and stock.',
    '比较候选排法，核对板边余量、零件间距和钢板轧制方向。|Compare candidates, margins, spacing and grain.',
    '先孔后外形，设置切入位置、割缝和加工顺序。|Set entry, kerf and sequence. Cut bores first.',
    '定位越界、重复、漏切和工艺限制，检查模拟刀路。|Check simulated paths, limits, duplicates and missing cuts.',
    trials?'排样结果反馈给申请部门，正式程序的验证结果交项目评审。|Return trials to requesters and verified programs to review.':
      pilot?'核对设计和工艺签发状态，提交试制程序。|Check BOM and process release before submitting pilot NC.':'制造办公室派工后按钢板登记进度，异常件单独补切。|The office dispatches. Report each sheet and re-cut individual rejects.'
  ]
  return <div className="ncSteps">
    <div>{names.map((name,i)=><button key={i} aria-pressed={step===i} onClick={()=>select(step===i?null:i)}>{tr(name)}</button>)}</div>
    {step!=null&&<p>{tr(brief[step])}</p>}
  </div>
}
