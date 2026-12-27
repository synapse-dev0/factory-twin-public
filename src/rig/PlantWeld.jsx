import {scheduleLoad,attachLoad} from './sharedLoad'
import {evaluateWeek} from './horizon'
import {issuesFor} from './automationFlow'
import {activeOrders,currentStep} from './factoryOrders'
import {stages} from './simulation'
import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'
import {IconArrowRight,IconChevronRight,IconRobot} from '@tabler/icons-react'
import {ticket,stationId,program,caseLabel,baseline,goal,batchSize} from './weldStudy'

export function WeldOffice(props){
  return props.ctx.s.lab||!props.ctx.engineering?null:<OfficeStudy {...props}/>
}
function OfficeStudy({ctx,compact}){
  const {tr,engineering,openDesk,visitWeld,weldAction,openWeld}=ctx
  const w=engineering.weldCase||{},p=w.packet&&program(w.packet)
  const normal=program().total,cycle=w.report||p?.total||normal
  const margin=(goal-cycle)*batchSize
  const [consent,approve]=useState(false)
  const accepted=engineering.factory?.weld,applied=!!w.report&&accepted?.revision===w.revision
  const missed=w.report>goal
  const impact=useMemo(()=>{
    if(compact||!p||!ctx.s.applied)return null
    const before=applied?accepted.previous:accepted?.seconds||normal
    function simulate(seconds){
      const load=scheduleLoad({...engineering.factory,weld:{seconds}})
      const week=evaluateWeek(attachLoad({...ctx.s.applied,tickets:ctx.s.stock.pending.filter(t=>t.unit)},load),ctx.s.appliedOption)
      return {late:load.late,wait:load.wait,received:week.promise.received,output:week.output,load}
    }
    return {before:simulate(before),after:simulate(cycle)}
  },[compact,cycle,applied,engineering.factory,w.packet,ctx.s.applied,ctx.s.appliedOption,ctx.s.stock])
  if(compact)return <button className="coordEntry" onClick={()=>openDesk(3,'weld')}>
    <IconRobot/><span><b>{tr('滑轮架焊接改善|Frame welding')} · {ticket}</b><small>{tr(caseLabel(w))}　{cycle} s / {tr('件|pc')}</small></span><IconChevronRight/></button>
  function issue(){weldAction('request');visitWeld(true)}
  function trial(){weldAction('dispatch');openWeld('trial')}
  return <section className="mixOffice waOffice">
    <div className="mixCaption"><strong>{tr('滑轮架焊接改善|Frame welding')} · {ticket}</strong><span>{tr(caseLabel(w))}</span></div>
    <div className="mixMeta">{tr('结构件焊接|Frame welding')} / {stationId}　{tr('模拟批次|Sample batch')} × {batchSize}</div>
    <div className="waFacts">
      <span>{tr('原耗时|Original')}<b>{normal} s</b></span>
      <span>{tr('目标|Target')}<b>≤ {goal} s</b></span>
      <span>{tr(w.report?'试运行|Trial':'工程预估|Estimate')}<b>{p?cycle+' s':'—'}</b></span>
    </div>
    <p>{w.report?tr('试运行已回报 · 夹紧确认比预估多用 |Reported · Clamp confirmation added ')+(cycle-p.total)+' s':
      p?tr('自动化工程部已回传方案，待确认试运行。|Automation plan received. Trial pending.'):
      tr('机器人 B 等待过长，滑轮架有延迟交付风险。|Robot B waits too long. Frame delivery is at risk.')}</p>
    <p>{tr(w.report?'按试运行估算|From trial':p?'按方案估算|Estimated':'当前预计|Forecast')} · {tr(margin<0?'本批超时|Batch late by':'本批余量|Batch slack')} {Math.abs(margin)} s</p>
    {!p?<button className="waPrimary" onClick={issue}>{tr(w.requested?'查看自动化改善任务|Review automation request':'发起改善并前往自动化工程部|Request automation study')}<IconArrowRight/></button>:<>
      <button className="waPrimary" onClick={trial}>{tr(w.report?'回看车间试运行|Replay shop trial':w.dispatched?'继续车间试运行|Resume trial':'派至结构件焊接试运行|Dispatch welding trial')}<IconArrowRight/></button>
      {impact&&<div className="waImpact">
        <h4>{tr(w.report?'按试运行耗时模拟排产|Based on trial':'按工程预估模拟排产|Based on study')}</h4>
        <p>{tr('共享工位等待|Queue wait')} {impact.before.wait} → {impact.after.wait} min　{tr('延期工单|Late orders')} {impact.before.late} → {impact.after.late}</p>
        <p>{tr('周产量|Weekly output')} {impact.before.output} → {impact.after.output}　{tr('按期签收|On-time receipts')} {impact.before.received} → {impact.after.received}</p>
        {impact.before.received===impact.after.received&&<p>{tr('签收数量不变，仍需核对备料和下游排队。|No receipt gain. Review kits and downstream queues.')}</p>}
        <button className="waPlain" onClick={()=>ctx.followOrder(null,'plan')}>{tr('查看多订单排产与瓶颈|Review mixed schedule')}</button>
      </div>}
      {w.report&&!applied&&missed&&<>
        <p className="waWarning">{tr('试运行超出目标|Above target')} {w.report-goal} s · {tr('建议退回优化|Revision recommended')}</p>
        <button className="waPrimary" onClick={()=>{weldAction('revise');visitWeld(true)}}>{tr('退回自动化工程部优化|Return for revision')}</button>
        {w.report<(accepted?.seconds||normal)&&<label><input type="checkbox" checked={consent} onChange={ev=>approve(ev.target.checked)}/>{tr('已复核交期影响，同意有条件采纳本版|Reviewed capacity impact. Approve exception.')}</label>}
      </>}
      {w.report&&<button className="waPrimary" disabled={applied||missed&&!consent} onClick={()=>ctx.orderAct('',missed?'waiver':'adopt',{revision:w.revision,reason:consent?'capacityReviewed':null})}>
        {tr(applied?accepted.exception?'已特批采用|Exception adopted':'已计入排产|Applied':missed?'确认特批采用|Approve exception':'采用试运行耗时|Apply measured time')} · R{w.revision} · {w.report} s</button>}
      <button className="waPlain" onClick={()=>visitWeld(true)}>{tr('查看工程方案|Inspect engineering plan')} · R{w.revision}</button>
    </>}
    <p>{tr('当前耗时|Active time')} {accepted?.seconds||normal} s · {tr('已签发的工艺卡保留原工时。|Issued routing times stay frozen.')}</p>
    <small>{tr('按单件耗时推算该工位，整机排产仍需核对零件是否备齐。|Cell projection only. Check kit availability separately.')}</small>
  </section>
}
export function WeldEntry({ctx}){
  const {tr,engineering,openWeld,visitWeld}=ctx,w=engineering.weldCase
  return <button className="glass" onClick={()=>w?.dispatched?openWeld('trial'):visitWeld(false)}>
    <IconRobot/>{tr(w?.dispatched?'滑轮架双机试运行|Dual robot trial':'滑轮架焊接改善|Frame welding study')}</button>
}

export function AutomationOffice({ctx,id}){
  const {tr,engineering:e,openDesk,followOrder}=ctx,w=e?.weldCase||{}
  const issues=issuesFor(e),orders=activeOrders(e).filter(o=>!o.cancelled&&o.route.slice(o.cursor).some(step=>step.code==='WELD'))
  const waiting=orders.filter(o=>o.hold||o.recheck||!o.dispatched||currentStep(o)?.code!=='WELD')
  if(id===0)return orders.length?<button className="coordEntry" onClick={()=>followOrder((waiting[0]||orders[0]).id)}>
    <IconRobot/><span><b>{tr('焊接工作站备料|Welding kits')}</b><small>{tr('待到位或复验|Pending or blocked')} {waiting.length} / {orders.length}</small></span><IconChevronRight/></button>:null
  return <>
    {id===2&&issues.map(o=><button className="coordEntry" key={o.id} onClick={()=>followOrder(o.id)}>
      <IconRobot/><span><b>{tr(stages[currentStep(o).stage])} · {tr('设备异常|Cell exception')}</b><small>{o.id} · {o.doc}</small></span><IconChevronRight/></button>)}
    {(id===1||id===2&&w.packet)&&<button className="coordEntry" onClick={()=>openDesk(id,'weld')}>
      <IconRobot/><span><b>{tr(id===1?'焊接产能与交期|Welding capacity':'工作站试运行|Cell trial')} · {stationId}</b>
      <small>{tr(caseLabel(w))}　{tr('现行|Active')} {e?.factory?.weld?.seconds||600} s · {tr('目标|Goal')} {goal} s</small></span><IconChevronRight/></button>}
  </>
}
