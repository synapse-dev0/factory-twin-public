import {FlowEntry,ExceptionTasks} from './FactoryLink'
import {PilotInbox} from './ProjectHub'
import React from 'react'
import {IconChevronLeft,IconArrowRight,IconCheck,IconChevronRight,IconAlertTriangle,IconStack2,IconCalendarTime,IconAdjustments,IconUsers,IconTool,IconTruck,IconChecklist,IconCircleCheck} from '@tabler/icons-react'
import {CutOffice} from './ShopCut'
import {WeldOffice} from './PlantWeld'
import {WorkbenchLink} from './DepartmentControls'
import {Field} from './Desk'
import {parts,stages,WHOLE} from './simulation'
import {dateOf,codeOf,lotInfo} from './horizon'
import {desks,issues,phases,conference,reportExecution,comparison,seriesLabels,delta,metrics,counts} from './coordination'
import './coordination.css'

const icons=[IconStack2,IconCalendarTime,IconAdjustments]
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
  const {s,openDesk,tr}=ctx,{week:w}=s
  const details=[codeOf(s.unit)+' · '+(parts[s.selected]?tr(parts[s.selected]):w.days.at(-1).kits+' / '+w.total),
    tr('七日排产|Weekly plan')+' · '+w.output+' / '+w.total,
    w.teams+tr(' 个班组| teams')+' · '+w.vehicles+' AGV']
  return <div className="coordMenu">{icons.map((Icon,i)=>
    <button key={i} onClick={()=>openDesk(i)}><Icon/><span>{tr(desks[i])}<small>{details[i]}</small></span><IconChevronRight/></button>
  )}</div>
}
export function OfficeNavigation({ctx}){
  const {s,tr,openDesk}=ctx
  const sub=s.officeTask
  const label=sub?'返回|Back to ': '返回办公室全景|Back to office overview'
  return <div className="coordNav">
    <button onClick={()=>openDesk(sub?s.officeDesk:-1)}><IconChevronLeft/>{tr(label)}{sub?tr(desks[s.officeDesk]):''}</button>
    <span className={s.changed?'trial':''}>{sub?tr('工程协作|Engineering'):s.officeDesk===3?tr('模拟演练|Simulation'):tr(s.changed?'试排中 · 未应用|Trial · not applied':'当前排产|Active plan')}</span>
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
function Materials({ctx}){
  const {s,tr,set,trace,material}=ctx,{week:w,unit,option}=s
  const end=w.days.at(-1)
  const lots=parts.map((name,j)=>({...lotInfo(w,unit,j,7),name,qty:end.available[j]}))
  const missing=lots.filter(x=>x.risk)
  const due=Math.max(...lots.map(x=>x.ready))
  const pick=unit=>set({unit,day:7})
  const change=patch=>set({option:{...option,...patch}})
  return <>
    <Summary items={[[tr('七日需求|Demand'),w.total],[tr('预计齐套|Kits ready'),end.kits],[tr('未齐套|Short'),w.total-end.kits,end.kits<w.total]]}/>
    <Tool icon={IconStack2} name={tr('整机齐套追踪|Trace all assemblies')}
      description={codeOf(unit)+' · '+(missing.length?tr('待补总成 |Missing assemblies ')+missing.length:tr('预计齐套 |Kit ready ')+dayName(due,tr))}
      onClick={()=>{trace(WHOLE);set({day:7})}}/>
    <Section title={tr('按工单核对物料|Check materials by order')} hint={tr('点击总成追溯批次|Select a row to trace')}/>
    <div className="coordPicker">
      <button disabled={unit<=1} onClick={()=>pick(unit-1)} aria-label={tr('上一台|Previous unit')}><IconChevronLeft/></button>
      <select value={unit} aria-label={tr('选择整机工单|Select unit order')} onChange={e=>pick(+e.target.value)}>
        {Array.from({length:w.total},(_,i)=><option key={i} value={i+1}>{codeOf(i+1)}</option>)}
      </select>
      <button disabled={unit>=w.total} onClick={()=>pick(unit+1)} aria-label={tr('下一台|Next unit')}><IconChevronRight/></button>
      <button disabled={!w.gap} onClick={()=>pick(w.firstRisk)}>{tr('首台未完工|First unfinished')}</button>
    </div>
    <div className="coordColumns"><span>{tr('总成|Assembly')}</span><span>{tr('批次可用|In batch')}</span><span>{tr('本台就绪日|Ready date')}</span></div>
    <div className="coordLots">{[...lots].sort((a,b)=>Number(b.risk)-Number(a.risk)).map(x=><button key={x.part} className={x.risk?'late':''} onClick={()=>{trace(x.part);set({day:7})}}>
      <i/><span>{tr(x.name)}</span><code>{x.qty}</code><code>{x.risk?tr('待补|Short'):dateOf(x.ready)}</code><IconChevronRight/>
    </button>)}</div>
    <Section title={tr('到货与备料试算|Supply scenario')} hint={tr('动力头|Rotary drive')}/>
    <Field caption={tr('供方延迟|Supplier delay')} min={0} max={7} unit={tr('天|d')} p={option} field="late" edit={change}/>
    <button className="coordToggle" aria-pressed={!!option.early} onClick={()=>change({early:option.early?0:1})}>
      <IconCheck/>{tr('提前备料并催交动力头|Advance supply & expedite drives')}</button>
    <p className="coordNote">{tr('启用后每日最多供料 14 套，动力头延迟最多缩短一天。|Scenario allows 14 kits per day and shortens drive delay by one day.')}</p>
    {s.stock?.pending?.map(v=><Link key={v.piece} title={tr('待线边签收|Line receipt due')} detail={v.piece} onClick={()=>ctx.showTrip(v)}/>)}
    <Link title={tr('物料在线 · 查询与报工|Material trace & reporting')} onClick={()=>material(missing[0]?.part??(s.selected<0?4:s.selected))}/>
  </>
}
function Planning({ctx}){
  const {s,tr,set,go,receipts}=ctx,{week:w,option:o,appliedWeek}=s
  const focus=w.days[s.day-1]??w.days.at(-1)
  const peak=Math.max(1,...w.days.map(d=>Math.max(d.done,appliedWeek.days[d.d-1].done)))
  const change=({order})=>set({option:{...o,order},unit:Math.min(s.unit,order)})
  return <>
    <Summary items={[[tr('七日订单|Orders'),w.total],[tr('按期签收|On time'),w.promise.received],[tr('签收风险|At risk'),w.promise.gap,w.promise.gap>0]]}/>
    <Tool icon={IconCalendarTime} name={tr('七日滚动预测与方案对比|Weekly scenarios')}
      description={tr('比较供料、班组与运输方案对签收的影响|Compare supply, staffing and shipping options')} onClick={()=>go(2,3)}/>
    <Section title={tr('排产试算|Schedule trial')} hint={tr('预计完工 |Projected output ')+qty(w.output,tr)}/>
    <Field caption={tr('七日订单量|Weekly order')} min={28} max={98} p={o} field="order" unit={tr('台|units')} edit={change}/>
    <div className="coordCaption">{tr(s.changed?'每日完工对比（台）|Daily comparison':'每日预计完工（台）|Daily output')}
      {s.changed?<span className="coordLegend"><i/>{tr('正式|Active')}<i/>{tr('试排|Trial')}</span>:<span>{tr('选日期看累计进度|Select a day for totals')}</span>}
    </div>
    <div className="coordWeek">{w.days.map((day,i)=>{
      const base=appliedWeek.days[i].done
      return <button key={i} aria-pressed={focus===day} onClick={()=>set({day:i+1})}>
        <code>{dateOf(i+1)}</code><span>{s.changed&&<i style={{width:base*100/peak+'%'}}/>}<b style={{width:day.done*100/peak+'%'}}/></span>
        <code>{s.changed?base+' / ':''}{day.done}</code>
      </button>
    })}</div>
    <div className="coordNote">
      {dateOf(focus.d)+' · '+tr('累计完工|Built')+' '+focus.assembled+'　'+tr('发运|Shipped')+' '+focus.shipped+'　'+tr('签收|Received')+' '+focus.received}
    </div>
    <Section title={tr('签收风险分布|Delivery risks')} hint={qty(w.promise.gap,tr)}/>
    <div className="coordSplit">{['未完工|In shop','待发运|In yard','在途|In transit'].map((x,i)=>
      <span key={x}>{tr(x)}<b>{[w.promise.shop,w.promise.yard,w.promise.road][i]}</b></span>)}</div>
    <Link title={tr(w.promise.first?'首台签收风险|First receipt risk':'查看签收计划|Review receipts')} detail={w.promise.first?codeOf(w.promise.first):''} onClick={()=>receipts()}/>
  </>
}
function Dispatch({ctx}){
  const {s,tr,set,go,edit}=ctx,{week:w}=s
  const day=w.days[s.day-1]??w.days[0]
  const update=patch=>{
    // Manual sliders represent total resources, including the weekly uplift.
    const teams='teams' in patch
    edit(patch)
    set(d=>({option:{...d.option,[teams?'extra':'vehicle']:0}}))
  }
  return <>
    <Summary items={[[tr('单班产能|Shift output'),qty(s.sim.output,tr)],[tr('当日完工|Daily output'),qty(day.done,tr)],[tr('最高负荷|Peak load'),Math.max(...day.loadPct)+'%',day.loadPct.some(v=>v>=95)]]}/>
    <Tool icon={IconAdjustments} name={tr('单日排产与工位调度|Shift dispatch')}
      description={dateOf(day.d)+' · '+tr('查看六道工序的设备与工位分配|Review assignments across six operations')} onClick={()=>{go(2,1);set({day:day.d})}}/>
    <Section title={tr('班组与运力试算|Resources')} hint={tr('调整后查看负荷变化|Preview load changes')}/>
    <div className="coordPair">
      <Field caption={tr('焊接班组|Weld teams')} min={1} max={4} p={w} field="teams" edit={update}/>
      <Field caption={tr('配送车辆|AGVs')} min={1} max={4} p={{fleet:w.vehicles}} field="fleet" edit={update}/>
    </div>
    <Section title={tr('六道工序负荷|Operation load')} hint={tr('高负荷 ≥ 95%|High load ≥ 95%')}/>
    <div className="coordDates">{w.days.map(d=><button key={d.d} aria-pressed={day===d} onClick={()=>set({day:d.d})}>{dateOf(d.d)}</button>)}</div>
    <div className="coordLoad">{stages.map((name,i)=>{
      const v=day.loadPct[i]
      return <button key={name} className={v>=95?'late':''} onClick={()=>{go(2,1);set({study:i,day:day.d})}}>
        <span>{tr(name)}</span><i><b style={{width:Math.min(v,100)+'%'}}/></i><code>{v}%</code><IconChevronRight/>
      </button>
    })}</div>
    <div className="coordCaption">{tr('滑轮架底座支线|Sheave base line')}<span>{tr('每班|Per shift')}</span></div>
    <Field caption={tr('停机时间|Downtime')} field="frameStop" min={0} max={450} step={30} unit="min" p={s.p} edit={edit}/>
    <Link title={tr('产线执行与齐套|Execution & kits')} detail={tr('滑轮架|Sheave frame')} onClick={()=>ctx.openLine('SF')}/>
    <Link title={tr('现场报工与追溯|Shop reporting')} detail={codeOf(s.unit)} onClick={()=>ctx.material(s.selected<0?6:s.selected)}/>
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
  if(!m)return <>
    <Summary items={metrics.map((label,i)=>[tr(label),counts(s.week)[i]])}/>
    <Tool icon={IconUsers} name={tr('核对当前交付风险|Current receipt risk')}
      description={qty(s.week.total,tr)+' · '+tr('预计逾期 |At risk ')+qty(s.week.promise.gap,tr)} onClick={()=>ctx.receipts()}/>
    <Section title={tr('选择异常进行会商|Choose an incident')} hint={tr('中央会议桌|Briefing table')}/>
    <p className="coordNote">{tr('桌面将对比异常前后的产量。方案下达前，排产不变。|Select a case to compare output on the table. The current plan stays in place until issue.')}</p>
    <div className="coordCases">{issues.map((event,id)=>{
      const n=event.read(s)||event.value,Icon=triggers[id]
      return <button key={id} onClick={()=>set({meeting:conference(s,id,n)})}><Icon/><span>
        <b>{tr(event.name)}</b><small>{tr(event.field)} +{n} {tr(event.unit)} · {tr(event.team)}</small>
      </span><IconChevronRight/></button>
    })}</div>
  </>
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
      <div className="coordOrders">{m.impacted.length?m.impacted.map(n=><button key={n} onClick={()=>{set({unit:n,day:7});openDesk(0)}}>{codeOf(n)}</button>):
        <p>{tr('当前约束下没有新增逾期工单。|No additional late orders under current constraints.')}</p>}</div>
      <p className="coordNote">{tr('点工单可回到当前排产核对物料。|Select an order to inspect its materials in the working plan.')}</p>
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
      <p className="coordNote">{plan.value>0?tr('尚未消除源头异常。增派班组的效果受其他工序和到料约束。|The incident persists. Other constraints may limit the benefit of extra staffing.'):
        tr('按首班恢复试算。优先保障签收，其次看完工量。结果相同时，优先选增员少的方案。|Assumes recovery from shift one. Rank by receipts, then output, then fewer added teams.')}</p>
      {s.changed&&<p className="coordWarning">{tr('下达时将一并应用此前的试改。|Issuing also applies your current edits.')}</p>}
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
      set(d=>({p:{...d.p,...plan.patch},option:plan.option}))
      apply()
      set({meeting:{...m,phase:2,actual:plan.value,revision:'R'+nums(s.version+1)}})
    }
    if(m.phase===2)set({meeting:reportExecution(s,m,m.actual)})
    if(m.phase===3){
      if(m.passed&&m.resolved)ctx.openDesk(1)
      else set({meeting:conference(s,m.id,m.actual)})
    }
  }
  return <button className="cta" onClick={act}>{tr(['召集会商并比选方案|Convene and compare','下达协调方案|Issue revised schedule','提交模拟回报并核验|Report and verify',
    m.passed&&m.resolved?'查看生产计划与交付|Review delivery plan':'按回报重新协调|Replan from report'][m.phase])}<IconArrowRight/></button>
}
export function OfficeWorkspace({ctx}){
  const {s,tr}=ctx,id=s.officeDesk,View=[Materials,Planning,Dispatch,Briefing][id]
  const Task=s.officeTask==='cut'?CutOffice:s.officeTask==='weld'?WeldOffice:null
  if(Task){
    return <section className="coordBody coordHandoff"><Task ctx={ctx}/></section>
  }
  const briefing=id===3,active=!!s.meeting
  return <section className="coordBody rdDepartment">
    {active&&!briefing&&<><TableEntry ctx={ctx}/><p className="coordNote">{tr('调整排产参数后，会议桌将清除本轮推演，以新参数重新计算。|Changing inputs clears this exercise. Start a new comparison with the updated plan.')}</p></>}
    <View ctx={ctx}/>
    {(!briefing||!active)&&<div className="coordRelated">
      <Section title={tr(briefing?'工程协作|Engineering':'协同任务|Related work')}/>
      {id===1&&<CutOffice ctx={ctx} compact/>}
      {id===2&&<><PilotInbox ctx={ctx}/><ExceptionTasks ctx={ctx} k={4}/></>}
      {briefing?<WeldOffice ctx={ctx} compact/>:<FlowEntry ctx={ctx} mode={id===1?'plan':'route'}/>}
      {!briefing&&!active&&<TableEntry ctx={ctx}/>}
    </div>}
  </section>
}
