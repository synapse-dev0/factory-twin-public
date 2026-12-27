import {revisionTag} from './designPolicy'
import React from 'react'
import {IconArrowUpRight,IconSend,IconCheck,IconChevronRight} from '@tabler/icons-react'
import {departments} from './engineeringFlow'
import {acknowledgeTrial,outdated,requestTrial,returnTrial,ticketFor,trialEligible,trialStudy} from './trialRequests'
import {pilotLabel} from './ncPlan'
import './trialHandoff.css'

const rev=t=>revisionTag(t.study.p)
function Summary({ticket:t,tr}){
  const a=t.report
  return <div className="tpResult">
    <span>{tr(t.from?'预孔|Pilot bores':'图纸孔径|Design bores')} {pilotLabel(trialStudy(t).row)||tr('无孔|None')}　·　{tr('矩形余料|Offcut')} {(a.remnants.reduce((n,[w,h])=>n+w*h,0)/1e6).toFixed(2)} m²</span>
    <span>{tr(t.from?'工艺复核 · 确认预孔与余量后再签发|Process · Review bores and allowance before release':'设计复核 · 对照轮廓与余料评估节材空间|Design · Check profile and offcuts for savings')}</span>
    <span>{a.w} × {a.h} mm · {a.sheets} {tr('张|sheets')} · {a.qty} {tr('件|pcs')}</span>
    <span>{tr('利用率|Yield')} <b>{a.yield.toFixed(1)}%</b> · {tr('预计切割|Est. cut')} {Math.ceil(a.seconds)} s</span>
  </div>
}
export function TrialAction({ctx,r,from,visit}){
  if(!ctx.engineering||!trialEligible(r))return null
  const {tr,s,engineering:e,updateEngineering}=ctx
  const t=ticketFor(e,r,from)
  const active=t&&!outdated(t,e,s.p)
  const send=()=>updateEngineering(old=>requestTrial(old,r,from,s.p))
  const open=()=>{
    const review={brief:t.id,trialId:t.id}
    if(visit)return visit(2,'overview',false,null,review)
    ctx.enterLab(2,false)
    ctx.set({lab:{section:2,current:2,tool:'',review},businessOverview:true})
  }
  const blocked=from===1&&r.block[1]
  return <div className="tpAction">
    {active&&<>
      <button onClick={open}><IconArrowUpRight/>{t.id} · {tr(t.report?'查看排样结果|View trial result':'前往套料编程部|Go to Nesting')}</button>
      {t.report&&<Summary ticket={t} tr={tr}/>}
    </>}
    {(!active||t.report)&&<button onClick={send} disabled={!!blocked} title={blocked?tr('请先处理工艺冲突|Resolve process conflicts first'):undefined}>
      <IconSend/>{tr(active?'重新申请排样|Request another trial':from?'发送工艺要求至套料编程部排样|Request process trial from Nesting':'发送图纸至套料编程部排样|Request drawing trial from Nesting')}
    </button>}
    {!active&&from===1&&<small>{tr('沿用当前工艺参数，模拟排样不会签发工艺卡。|Use current parameters without releasing a process card.')}</small>}
  </div>
}

export function TrialList({ctx,from,visit,update,model}){
  const {engineering:e,tr,s}=ctx
  const receiver=from==null
  const tickets=(e.trials||[]).filter(t=>receiver||t.from===from&&(model==null||t.study.model===model))
  if(!tickets.length)return null
  const status=t=>outdated(t,e,s.p)?2:t.report?1:0
  tickets.sort((a,b)=>status(a)-status(b))
  return <section className="tpList">
    <h4>{tr(receiver?'部门排样申请|Department requests':'排样申请与反馈|Drawing trials and results')}<small>{tickets.length}</small></h4>
    {tickets.map(t=>{
      const r=t.study,selected=receiver&&s.lab.review?.trialId===t.id
      const state=status(t)
      const open=()=>{
        if(receiver)return update({review:selected?{drawings:true}:{trialId:t.id,brief:t.id}})
        visit(2,'overview',false,null,{trialId:t.id,brief:t.id})
      }
      return <div key={t.id} className="tpRow" data-active={!!selected}>
        <button onClick={open} aria-expanded={receiver?selected:undefined}>
          <span>{t.id}　{tr(r.product)} · {tr(r.part.label)}
            <small>{receiver?tr(departments[t.from])+' · ':''}{r.part.id} · {rev(t)} · {r.part.material} / {r.thick} mm</small>
          </span>
          <b>{tr(state===2?'参数已变更|Outdated':state===1?'已反馈|Returned':'待排样|Pending')}</b><IconChevronRight/>
        </button>
        {selected&&<div className="tpDetail">
          <span>{r.part.size} mm · {tr(t.from?'工艺预孔|Pilot bores':'图纸孔径|Design bores')}　{pilotLabel(trialStudy(t).row)||tr('无孔|None')}</span>
          {state===2?<span>{tr('请发起部门按当前参数重新申请。|Request a new trial for the revised input.')}</span>:
            <span>{tr(t.report?'从上方工作台复核已反馈的排样。|Open the workbench to inspect the returned layout.':'从上方工作台模拟排样，结果反馈至|Open the workbench and return results to ')}{!t.report&&tr(departments[t.from])}</span>}
        </div>}
        {(selected||!receiver)&&t.report&&<Summary ticket={t} tr={tr}/>}
        {state===1&&!receiver&&!t.reviewed&&<button onClick={()=>ctx.updateEngineering(e=>acknowledgeTrial(e,t.id,from,s.p))}>{tr('确认已阅 · 保留原图与工艺|Acknowledge without modifying inputs')}<IconCheck/></button>}
        {t.reviewed&&<small>{tr('申请部门已阅|Reviewed by requester')}</small>}
      </div>
    })}
  </section>
}
export function TrialReply({ctx,ticket:t,review,visit,nc}){
  const {s,tr,engineering:e,updateEngineering}=ctx
  const prior=outdated(t,e,s.p)
  const send=()=>updateEngineering(old=>returnTrial(old,t.id,review.draft,s.p))
  return <div className="tpReply">
    {prior?<p>{tr('原图或工艺已变更，请重新申请排样。|Inputs changed. Request a new trial.')}</p>:
      !t.report?<button className="rdIssue" disabled={nc.blocked} onClick={send}>{tr('反馈排样结果至|Send results to ')}{tr(departments[t.from])}<IconSend/></button>:
      <span role="status"><IconCheck/>{tr('已反馈至|Returned to ')}{tr(departments[t.from])}</span>}
    <button className="tpBack" onClick={()=>visit(t.from,'overview')}>{tr('查看|View ')}{tr(departments[t.from])}{tr('的申请与反馈| requests')}<IconArrowUpRight/></button>
  </div>
}
