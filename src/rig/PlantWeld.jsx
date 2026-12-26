import React from 'react'
import {IconArrowRight,IconChevronRight,IconRobot} from '@tabler/icons-react'
import {ticket,stationId,program,caseLabel,baseline,goal,batchSize} from './weldStudy'

export function WeldOffice({ctx,compact}){
  const {tr,engineering,openDesk,visitWeld,weldAction,openWeld}=ctx
  if(ctx.s.lab||!engineering)return null
  const w=engineering.weldCase||{},p=w.packet&&program(w.packet)
  const normal=program().total,cycle=w.report||p?.total||normal
  const margin=(goal-cycle)*batchSize
  if(compact)return <button className="coordEntry" onClick={()=>openDesk(3,'weld')}>
    <IconRobot/><span><b>{tr('滑轮架焊接改善|Frame welding')} · {ticket}</b><small>{tr(caseLabel(w))}　{cycle} s / {tr('件|pc')}</small></span><IconChevronRight/></button>
  function issue(){weldAction('request');visitWeld(true)}
  function trial(){weldAction('dispatch');openWeld('trial')}
  return <section className="mixOffice waOffice">
    <div className="mixCaption"><strong>{tr('滑轮架焊接改善|Frame welding')} · {ticket}</strong><span>{tr(caseLabel(w))}</span></div>
    <div className="mixMeta">{tr('结构件焊接|Frame welding')} / {stationId}　{tr('模拟批次|Sample batch')} × {batchSize}</div>
    <div className="waFacts">
      <span>{tr('原节拍|Original')}<b>{normal} s</b></span>
      <span>{tr('目标|Target')}<b>≤ {goal} s</b></span>
      <span>{tr(w.report?'试运行|Trial':'工程预估|Estimate')}<b>{p?cycle+' s':'—'}</b></span>
    </div>
    <p>{w.report?tr('试运行已回报 · 夹紧确认比预估多用 |Reported · Clamp confirmation added ')+(cycle-p.total)+' s':
      p?tr('自动化工程部已回传方案，待确认试运行。|Automation plan received. Trial pending.'):
      tr('机器人 B 等待过长，滑轮架有延迟交付风险。|Robot B waits too long. Frame delivery is at risk.')}</p>
    <p>{tr(w.report?'按试运行估算|From trial':p?'按方案估算|Estimated':'当前预计|Forecast')} · {tr(margin<0?'本批超时|Batch late by':'本批余量|Batch slack')} {Math.abs(margin)} s</p>
    {!p?<button className="waPrimary" onClick={issue}>{tr(w.requested?'查看自动化改善任务|Review automation request':'发起改善并前往自动化工程部|Request automation study')}<IconArrowRight/></button>:<>
      <button className="waPrimary" onClick={trial}>{tr(w.report?'回看车间试运行|Replay shop trial':w.dispatched?'继续车间试运行|Resume trial':'派至结构件焊接试运行|Dispatch welding trial')}<IconArrowRight/></button>
      {w.report&&<button className="waPrimary" disabled={engineering.factory?.weld?.revision===w.revision&&engineering.factory?.weld?.seconds===w.report} onClick={()=>ctx.orderAct('','adopt')}>
        {tr(engineering.factory?.weld?.revision===w.revision?'已计入排产|Applied':'采纳试运行节拍|Apply measured cycle')} · {normal} → {w.report} s</button>}
      <button className="waPlain" onClick={()=>visitWeld(true)}>{tr('查看工程方案|Inspect engineering plan')} · R{w.revision}</button>
    </>}
    <small>{tr('按单件节拍推算该工位，整机排产仍需核对齐套。|Cell projection only. Check kit availability separately.')}</small>
  </section>
}
export function WeldEntry({ctx}){
  const {tr,engineering,openWeld,visitWeld}=ctx,w=engineering.weldCase
  return <button className="glass" onClick={()=>w?.dispatched?openWeld('trial'):visitWeld(false)}>
    <IconRobot/>{tr(w?.dispatched?'滑轮架双机试运行|Dual robot trial':'滑轮架焊接改善|Frame welding study')}</button>
}
export function WeldBrief({ctx,selected,choose}){
  const {tr,engineering}=ctx,w=engineering.weldCase
  const p=program(w?.packet||w?.draft||baseline)
  return <button className="mixBrief" aria-pressed={selected} onClick={choose}>
    <span>{tr('制造办公室 · 节拍改善|Plant office · Cycle study')}<code>{ticket}</code></span>
    <strong>{tr('滑轮架焊接工作站|Sheave frame welding cell')} · {stationId}</strong>
    <small>{tr(caseLabel(w))}　{w?.report||p.total} s / {tr('件|pc')}　{tr('目标|Target')} ≤ {goal} s</small>
  </button>
}
