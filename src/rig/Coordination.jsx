import {OrderDispatch,FloorStatus} from './ShopDispatch'
import {FlowEntry,ExceptionTasks} from './FactoryLink'
import {OfficeLink} from './EngineeringFloor'
import {PlantInbox} from './EngineeringExchange'
import {PilotInbox} from './ProjectHub'
import React from 'react'
import {IconChevronLeft,IconTimeline,IconArrowUpRight,IconArrowRight,IconCheck,IconChevronRight,IconAlertTriangle,IconStack2,IconCalendarTime,IconAdjustments,IconUsers,IconTool,IconTruck,IconChecklist,IconCircleCheck} from '@tabler/icons-react'
import {CutOffice,CutStatus} from './ShopCut'
import {WeldOffice,AutomationOffice} from './PlantWeld'
import {WorkbenchLink} from './DepartmentControls'
import {Field} from './Desk'
import {parts,stages,WHOLE} from './simulation'
import {dateOf,codeOf,lotInfo} from './horizon'
import {desks,issues,phases,conference,reportExecution,comparison,seriesLabels,delta,metrics,counts,incidentOverview} from './coordination'
import './coordination.css'

const icons=[IconStack2,IconCalendarTime,IconAdjustments,IconUsers]
const triggers=[IconTool,IconTruck,IconChecklist]
const nums=n=>String(n).padStart(2,'0')
const qty=(n,tr)=>n+tr(' 台| units')
const dayName=(d,tr)=>d&&d<=7?dateOf(d):tr('超出七日|Beyond 7 d')
function Link({title,detail,onClick,icon:Icon=IconArrowRight}){
  return <button className="coordLink" onClick={onClick}><span>{title}</span><code>{detail}</code><Icon/></button>
}
export function TableEntry({ctx}){
  const {s,openDesk,tr}=ctx,m=s.meeting
  return <button className={'coordEntry'+(m?' active':'')} onClick={()=>openDesk(3)}>
    <IconUsers/><span><b>{tr(desks[3])}</b>
    <small>{m?tr(issues[m.id].name)+' · '+tr(phases[m.phase]):tr('中央会议桌 · 停机、缺料与质量演练|Briefing table · downtime, supply & quality')}</small></span><IconChevronRight/>
  </button>
}
export function OfficeMenu({ctx}){
  const {s,openDesk,tr,engineering:e}=ctx,{week:w,meeting:m}=s
  const day=w.days[s.day-1]??w.days[0],kits=w.days.at(-1).kits
  const promise=s.receiptSignal||w.promise
  const jobs=Object.values(s.floorOrders||{})
  const held=jobs.filter(j=>j.blocked||j.recheck).length
  const baseline=m?.observed?m.choices[m.choice].week:s.appliedWeek
  const report=s.reported&&(m?.observed||jobs.length)?
    tr('按期签收 · 目标 / 回报后预测|On time · target / forecast')+' '+baseline.promise.received+' / '+s.reported.received:''
  const handoff=e?.release&&!e.applied||Object.values(e?.inbox||{}).some(doc=>!doc.ack)
  const rows=[
    [tr('零件备齐|Parts ready')+' '+kits+' / '+w.total,codeOf(s.unit)+(parts[s.selected]?' · '+tr(parts[s.selected]):'')+' · '+tr('批次追溯与备料|Lots & supply')],
    [tr('预计完工|Output')+' '+w.output+'　'+tr('按期签收|On time')+' '+promise.received,
      tr('多订单合并排产 · 下料工单 · 产量时间轴|Mixed orders · Cutting · Output timeline'),
      handoff?tr('研发交接待处理|Engineering handoff pending'):promise.gap?tr('最早延期订单|First at risk')+' · '+codeOf(promise.first):''],
    [dateOf(day.d)+' · '+tr('最高负荷|Peak load')+' '+Math.max(...day.loadPct)+'%',
      tr('工单派工与登记 · 班组与运力 · 样机试制|Dispatch · Resources · Pilots')],
    [held?held+tr(' 单待处置| held'):m?tr(phases[m.phase]):tr('中央会议桌|Briefing table'),
      m?tr(issues[m.id].name):tr('异常会商 · 返修复验 · 焊接改善|Incidents · Retests · Weld improvement'),report]
  ]
  return <>
    <div className="plantMission"><span>{tr('七日生产协调|Weekly coordination')} · {qty(w.total,tr)}</span>
      <b className={s.changed?'trial':''}>{tr(s.changed?'模拟排产|Trial plan':'当前排产|Active plan')}</b></div>
    <div className="coordMenu">{rows.map(([status,detail,alert],i)=>{
      const Icon=icons[i]
      return <button key={i} onClick={()=>openDesk(i)}>
        <Icon/><span><b>{tr(desks[i])}</b><strong>{status}</strong><small>{detail}</small>
          {alert&&<em>{alert}</em>}</span><IconChevronRight/>
      </button>
    })}</div>
  </>
}
export function OfficeNavigation({ctx}){
  const {s,tr,openDesk}=ctx
  const sub=s.officeTask,impact=sub==='impact'
  const label=sub?'返回|Back to ': '返回办公室全景|Back to office overview'
  return <div className="coordNav">
    <button onClick={()=>openDesk(impact?3:sub?s.officeDesk:-1)}><IconChevronLeft/>{tr(label)}{sub?tr(desks[impact?3:s.officeDesk]):''}</button>
    <span className={s.changed?'trial':''}>{impact?tr('异常推演|Incident'):sub?tr('工程协作|Engineering'):s.officeDesk===3?tr('模拟演练|Simulation'):tr(s.changed?'模拟中 · 未应用|Trial · not applied':'当前排产|Active plan')}</span>
  </div>
}
function Summary({items}){
  return <div className="coordStats">{items.map(([label,value,alert])=>
    <span key={label} className={alert?'atRisk':''}><small>{label}</small><strong>{value}</strong></span>)}</div>
}
function Tool({icon,name,description,onClick}){
  return <div className="prTools"><WorkbenchLink icon={icon} name={name} description={description} onClick={onClick}/></div>
}
function Section({title,hint}){
  return <h3 className="coordSection">{title}{hint&&<small>{hint}</small>}</h3>
}
function TrialDiff({ctx}){
  const {s,tr}=ctx
  const pairs=[
    ['订单量|Orders',s.appliedWeek.total,s.week.total],
    ['焊接班组|Weld teams',s.appliedWeek.teams,s.week.teams],
    ['配送车辆|AGVs',s.appliedWeek.vehicles,s.week.vehicles],
    ['供方延迟（天）|Supply delay (days)',s.appliedOption.late,s.option.late],
    ['提前备料|Advance supply',s.appliedOption.early,s.option.early],
    ['停机时间（分钟）|Downtime (min)',s.applied.frameStop,s.p.frameStop]
  ].filter(([,a,b])=>a!==b)
  if(!pairs.length)pairs.push(['按期签收|On-time receipts',s.appliedWeek.promise.received,s.week.promise.received])
  return <div className="coordNote">{tr('当前 → 模拟|Active → trial')}　{pairs.map(([name,a,b],i)=>
    <span key={name}>{i>0?'　':''}{tr(name)} {a} → {b}</span>)}</div>
}
function Materials({ctx}){
  const {s,tr,set,trace,material,openDesk}=ctx,{unit,option}=s
  const impact=s.officeTask==='impact'&&s.meeting
  const w=impact?impact.disrupted:s.week
  const end=w.days.at(-1)
  const lots=parts.map((name,j)=>({...lotInfo(w,unit,j,7),name,qty:end.available[j]}))
  const missing=lots.filter(x=>x.risk)
  const due=Math.max(...lots.map(x=>x.ready))
  const pick=unit=>set({unit,trialUnit:null})
  const job=s.floorOrders?.[unit],held=job?.blocked||job?.recheck
  const source=missing.find(x=>x.part===7&&option.late)?.part??missing[0]?.part
  const waiting=source===4&&unit<=end.cut&&unit>end.welded&&!held&&!impact
  const addTeam=()=>set({option:{...option,extra:option.extra+1}})
  const drive=option.late>0||option.early||source===7
  const alert=held||source===7||source===6&&s.p.frameStop>0
  const target=held?job.blocked?3:2:alert?3:2
  const change=patch=>set({option:{...option,...patch}})
  return <>
    <Summary items={[[tr('七日需求|Demand'),w.total],[tr('预计备齐|Parts ready'),end.kits],[tr('缺件|Short'),w.total-end.kits,end.kits<w.total]]}/>
    {impact?<div className="jobAlert">
      <b>{codeOf(unit)} · {tr(issues[impact.id].name)}</b>
      <p>{tr('预计备齐 · 原计划 / 异常后|Parts ready · baseline / incident')}　{dayName(Math.max(...parts.map((_,j)=>lotInfo(impact.before,unit,j,7).ready)),tr)} / {dayName(due,tr)}</p>
      <button onClick={()=>openDesk(3)}>{tr('返回会商比选方案|Compare responses')}<IconChevronRight/></button>
    </div>:<Tool icon={IconStack2} name={tr('整机备料追踪|Trace all assemblies')}
      description={codeOf(unit)+' · '+(missing.length?tr('待补总成 |Missing assemblies ')+missing.length:tr('预计备齐 |Ready ')+dayName(due,tr))}
      onClick={()=>{trace(WHOLE);set({day:7})}}/>}
    {!impact&&<button className="coordLink" onClick={()=>openDesk(target)}>
      {tr(held?'工序异常 · 核对处置|Check operation hold':source===7?'动力头待补 · 协调到货|Drive missing · review delivery':source===4?'中桅杆待补 · 核对焊接负荷|Mast pending · check welding':source===6?alert?'滑轮架待补 · 协调复机|Frame pending · review outage':'滑轮架待补 · 核对停机时间|Frame pending · check outage':'转现场调度|Open dispatch')}
      <code>{job?job.reports.length+'/6':codeOf(unit)}</code><IconChevronRight/></button>}
    {waiting&&<div className="jobAlert">
      <b>{tr('第 7 天仍积压待焊|Day-7 weld backlog')} · {end.waiting} {tr('套|kits')}</b>
      <p>{codeOf(unit)} · {tr('已排入下料，焊接产能不足。|Cutting planned. Welding capacity is short.')}</p>
      {w.teams<4&&<button onClick={addTeam}>{tr('模拟增派一个焊接班组|Try one extra weld team')}<IconChevronRight/></button>}
    </div>}
    <Section title={tr('按工单核对物料|Check materials by order')} hint={tr(impact?'异常后预测|Incident forecast':'点击总成追溯批次|Select a row to trace')}/>
    <div className="coordPicker">
      <button disabled={unit<=1} onClick={()=>pick(unit-1)} aria-label={tr('上一台|Previous unit')}><IconChevronLeft/></button>
      <select value={unit} aria-label={tr('选择整机工单|Select unit order')} onChange={e=>pick(+e.target.value)}>
        {Array.from({length:w.total},(_,i)=><option key={i} value={i+1}>{codeOf(i+1)}</option>)}
      </select>
      <button disabled={unit>=w.total} onClick={()=>pick(unit+1)} aria-label={tr('下一台|Next unit')}><IconChevronRight/></button>
      <button disabled={!w.gap} onClick={()=>pick(w.firstRisk)}>{tr('首台未完工|First unfinished')}</button>
    </div>
    <div className="coordColumns"><span>{tr('总成|Assembly')}</span><span>{tr('批次可用|In batch')}</span><span>{tr('本台就绪日|Ready date')}</span></div>
    <div className="coordLots">{[...lots].sort((a,b)=>Number(b.risk)-Number(a.risk)).map(x=><button key={x.part} disabled={!!impact} className={x.risk?'late':''} onClick={()=>{trace(x.part);set({day:7})}}>
      <i/><span>{tr(x.name)}</span><code>{x.qty}</code><code>{x.risk?tr('待补|Short'):dateOf(x.ready)}</code><IconChevronRight/>
    </button>)}</div>
    {!impact&&<>
    <details className="supplyTrial" key={unit} open={drive||!missing.length}>
    <summary>{tr('动力头到货与备料模拟|Drive supply scenario')}</summary>
    <Field caption={tr('供方延迟|Supplier delay')} min={0} max={7} unit={tr('天|d')} p={option} field="late" edit={change}/>
    <button className="coordToggle" aria-pressed={!!option.early} onClick={()=>change({early:option.early?0:1})}>
      <IconCheck/>{tr('提前备料并催交动力头|Advance supply & expedite drives')}</button>
    <p className="coordNote">{tr('启用后每日最多供料 14 套，动力头延迟最多缩短一天。|Scenario allows 14 kits per day and shortens drive delay by one day.')}</p>
    </details>
    {s.stock?.pending?.map(v=><Link key={v.piece} title={tr('待工位收料|Station receipt due')} detail={v.piece} onClick={()=>ctx.showTrip(v)}/>)}
    <Link title={tr('零件追踪与进度登记|Part trace & log')} onClick={()=>material(missing[0]?.part??(s.selected<0?4:s.selected))}/>
    </>}
  </>
}
function Planning({ctx}){
  const {s,tr,set,go,receipts}=ctx,{week:w,option:o,appliedWeek}=s
  const focus=w.days[s.day-1]??w.days[0]
  const peak=Math.max(1,...w.days.map(d=>Math.max(d.done,appliedWeek.days[d.d-1].done)))
  const change=({order})=>{
    const selected=s.trialUnit??s.unit
    set({option:{...o,order},trialUnit:selected>order?selected:null,unit:Math.min(selected,order)})
  }
  const promise=s.receiptSignal||w.promise
  return <>
    <Summary items={[[tr('七日订单|Orders'),w.total],[tr('按期签收|On time'),promise.received],[tr('可能延期|At risk'),promise.gap,promise.gap>0]]}/>
    <Tool icon={IconCalendarTime} name={tr('七日滚动预测与方案对比|Weekly scenarios')}
      description={tr('比较供料、班组与运输方案对签收的影响|Compare supply, staffing and shipping options')} onClick={()=>go(2,3)}/>
    <button className="officeTimeline" onClick={()=>{go(0);set({rail:true,fold:false})}}>
      <IconTimeline/><span><b>{tr('产量时间轴 · 全厂按日演进|Output timeline · Daily plant view')}</b>
      <small>{tr('在厂区鸟瞰中对比历史实绩和未来七日预测|Compare history and the seven-day forecast on site')}</small></span><IconArrowUpRight/>
    </button>
    <FloorStatus ctx={ctx}/>
    {s.changed&&<TrialDiff ctx={ctx}/>}
    <Section title={tr('模拟排产|Schedule simulation')} hint={tr('预计完工 |Projected output ')+qty(w.output,tr)}/>
    <Field caption={tr('七日订单量|Weekly order')} min={28} max={98} p={o} field="order" unit={tr('台|units')} edit={change}/>
    <div className="coordCaption">{tr(s.changed?'每日完工对比（台）|Daily comparison':'每日预计完工（台）|Daily output')}
      {s.changed?<span className="coordLegend"><i/>{tr('当前|Active')}<i/>{tr('模拟|Trial')}</span>:<span>{tr('选日期看累计进度|Select a day for totals')}</span>}
    </div>
    <div className="coordWeek">{w.days.map((day,i)=>{
      const base=appliedWeek.days[i].done
      return <button key={i} aria-pressed={focus===day} onClick={()=>set({day:i+1})}>
        <code>{dateOf(i+1)}</code><span>{s.changed&&<i style={{width:base*100/peak+'%'}}/>}<b style={{width:day.done*100/peak+'%'}}/></span>
        <code>{s.changed?base+' / ':''}{day.done}</code>
      </button>
    })}</div>
    <div className="coordNote">
      {dateOf(focus.d)+' · '+tr('计划累计完工|Planned output')+' '+focus.assembled+'　'+tr('发运|Shipped')+' '+focus.shipped+'　'+tr('签收|Received')+' '+focus.received}
    </div>
    <Link title={tr('查看当日调度|Open daily dispatch')} detail={dateOf(focus.d)} onClick={()=>ctx.openDesk(2)}/>
    <Section title={tr('可能延期分布|Delay breakdown')} hint={qty(promise.gap,tr)}/>
    <div className="coordSplit">{['未完工|In shop','待发运|In yard','在途|In transit'].map((x,i)=>
      <span key={x}>{tr(x)}<b>{[promise.shop,promise.yard,promise.road][i]}</b></span>)}</div>
    <Link title={tr(promise.first?'最早延期订单|First late order':'查看签收计划|Review receipts')} detail={promise.first?codeOf(promise.first):''} onClick={()=>promise.gap!==w.promise.gap?ctx.openDesk(3):receipts()}/>
  </>
}
function Dispatch({ctx}){
  const {s,tr,set,go,edit}=ctx,{week:w}=s
  const day=w.days[s.day-1]??w.days[0]
  const study=i=>{go(2,1);set({shiftFocus:true,study:i,day:day.d})}
  const update=patch=>{
    // Manual sliders represent total resources, including the weekly uplift.
    const teams='teams' in patch
    edit(patch)
    set(d=>({option:{...d.option,[teams?'extra':'vehicle']:0}}))
  }
  return <>
    <Summary items={[[tr('单班产能|Shift output'),qty(s.sim.output,tr)],[tr('当日完工|Daily output'),qty(day.done,tr)],[tr('最高负荷|Peak load'),Math.max(...day.loadPct)+'%',day.loadPct.some(v=>v>=95)]]}/>
    <Tool icon={IconAdjustments} name={tr('单日排产与工位调度|Shift dispatch')}
      description={dateOf(day.d)+' · '+tr('查看六道工序的设备与工位分配|Review assignments across six operations')} onClick={()=>study(day.loadPct.indexOf(Math.max(...day.loadPct)))}/>
    <OrderDispatch ctx={ctx}/>
    <FloorStatus ctx={ctx}/>
    <Section title={tr('班组与运力模拟|Resources')} hint={tr('调整后查看负荷变化|Preview load changes')}/>
    <div className="coordPair">
      <Field caption={tr('焊接班组|Weld teams')} min={1} max={4} p={w} field="teams" edit={update}/>
      <Field caption={tr('配送车辆|AGVs')} min={1} max={4} p={{fleet:w.vehicles}} field="fleet" edit={update}/>
    </div>
    <Section title={tr('六道工序负荷|Operation load')} hint={tr('高负荷 ≥ 95%|High load ≥ 95%')}/>
    <div className="coordDates">{w.days.map(d=><button key={d.d} aria-pressed={day===d} onClick={()=>set({day:d.d})}>{dateOf(d.d)}</button>)}</div>
    <div className="coordLoad">{stages.map((name,i)=>{
      const v=day.loadPct[i]
      return <button key={name} aria-label={tr(name)+tr(' · 查看当日负荷| · View daily load')} className={v>=95?'late':''} onClick={()=>study(i)}>
        <span>{tr(name)}</span><i><b style={{width:Math.min(v,100)+'%'}}/></i><code>{v}%</code><IconChevronRight/>
      </button>
    })}</div>
    <div className="coordCaption">{tr('滑轮架底座支线|Sheave base line')}<span>{tr('每班|Per shift')}</span></div>
    <Field caption={tr('停机时间|Downtime')} field="frameStop" min={0} max={450} step={30} unit="min" p={s.p} edit={edit}/>
    <Link title={tr('产线与备料进度|Line & parts')} detail={tr('滑轮架|Sheave frame')} onClick={()=>ctx.openLine('SF')}/>
    <Link title={tr('现场进度登记与追踪|Shop log & trace')} detail={codeOf(s.unit)} onClick={()=>ctx.material(s.selected<0?6:s.selected)}/>
  </>
}
function TableComparison({s,tr}){
  const [a,b]=comparison(s).map(counts),[left,right]=seriesLabels(s)
  return <div className="coordMatrix">
    <div><span>{tr('七日累计（台）|7 days · units')}</span><span>{tr(left)}</span><span>{tr(right)}</span><span>{tr('变化|Diff')}</span></div>
    {metrics.map((t,i)=><div key={t}><span>{tr(t)}</span><code>{a[i]}</code><code>{b[i]}</code>
      <code className={b[i]<a[i]?'fall':b[i]>a[i]?'gain':''}>{delta(b[i]-a[i])}</code></div>)}
  </div>
}
function Briefing({ctx}){
  const {s,tr,set,openDesk}=ctx,m=s.meeting
  if(!m&&s.changed)return <div className="jobAlert">
    <b>{tr('有未应用的模拟排产|Unapplied simulation')}</b>
    <TrialDiff ctx={ctx}/>
    <p>{tr('会商以正式排产为准。请先核对调整，或撤销调整再会商。|Review or discard the draft before starting a response.')}</p>
    <button onClick={()=>openDesk(1)}>{tr('返回计划核对模拟|Review simulation')}<IconChevronRight/></button>
    <button onClick={ctx.restore}>{tr('撤销调整并继续会商|Discard trial and continue')}</button>
  </div>
  if(!m){
    const ov=incidentOverview(s)
    return <>
      <Summary items={[[tr('现场拦截|Shop holds'),ov.holds,ov.holds>0],[tr('演练预案|Scenarios'),ov.cases.length],[tr('工程改善|Engineering'),ov.weldPending?1:0,ov.weldPending]]}/>
      <Section title={tr('选择异常进行会商|Choose an incident')} hint={tr('中央会议桌|Briefing table')}/>
      <p className="coordNote">{tr('点击议题后，桌面将升起异常前后的七日对比。方案下达前，排产不变。|Select a case to raise the 7-day comparison on the table. The active plan stays intact until issue.')}</p>
      <div className="coordCases">{ov.cases.map((c)=>{
        const Icon=triggers[c.id],impact=tr(`完工 -${c.builtLoss} · 签收 -${c.receiptLoss}|Built -${c.builtLoss} · On time -${c.receiptLoss}`)
        return <button key={c.id} onClick={()=>set({meeting:conference(s,c.id,c.value)})}><Icon/><span>
          <b>{tr(c.event.name)}</b><small>{tr(c.event.field)} +{c.value} {tr(c.event.unit)} · {impact}</small>
        </span><IconChevronRight/></button>
      })}</div>
    </>
  }
  const event=issues[m.id],plan=m.choices[m.choice],stage=m.phase
  const change=patch=>set({meeting:{...m,...patch}})
  const owners=[event.team,event.partner]
  return <>
    <div className="coordSteps">{phases.map((phase,i)=><span key={i} className={i===stage?'now':i<stage?'past':''}>
      {i<stage?<IconCheck/>:nums(i+1)} {tr(phase)}</span>)}</div>
    <div className="coordKicker"><IconAlertTriangle/>{tr(event.name)}<small>{tr(owners[m.owner])}</small></div>
    <p className="coordNote">{tr(event.field)} {m.value} {tr(event.unit)} · {tr(event.cause)}</p>
    <Section title={tr('七日影响对比|Weekly impact')} hint={tr('与桌面同一批订单|Same batch as table')}/>
    <TableComparison s={s} tr={tr}/>
    {stage===0&&<>
      <Section title={tr('新增签收风险|Newly at risk')} hint={qty(m.impacted.length,tr)}/>
      <div className="coordOrders">{m.impacted.length?m.impacted.map(n=><button key={n} onClick={()=>{set({unit:n});openDesk(0,'impact')}}>{codeOf(n)}</button>):
        <p>{tr('当前约束下没有新增逾期工单。|No additional late orders under current constraints.')}</p>}</div>
      <p className="coordNote">{tr('点击工单，对照异常前后的齐套日期。|Select an order to compare kit dates.')}</p>
      <Section title={tr('指定牵头方|Assign lead')} hint={tr('另一方协同|Other team assists')}/>
      <div className="coordOwners">{owners.map((o,i)=><button key={i} aria-pressed={m.owner===i} onClick={()=>change({owner:i})}>{tr(o)}</button>)}</div>
    </>}
    {stage===1&&<>
      <Section title={tr('选择协调方案|Choose a response')} hint={tr('完工 / 按期签收|Built / on time')}/>
      <div className="coordOptions">{m.choices.map((choice,i)=>
        <button key={i} aria-pressed={m.choice===i} onClick={()=>change({choice:i})}>
          <i/><span>{tr(choice.label)}{i===m.best&&<small>{tr('推荐|Best')}</small>}</span><code>{choice.week.output} / {choice.week.promise.received}</code>
        </button>)}</div>
      <div className="coordBenefit">{tr('按期签收较异常后 |On-time receipts vs incident ')}<b>{delta(plan.week.promise.received-m.disrupted.promise.received)}{tr(' 台| units')}</b></div>
      <p className="coordNote">{m.id===1?tr('按调整后的到货日重算齐套和签收。未到货的动力头不能进入装调。|Recalculate kits and receipts from the revised arrival date.'):plan.value>0?tr('尚未消除源头异常。增派班组的效果受其他工序和到料约束。|The incident persists. Other constraints may limit the benefit of extra staffing.'):
        tr('按首班恢复试算。优先保障签收，其次看完工量。结果相同时，优先选增员少的方案。|Assumes recovery from shift one. Rank by receipts, then output, then fewer added teams.')}</p>

      <button className="coordText" onClick={()=>change({phase:0})}>{tr('重新指定牵头方|Change lead')}</button>
    </>}
    {stage===2&&<>
      <div className="coordCaption">{tr('已下达|Issued')}<span>{m.revision} · {tr(owners[m.owner])}</span></div>
      <h3>{tr(plan.label)}</h3>
      <p className="coordNote">{tr(owners[1-m.owner])} · {tr(event.verify)}</p>
      <div className="coordOwners">
        <button aria-pressed={m.actual===0} onClick={()=>change({actual:0})}>{tr(['设备已恢复|Restarted','按期到货|On schedule','复检已放行|Released'][m.id])}</button>
        <button aria-pressed={m.actual===m.value} onClick={()=>change({actual:m.value})}>{tr('异常仍在|Still affected')}</button>
      </div>
      <Field caption={tr('模拟回报|Report')+' · '+tr(event.field)} min={0} max={event.max} step={event.step} field="actual" p={m} unit={tr(event.unit)} edit={change}/>
      <p className="coordNote">{tr('拖动滑条模拟执行偏差。核验会按回报值重新计算，不修改已下达的目标。|Adjust the reported value to model a deviation. The issued target stays fixed.')}</p>
    </>}
    {stage===3&&<>
      {s.changed&&<button className="coordLink" onClick={ctx.restore}>{tr('撤销调整，再按已下达方案对比|Discard trial to review issued plan')}<IconChevronRight/></button>}
      <div className={'coordVerdict'+(m.passed&&m.resolved?' met':'')}>
        {m.passed&&m.resolved?<IconCircleCheck/>:<IconAlertTriangle/>}
        <div><b>{tr(!m.passed?'未达目标，需重新协调|Target missed · replan':!m.resolved?'达到产量目标，异常仍在|Output met · incident open':'本次协调目标已达成|Response target met')}</b>
        <p>{tr(event.field)} {plan.value} → {m.actual} {tr(event.unit)} · {m.revision}</p></div>
      </div>
      <p className="coordNote">{tr('七日模拟签收 · 异常发生后|Simulated receipts · incident')} {m.disrupted.promise.received} → {tr('执行回报|reported')} {m.observed.promise.received} · {tr('净变化|net')} {delta(m.observed.promise.received-m.disrupted.promise.received)}</p>
      <div className="coordCaption">{tr('模拟仍有签收风险|Remaining receipt risk')}<span>{qty(m.observed.promise.gap,tr)}</span></div>
      <Link title={tr('核验已下达的运输方案|Verify issued shipment plan')} detail={m.choices[m.choice].week.promise.first?codeOf(plan.week.promise.first):'—'} onClick={()=>ctx.receipts()}/>
    </>}
    {stage!==2&&<button className="coordText" onClick={()=>set({meeting:null})}>{tr(stage===3?'结束本次演练|Finish exercise':'取消演练|Cancel exercise')}</button>}
  </>
}
export function MeetingAction({ctx}){
  const {s,tr,set,apply}=ctx,m=s.meeting
  if(!m)return null
  const plan=m.choices[m.choice]
  const act=()=>{
    if(m.phase===0)set({meeting:{...m,phase:1}})
    if(m.phase===1){
      if(s.changed||m.version!==s.version)return
      set(d=>({p:{...d.p,...plan.patch},option:plan.option}))
      apply(true)
      const rev='R'+nums(s.version+1)
      const [cn,enName]=issues[m.id].name.split('|')
      set({
        meeting:{...m,phase:2,actual:plan.value,issuedInputs:{p:{...s.p,...plan.patch},option:plan.option},revision:rev},
        causalToast:{
          text:`已下达「${cn}」方案 ${rev} · 按期签收 ${m.disrupted.promise.received} → ${plan.week.promise.received} 台|Issued ${rev} (${enName}) · On-time ${m.disrupted.promise.received} → ${plan.week.promise.received}`,
          cta:'回厂区总览看变化|View on overview',
          action:'overview'
        }
      })
    }
    if(m.phase===2)set({meeting:reportExecution(s,m,m.actual)})
    if(m.phase===3){
      if(m.passed&&m.resolved)ctx.openDesk(1)
      else set({meeting:conference(s,m.id,m.actual)})
    }
  }
  return <button className="cta" disabled={m.phase===1&&(s.changed||m.version!==s.version)||m.phase===3&&s.changed} onClick={act}>{tr(['召集会商并比选方案|Convene and compare','下达协调方案|Issue revised schedule','提交模拟回报并核验|Report and verify',
    m.passed&&m.resolved?'查看生产计划与交付|Review delivery plan':'按回报重新协调|Replan from report'][m.phase])}<IconArrowRight/></button>
}
export function OfficeWorkspace({ctx}){
  const {s,tr}=ctx,id=s.officeDesk,View=[Materials,Planning,Dispatch,Briefing][id]
  const Task=s.officeTask==='cut'?CutOffice:s.officeTask==='weld'?WeldOffice:null
  if(Task){
    return <section className="coordBody coordHandoff"><Task ctx={ctx}/></section>
  }
  const briefing=id===3,active=!!s.meeting
  const related=!s.officeTask&&(!active||id===1||id===2)
  return <section className="coordBody rdDepartment">
    {briefing&&<FloorStatus ctx={ctx} meeting/>}
    {active&&!briefing&&s.officeTask!=='impact'&&<><TableEntry ctx={ctx}/><p className="coordNote">{tr(s.meeting.phase>=2?'会商回报按已下达版本核验，试改不会覆盖回报。|Reports use the issued revision.':'调整排产参数后，会议桌将清除本轮推演，以新参数重新计算。|Changing inputs clears this exercise. Start a new comparison with the updated plan.')}</p></>}
    <CutStatus ctx={ctx} id={id}/>
    {id<3&&!s.officeTask&&<AutomationOffice ctx={ctx} id={id}/>}
    {!s.officeTask&&<PilotInbox ctx={ctx} desk={id}/>}
    <View ctx={ctx}/>
    {related&&<div className="coordRelated">
      <Section title={tr(briefing?'工程协作|Engineering':'协同任务|Related work')}/>
      {id===1&&<>
        <FlowEntry ctx={ctx} mode="plan"/>
        <CutOffice ctx={ctx} compact/>
        <OfficeLink ctx={ctx}/>
        <PlantInbox ctx={ctx}/>
      </>}
      {id===2&&<ExceptionTasks ctx={ctx} k={4}/>}
      {briefing&&<WeldOffice ctx={ctx} compact/>}
      {!briefing&&!active&&<TableEntry ctx={ctx}/>}
    </div>}
  </section>
}
