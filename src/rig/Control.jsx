import {FlowEntry} from './FactoryLink'
import {PilotInbox} from './ProjectHub'
import {decisionStudy,recoveryStudy} from './decisions'
import {limits,serialRanges} from './priority'
import {DecisionEntry,DecisionHud,ResourceControls,SignalSummary} from './DecisionHud'
import {LoadPanel} from './LoadPanel'
import {LineHud} from './LineHud'
import {Readiness} from './FlowStatus'
import {MaterialHud} from './MaterialHud'
import {HudTitle,AssemblyGroups} from './Hud'
import {ApplyTrial,ReceiptDesk,ReceiptSummary} from './Receipts'
import React,{useState} from 'react'
import {IconArrowRight,IconArrowUpRight,IconChevronRight,IconX,IconSend,IconSparkles,IconPlayerPlayFilled,IconAlertTriangle,IconCheck,IconRoute,IconClock,IconChartLine,IconTimeline} from '@tabler/icons-react'
import {parts,stages,welds,WHOLE} from './simulation'
import {evaluateWeek,dateOf,codeOf,history,caseNames,alternative,lotInfo,model,ops,statusLabels} from './horizon'
import {Field} from './Desk'
const pad=i=>String(i).padStart(2,'0')
const dayText=(d,tr)=>d===0?tr('今日|Today'):dateOf(d)
const issueName=(w,tr)=>tr(w.issue<0?'装调产能|Assembly limit':parts[w.issue])
const statusOf=(lot,tr)=>tr(lot.risk?'交期风险|At risk':statusLabels[lot.state])
const counts=(day,w)=>day>0?w.days[day-1]:history.at(day-1)
export function DayRail({s,tr,set,go,tour}){
  const {week:w,day}=s,r=counts(day,w)
  return <footer className="dayRail">
    <button className="launch" onClick={()=>tour(3)}><IconPlayerPlayFilled/>{tr('整机全程|Follow rig')}</button>
    <div className="railSeries">
      <div><span>{tr('历史产出|Past output')}</span><span>{tr('未来七日 · 预计完工|Next 7 days · forecast')}</span></div>
      <div className="dayKeys">{Array.from({length:14},(_,i)=>{
        const d=i-6,q=counts(d,w)
        return <button key={d} title={dateOf(d)+' · '+q.done+tr(' 台| rigs')} onClick={()=>set({day:d})} className={(d>0?'ahead ':'')+(day===d?'chosen':'')}>
          <span><i style={{height:Math.min(20,2+q.done*1.3)}}/>{q.done}</span><small>{dayText(d,tr)}</small></button>})}</div>
    </div>
    <button className="weekLink" onClick={()=>go(2,3)}><span>{tr('七日预计签收|7-day receipts')} <b>{w.promise.received}<small> / {w.total}</small></b></span><IconChevronRight/></button>
    <button className="timelineBack" onClick={()=>set({rail:false})} title={tr('返回工序导航|Back to processes')}><IconX/></button>
  </footer>
}
export function DateNote({s,tr,go,trace,set}){
  const {day,week:w}=s,r=counts(day,w),future=day>0
  return <div className="dateNote">
    <button onClick={()=>go(2,3)}><span className="dot"/>{dayText(day,tr)}　{tr(future?'预计完工|Forecast':'模拟实绩|Sample output')} <b>{r.done}</b>{tr('台| rigs')}<IconChevronRight/></button>
    {future?<button className={r.short?'caution':''} onClick={()=>{set({unit:r.firstRisk??Math.min(w.total,r.assembled+1)});trace(r.short?r.issue:WHOLE)}}>
      {tr('累计|Total')} {r.assembled}/{r.plan}　{r.short?tr('缺口|Gap')+' '+r.short:tr('按计划|On plan')} <IconRoute/></button>:
      <button className={w.gap?'caution':''} onClick={()=>go(2,3)}>{w.gap?<IconAlertTriangle/>:<IconCheck/>}{w.gap?tr('七日完工缺口|7-day shop gap')+' '+w.gap+tr(' 台| rigs'):tr('厂内预计完成|Shop target met')}<IconChevronRight/></button>}
  </div>
}
function Graph({s,tr,set}){
  const {week:w,day}=s,x=i=>17+23*i,y=v=>101-76*v/Math.max(13,...w.days.map(r=>r.done))
  const rows=[...history.slice(-7),...w.days]
  const curve=(a,b)=>rows.slice(a,b).map((r,i)=>(i?'L':'M')+x(i+a)+' '+y(r.done)).join(' ')
  return <div className="chart">
    <svg viewBox="0 0 335 132" role="img" aria-label={tr('每日完工量|Daily output')}>
      <path d="M8 27H326 M8 63H326 M8 102H326" stroke="#314352" strokeDasharray="3 4"/>
      <path d="M166 12V107" stroke="#7796ac" strokeDasharray="2 4"/>
      <path d={curve(0,7)} fill="none" stroke="#9ab1cb" strokeWidth="1.8"/>
      <path d={curve(6,14)} fill="none" stroke="#58e4cd" strokeWidth="2" strokeDasharray="4 3"/>
      {rows.map((r,i)=><g key={r.d} onClick={()=>set({day:r.d})} style={{cursor:'pointer'}}>
        <rect x={x(i)-11} y="6" width="22" height="120" rx="4" fill={day===r.d?'#75dff622':'transparent'}/>
        <circle cx={x(i)} cy={y(r.done)} r={day===r.d?4:2} fill={i<7?'#c3d5ea':'#58e4cd'}/>
        <text x={x(i)} y={y(r.done)-9} textAnchor="middle" fill={i<7?'#c3d5ea':'#65e1d5'} fontSize="10">{r.done}</text>
        {(i%3===0||i===13)&&i!==12&&<text x={x(i)} y={119} fontSize="10" fill="#a5b9cb" textAnchor="middle">{dayText(r.d,tr)}</text>}
      </g>)}
    </svg>
    <div className="lineText"><span>{tr('历史模拟值|Sample history')}</span><span className="mint">{tr('日预测 · 台|Forecast · rigs')}</span></div>
  </div>
}
function Compare({s,tr,set}){
  const {week:w,option:o}=s
  return <>
    <div className="sub">{tr('调整资源 · 七日试算|Compare 7-day scenarios')}</div>
    <div className="caseRows">{w.choices.map((v,i)=>{
      const a=alternative(i,o),active=a.early===o.early&&a.extra===o.extra&&a.vehicle===o.vehicle
      return <button className={active?'on':''} key={i} onClick={()=>set({option:a,day:7})}>
        <span>{tr(caseNames[i])}</span><span className="caseBar"><i style={{width:100*v.output/v.total+'%'}}/></span><code>{v.output}</code>{active?<IconCheck/>:<IconChevronRight/>}
      </button>})}</div>
    <p className="footnote">{tr('当前配置采用单日试算的资源。班组与车辆各上限 4。提前备料将首日供料上限提高至 14 套，并将动力头延迟减少一天。|Uses shift resources, capped at 4 teams and 4 AGVs. Early supply allows 14 first-day kits and reduces drive delay by one day.')}</p>
  </>
}
function Outlook({ctx}){
  const {s,tr,set,trace}=ctx,{week:w,day,option:o}=s,r=counts(day,w)
  const change=patch=>set({option:{...o,...patch},unit:Math.min(s.unit,patch.order??o.order)})
  return <>
    <div className="sub">{tr('整机交付预测|Rig delivery forecast')}<code>{dateOf(1)} — {dateOf(7)}</code></div>
    <ReceiptSummary ctx={ctx}/>
    {w.gap>0&&<button className="wide planRisk" onClick={()=>ctx.visit(1)}>{tr('追查厂内完工缺口|Investigate shop gap')} <b>{w.gap}</b><IconChevronRight/></button>}
    <p className="footnote">{tr('完工量敏感范围|Output sensitivity')} {w.low}–{w.high}　·　{tr('已应用预计|Applied forecast')} {s.appliedWeek.output} / {s.appliedWeek.total}</p>
    {s.p.hold&&<div className="pieceHold">
      <button className="traceLaunch" onClick={()=>ctx.material(s.p.hold.index,s.p.hold.drawing,s.p.hold.i,s.p.hold.first)}>{tr('模拟缺件|Held part')} · {s.p.hold.serial} <IconArrowRight/></button>
      <button onClick={()=>ctx.edit({hold:null})}>{tr('解除缺料限制|Release hold')}</button>
    </div>}
    <DecisionEntry ctx={ctx}/>
    <Readiness ctx={ctx}/>
    <Graph s={s} tr={tr} set={set}/>
    <div className="lineText"><b>{dayText(day,tr)}　{tr(day>0?'预测|Forecast':'历史样例|Sample')}</b><span>{tr('班组有效工时|Hours/team')} <code>{(r.hours??r.h).toFixed(2)} h</code></span></div>
    {day>0&&<>
      <div className="lineText"><span>{tr('累计齐套 / 累计装机|Kits / fitted')}</span><code>{r.kits} / {r.assembled}</code></div>
      <div className="lineText"><span>{tr('中桅杆待焊 / 动力头累计到货|Waiting / drives in')}</span><code>{r.waiting} / {r.delivery}</code></div>
      <div className="lineText"><span>{tr('按进度次日还需备料|Next day supply need')}</span><code>{day===7?0:r.need} {tr('套|sets')}</code></div>
    </>}
    <button className="wide" onClick={()=>{set({unit:w.firstRisk??Math.min(w.output+1,w.total),day:7});trace(w.gap?w.issue:WHOLE)}}>
      {w.gap?tr('追查首台未完工|First unfinished')+' · '+issueName(w,tr):tr('核对末台齐套|Check last rig')} <IconArrowRight/></button>
    <SignalSummary ctx={ctx}/>
    <ResourceControls ctx={ctx}/>
    <LoadPanel ctx={ctx}/>
    <Compare s={s} tr={tr} set={set}/>
    <Field caption={tr('七日订单量|Weekly order')} min={28} max={98} p={o} field="order" unit={tr('台|rigs')} edit={change}/>
    <Field caption={tr('动力头首批延迟|Drive delay')} min={0} max={7} p={o} field="late" unit={tr('天|d')} edit={change}/>
    <details><summary>{tr('时序模型依据与回测|Model & backtest')}</summary>
      <p className="context">{tr('用 70 天模拟记录滚动拟合岭回归，根据前一天、上周同期和近五日平均有效工时，递推未来七天单个焊接班组的有效工时，再按工艺时长、班组、供料与装调上限逐日试算。|Ridge autoregression on 70 synthetic days. Lag 1, lag 7 and a trailing five-day mean forecast team hours. Routes, supply and shift constraints convert hours into daily output.')}</p>
      <p className="footnote">{tr('14 次滚动回测 · 未来 1–7 日平均绝对误差|14 rolling tests · 1–7 day MAE')} {model.mae.toFixed(2)} h　·　{tr('上周同期基线|Seasonal baseline')} {model.weekly.toFixed(2)} h</p>
      <p className="footnote">{tr('工时按回测绝对误差第 80 百分位上下浮动|80th percentile absolute error shock')} ±{model.delta.toFixed(2)} h。{tr('范围仅反映工时扰动，未接入现场模型。|Sensitivity only. No live model.')}</p>
      {w.days.map((d,i)=><div className="lineText" key={i}>{dateOf(i+1)}<code>{d.h.toFixed(2)} h × {w.teams} → {d.weldCap} {tr('件|pcs')}</code></div>)}
    </details>
    <button className="wide" onClick={()=>exportDays(s,tr)}>{tr('导出七日预测与齐套清单|Export forecast & kit list')}</button>
  </>
}
function exportDays(s,tr){
  const w=s.week
  const data=[[tr('模拟数据|Synthetic data'),s.revision,tr(caseNames[w.choices.findIndex(c=>c.teams===w.teams&&c.vehicles===w.vehicles&&c.days[0].cut===w.days[0].cut)]||caseNames[0])],
    ['2026-12','h/team','teams','target','output','total','shipped','received','waiting',...parts.map(tr)],
    ...w.days.map(d=>[dateOf(d.d),d.h.toFixed(3),w.teams,d.plan,d.done,d.assembled,d.shipped,d.received,d.waiting,...d.available]),
    ['Rig','Part','Lot','Ready','Fit','Version'],...Array.from({length:w.total},(_,i)=>parts.map((name,j)=>{
      const lot=lotInfo(w,i+1,j,7)
      return [codeOf(i+1),tr(name),lot.lot,lot.ready>7?'>7d':dateOf(lot.ready),lot.finish>7?'>7d':dateOf(lot.finish),s.revision]
    })).flat()]
  const url=URL.createObjectURL(new Blob(['\uFEFF'+data.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='Forecast-'+s.revision+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200)
}
export function Route({ctx}){
  const {s,set,tr,openStep,go}=ctx,{week:w,selected:j,unit}=s
  const lot=s.lots[j],label=t=>t>7?tr('七日外|Later'):t?dateOf(t):tr('今日|Today')
  const idx=s.node,active=lot?.list[idx]
  const pick=selected=>set({selected,node:0,journey:false,walk:-1,locate:false})
  return <>
    <div className="sub">{tr('整机工单|Rig order')} <code>{s.revision}　{label(s.day>0?s.day:0)}</code></div>
    <div className="lineText"><select value={unit} aria-label={tr('选择工单|Rig order')} onChange={e=>set({unit:+e.target.value})}>
      {Array.from({length:w.total},(_,i)=><option value={i+1} key={i}>{codeOf(i+1)} · {tr(!w.promise.rows[i].finish?'未完工|Unfinished':w.promise.rows[i].onTime?'按期签收|On time':'已完工 · 签收风险|Built · Late receipt')}</option>)}
    </select><select aria-label={tr('追踪日期|Trace day')} value={Math.max(0,s.day)} onChange={e=>set({day:+e.target.value})}>{Array.from({length:8},(_,i)=><option key={i} value={i}>{label(i)}</option>)}</select></div>
    <div className="sub">{tr('部件齐套|Kit status')} <code>{s.lots.filter(a=>a.state>=2).length}/{parts.length}</code>
      {lot&&<button className="backRig" onClick={()=>pick(WHOLE)}>{tr('返回整机|Whole rig')}<IconChevronRight/></button>}
    </div>
    {!lot?<><AssemblyGroups s={s} tr={tr} choose={pick} status={l=>
      <small className={l.risk?'caution':l.state>=2?'mint':''}>{l.state>=2?statusOf(l,tr):label(l.ready)}</small>}/>
      <div className="lineText">{tr('预计齐套|Kit ready')}<code>{label(Math.max(...s.lots.map(l=>l.ready)))}</code>
      {tr('预计完工|Finish')}<code>{label(s.lots[0].finish)}</code></div>
      <button className="wide" onClick={()=>ctx.start(5)}>{tr('演示主机装调|Play rig assembly')}<IconArrowRight/></button>
    </>:<>
    <div className="lots">{s.lots.map((l,i)=><button className={j===i?'on':''} onClick={()=>pick(i)} key={i}>
      {tr(parts[i])}<small className={l.risk?'caution':l.state>=2?'mint':''}>{statusOf(l,tr)}</small>
    </button>)}</div>
    <div className="sub">{tr(parts[j])}<code>{lot.lot} · {label(lot.ready)}</code></div>
    {j>=3&&j<=6&&<button className="traceLaunch" onClick={()=>ctx.openLine()}>{tr('并行工艺与齐套|Lines & kit readiness')} <IconArrowRight/></button>}
    <button className="traceLaunch" onClick={()=>ctx.material(j,s.drawing,s.occurrence)}>{tr('物料追溯与模拟报工|Material trace & reporting')} <IconArrowRight/></button>
    {s.p.hold?.index===j&&s.p.hold.unit===s.unit&&<button className="traceLaunch caution" onClick={()=>ctx.material(j,s.p.hold.drawing,s.p.hold.i,s.p.hold.first)}>{tr('定位缺件|Locate missing part')} · {s.p.hold.serial}</button>}
    <div className="routeList">{lot.list.map((step,i)=><button key={i} onClick={()=>set({node:i,journey:false})} className={(idx===i?'on ':'')+(lot.eta[i]<=s.day?'passed':'')}>
      <i/>{tr(ops[step]||stages[step])}<code>{label(lot.eta[i])}</code></button>)}</div>
    <div className="lineText"><button className="wide" onClick={()=>set({journey:!s.journey,node:idx===lot.list.length-1?0:idx})}>{tr(s.journey?'暂停|Pause':'路线回放|Play route')}</button>
      <button className="wide" onClick={()=>openStep(active,j)}>{tr(typeof active==='number'?'工位特写|Station':active==='draw'?'设计|Design':active==='plan'?'制造计划|Office':active==='sheet'?'套料编程|Program':'定位区域|Locate')} <IconArrowRight/></button></div>
    {j===4&&<details><summary>{tr('中桅杆 · 工位明细|Mast stations')}</summary>{welds.map((n,k)=><button className="wide" key={k} onClick={()=>ctx.start(2,k,true,4)}>{pad(k+1)}　{tr(n)}</button>)}</details>}
    {j===6&&<p className="context">{tr('滑轮架体由人形机器人组对，机械臂焊接后，人形机器人再补焊、打磨。底座与架体分线准备。|Humanoid robots align the frame, then touch up and grind the seams after the industrial arm welds. The base follows a separate line.')}</p>}
    </>}
    <p className="footnote">{tr('示意路线。各日期为按台序分配的日末估算。同日内仅表示工艺先后。|Illustrative routes. Day-end estimates by FIFO. Same-day steps indicate sequence only.')}</p>
  </>
}
import {CutOffice} from './ShopCut'
import {WeldOffice} from './PlantWeld'
import {OfficeMenu,TableEntry,OfficeWorkspace,MeetingAction,OfficeNavigation} from './Coordination'
import {desks} from './coordination'
import {PlantInbox} from './EngineeringExchange'
import {OfficeLink,ShiftStudy} from './EngineeringFloor'
function Office({ctx}){
  const {s,tr,set,go,trace,receipts}=ctx,{week}=s
  if(s.dispatchBatch&&ctx.engineering.release)return <ShiftStudy ctx={ctx}/>
  if(s.officeDesk>=0)return <OfficeWorkspace ctx={ctx}/>
  const {promise,days}=week
  const ready=days.at(-1).kits

  return <>
    <div className="plantMission"><span>{tr('七日生产协调|Weekly coordination')}</span>
      <b className={s.changed?'trial':''}>{tr(s.changed?'试排方案|Trial plan':'当前排产|Active plan')}</b></div>
    <div className="plantSummary">
      {[
        ['整机齐套|Kits',ready,()=>trace(WHOLE)],
        ['预计完工|Output',week.output,()=>go(2,3)],
        ['按期签收|On time',promise.received,()=>receipts()]
      ].map(([title,n,action])=><button key={title} onClick={action}><small>{tr(title)}</small>
        <span><b>{n}</b> / {week.total}</span></button>)}
    </div>
    <button className={'plantException'+(promise.gap?' risk':'')} onClick={()=>receipts(promise.first||week.total)}>
      {promise.gap?<IconAlertTriangle/>:<IconCheck/>}
      <span>{promise.gap?promise.gap+tr(' 台预计无法按期签收| units at risk'):tr('预计全部按期签收|All on time')}
        <small>{promise.gap?tr('首台待协调工单|First at risk')+' · '+codeOf(promise.first):tr('查看签收计划|Review receipt plan')}</small></span><IconChevronRight/>
    </button>
    <button className="officeTimeline" onClick={()=>{go(0);set({rail:true,fold:false})}}>
      <IconTimeline/>
      <span><b>{tr('产量时间轴 · 全厂按日演进|Output timeline · Daily plant view')}</b>
        <small>{tr('在全厂鸟瞰中对比历史实绩与未来七日待焊堆垛及发运|Inspect past & 7-day queues and staged rigs on the factory map')}</small></span>
      <IconArrowUpRight/>
    </button>
    <FlowEntry ctx={ctx}/>
    <PilotInbox ctx={ctx} compact/>
    <TableEntry ctx={ctx}/>
    <CutOffice ctx={ctx} compact/>
    <WeldOffice ctx={ctx} compact/>
    <OfficeMenu ctx={ctx}/>
    <OfficeLink ctx={ctx}/>
    <PlantInbox ctx={ctx}/>
  </>
}
export function BusinessDesk(ctx){
  const {s,set,go,tr,apply,restore,choose,start}=ctx,route=s.tab===4,office=s.tab===2
  const workspace=office&&!s.dispatchBatch&&s.officeDesk>=0
  const table=workspace&&s.officeDesk===3,task=workspace&&s.officeTask
  const deskTitle=task==='cut'?'下料工单|Plate orders':task==='weld'?'滑轮架焊接改善|Frame welding':desks[s.officeDesk]
  const showActions=!workspace||(!task&&(table?!!s.meeting:s.changed))
  return <aside className={'desk business'+(workspace?' coordDesk':'')} hidden={!!s.fold}>
    <HudTitle s={s} set={set} tr={tr} title={tr(s.consignment?'签收核验|Receipt review':s.audit?'方案核验|Verify decisions':s.routing?'产线执行|Line execution':s.passport?'物料在线|Material trace':route?'工单追踪|Order trace':office?s.dispatchBatch?'混单排产|Batch scheduling':workspace?deskTitle:'制造办公室|Plant office':'计划与仿真|Planning')}/>
    {workspace&&<OfficeNavigation ctx={ctx}/>}
    <div className="scroll" key={workspace?"desk"+s.officeDesk+(task||(table?s.meeting?.phase??"start":"")):s.dispatchBatch?"batch":s.consignment?s.confirmation?"receiptOutcome":"receipt":s.audit?"audit":s.routing||(s.passport?"passport":s.tab)}>{s.consignment?<ReceiptDesk ctx={ctx}/>:s.audit?<DecisionHud ctx={ctx}/>:s.routing?<LineHud ctx={ctx}/>:s.passport?<MaterialHud ctx={ctx}/>:route?<Route ctx={ctx}/>:office?<Office ctx={ctx}/>:<Outlook ctx={ctx}/>}</div>
    <div className="deskFoot" hidden={!!s.dispatchBatch||!showActions}>
      {table&&!task&&<MeetingAction ctx={ctx}/>}
      {s.consignment&&s.proposal&&<ApplyTrial ctx={ctx}/>}
      {!table&&!route&&!s.audit&&!(s.consignment&&s.proposal)&&<div className="choices"><button disabled={!s.changed} onClick={restore}>{tr('撤销试改|Revert')}</button><button disabled={!s.changed} onClick={apply}>{tr(s.changed?office?'应用正式排产|Apply schedule':'应用到本次模拟|Apply locally':'方案已应用|Applied')}<IconCheck/></button></div>}
      {!workspace&&!s.dispatchBatch&&!(s.consignment&&s.proposal)&&<button className="cta" onClick={()=>s.consignment?set({consignment:false,dispatchView:false,routePlay:false,routeU:0}):s.audit?set({audit:null}):s.routing?go(2,2):s.passport?ctx.trace(s.selected):route?choose(s.selected):office?go(2,3):go(0)}>{tr(s.consignment||s.audit?'返回七日预测|Back to forecast':s.routing?'返回制造办公室|Back to office':s.passport?'返回工单追踪|Back to order':route?'查看产品设计|Design model':office?'查看排产与交付预测|Review delivery forecast':'返回工厂查看|View factory')}<IconArrowRight/></button>}
    </div>
  </aside>
}
export function answer(question,s,tr){
  const w=s.week,n=question.match(/(?:RD[- ]?)(\d+)/i),ask=question.match(/(\d+)\s*(?:台|rigs?)/i)
  const focus=w.gap?w.issue:WHOLE
  const who=parts.findIndex(p=>p.split('|').some(k=>question.toLowerCase().includes(k.toLowerCase())))
  const unit=n?+n[1]:s.unit
  if(unit<1||unit>w.total)return {msg:tr('工单超出本批次。请选择|Choose within')+' RD-001 — '+codeOf(w.total)}
  if(/加急|预算|运力|express|budget/i.test(question)){
    const best=s.p.priority?null:recoveryStudy(s.p,s.option,w,s.limits||limits).best
    const plan=best?.w.promise||w.promise,a=plan.allocation
    const unserved=plan.rows.filter(r=>!r.onTime&&r.finish&&r.finish<plan.due).map(r=>r.unit)
    return {msg:tr(best?.title||'已带入试算|Applied simulation')+' · ¥'+a.spend.toLocaleString('en-US')+
      '\n'+tr('按期签收|On time')+' '+w.promise.received+' → '+plan.received+' / '+w.total+
      '\n'+tr('加急|Express')+' '+a.units.length+'　'+serialRanges(a.units)+
      (unserved.length?'\n'+tr(a.capped?.includes('slots')?'车位不足|Slots exhausted':'预算或方案限制|Budget or policy limit')+' · '+serialRanges(unserved):'')+
      (plan.gap>unserved.length?'\n'+tr('须提前完工|Need earlier completion')+' '+(plan.gap-unserved.length):''),
      action:'receipts',unit:n?unit:unserved[0]||a.units[0]||plan.first||s.unit}
  }
  if(/签收|发运|运输|交付|receipt|ship|delivery/i.test(question)&&!ask){
    const plan=w.promise,r=plan.rows[(n?unit:plan.first||w.total)-1]
    return {msg:tr('预计完工|Factory output')+' '+w.output+' / '+w.total+'\n'+tr('已发运 / 按期签收|Shipped / received')+'　'+[plan.shipped,plan.received].join(' / ')+
      '\n'+codeOf(r.unit)+'　'+[r.finish,r.ship,r.receipt].map(t=>t?dateOf(t):'—').join(' / ')+
      '\n'+tr('七日签收缺口|Receipt gap')+' '+plan.gap,action:'receipts',unit:r.unit}
  }
  if(who<0&&(n||/追溯|追踪|齐套|trace|kit/i.test(question))){
    const end=w.days.at(-1),count=parts.filter((_,i)=>lotInfo(w,unit,i,7).ready<=7).length
    const finish=w.days.find(x=>x.fitted?x.fitted.includes(unit):x.assembled>=unit)
    return {msg:codeOf(unit)+' · '+tr('七日内备齐|Ready by day 7')+' '+count+' / '+parts.length+
      '\n'+tr('预计整机完工|Rig completion')+' '+(finish?dateOf(finish.d):tr('七日外|after day 7'))+
      '\n'+tr('预计签收|Receipt')+' '+(w.promise.rows[unit-1].receipt?dateOf(w.promise.rows[unit-1].receipt):'—'),action:'trace',unit,selected:WHOLE}
  }
  const selected=who
  const lot=who>=0?lotInfo(w,unit,selected,7):null
  if(lot)return {msg:codeOf(unit)+' · '+tr(parts[selected])+' '+lot.lot+'\n'+tr('预计到位|Available')+' '+(lot.ready>7?tr('七日外|after day 7'):dateOf(lot.ready))+'　'+tr('预计装机|Fitting')+' '+(lot.finish>7?tr('七日外|after day 7'):dateOf(lot.finish)),action:'trace',unit,selected}
  if(/调整|方案|调配|增加|建议|优化|比较|improve|compare|AGV|班组/i.test(question)){
    if(w.hold||s.p.lossModel||s.p.repairs||s.p.rework||s.p.programs||s.p.frameStop>0||s.p.travel>1||s.option.late){
      const study=decisionStudy(s.p,s.option,w),best=study.best
      return {msg:tr(study.reason)+(best?' · '+tr(best.title)+'　'+w.output+' → '+best.w.output:tr(' · 暂无增产方案| · No tested gain')),action:'study'}
    }
    const q=w.choices
    return {msg:q.map((r,i)=>tr(caseNames[i])+'　'+r.output+' / '+r.total).join('\n')+'\n'+tr('达到最高产出的首个方案|First highest output')+' · '+tr(caseNames[w.best]),action:'compare'}
  }
  if(/依据|误差|准确|回测|模型|how|model|error/i.test(question))return {msg:tr('70 天样例 · 14 次滚动回测。预测每班组日有效工时，结合工单、供料及单班产能推算交付。|70 synthetic days, 14 rolling tests. Team-hours forecast constrained by orders, supply and capacity.')+'\nMAE '+model.mae.toFixed(2)+' h　'+tr('上周同期|Lag-7')+' '+model.weekly.toFixed(2)+' h',action:'forecast'}
  if(/风险|原因|为什么|哪里|瓶颈|积压|缺件|risk|why|bottleneck/i.test(question)){
    const end=w.days.at(-1)
    return {msg:(w.gap?tr('首台未完工|First unfinished')+' '+codeOf(w.firstRisk??w.output+1)+' · '+issueName(w,tr):tr('厂内预计按期完工|Shop target met'))+'\n'+tr('七日齐套|Kits ready')+' '+end.kits+' / '+w.total+'\n'+tr('装调完成|Assembled')+' '+w.output+'　'+tr('单日装调上限|Daily ceiling')+' '+w.days[0].limit,action:'trace',unit:w.firstRisk??Math.min(w.total,w.output+1),selected:focus}
  }
  if(ask||/预测|未来|下周|交付|预计|生产|产量|完成|forecast|next|deliver|output/i.test(question)){
    const target=ask?+ask[1]:w.total
    if(target<28||target>98)return {msg:tr('可试算范围为 28–98 台。|Choose 28–98 rigs.')}
    const a=target===w.total?w:evaluateWeek(s.p,{...s.option,order:target})
    return {msg:dateOf(1)+' – '+dateOf(7)+'\n'+tr('预计完工|Expected')+' '+a.output+' / '+a.total+tr(' 台| rigs')+'　'+tr('按期签收|Receipts')+' '+a.promise.received+'　'+tr('签收缺口|Receipt gap')+' '+a.promise.gap+'\n'+tr('工时扰动范围|Hours sensitivity')+' '+a.low+'–'+a.high+tr(' 台| rigs'),action:'forecast',target}
  }
  return {msg:tr('可询问七日交付、瓶颈、方案、预测误差或工单编号，如 RD-008。|Ask about delivery, bottlenecks, options, MAE or a specific rig such as RD-008.')}
}
export function Engineer({ctx,close}){
  const {s,tr,set,go,trace}=ctx,[q,input]=useState(''),[request,ask]=useState('')
  const r=answer(request||tr('七日交付|Delivery'),s,tr)
  function act(){
    if(r.action==='receipts')ctx.receipts(r.unit)
    else if(r.action==='trace'){set({unit:r.unit,day:7});trace(r.selected)}
    else {
      if(r.target)set({option:{...s.option,order:r.target},unit:Math.min(r.target,s.unit)})
      if(r.action==='compare')set({option:alternative(s.week.best,s.option)})
      go(2,3)
      if(r.action==='study'){
        const audit=decisionStudy(s.p,s.option,s.week)
        set({audit,trialId:audit.best?.key||audit.cases[0]?.key,unit:audit.unit,day:7})
      }
    }
    close()
  }
  return <aside className="engineer">
    <div className="deskTitle"><IconSparkles/>{tr('数字工程师|Digital engineer')}<button onClick={close} aria-label={tr('关闭|Close')}><IconX/></button></div>
    <div className="scroll"><p className="footnote">{tr('本地规则问答 · 调用同一预测和仿真结果|Local rules · shared forecast and simulation')}　{s.revision}</p>
      <h3>{request||tr('未来七天能签收多少台？|How many receipts in seven days?')}</h3>
      <p className="reply">{r.msg}</p>
      {r.action&&<button className="wide" onClick={act}>{tr(r.action==='receipts'?'打开签收核验|Check receipts':r.action==='trace'?'追踪这台整机|Trace rig':r.action==='compare'?'预览该方案|Preview scenario':'查看七日推演|Open forecast')}<IconArrowRight/></button>}
      <div className="prompts">{['七日交付情况|Forecast delivery','哪些工单值得加急？|Which orders need express?','瓶颈在哪里？|Where is the bottleneck?','比较调整方案|Compare options','预测误差多大？|Forecast error?',codeOf(s.unit)].map(name=><button key={name} onClick={()=>ask(tr(name))}>{tr(name)}</button>)}</div>
    </div>
    <form onSubmit={e=>{e.preventDefault();if(q.trim()){ask(q.trim());input('')}}}><input value={q} maxLength={160} placeholder={tr('输入问题或工单号|Ask or enter rig ID')} onChange={e=>input(e.target.value)}/><button aria-label={tr('发送|Send')}><IconSend/></button></form>
  </aside>
}
