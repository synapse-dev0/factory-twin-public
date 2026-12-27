import React from 'react'
import {IconCompass,IconCheck,IconChevronDown,IconX,IconArrowUpRight,IconArrowRight,IconRotateClockwise,IconBulb,IconCircleCheck} from '@tabler/icons-react'
import {onboardingSteps,onboardingSummary,activeTipFor} from './campusOnboarding'

export function CampusGuideToggle({s,tr,set}){
  const {completed,total,allDone}=onboardingSummary(s.onboarding)
  const label=tr('新手探索|Quick start')
  return <button className={'campusGuideTrigger'+(allDone?' allDone':'')} aria-expanded={!!s.guideOpen}
    aria-label={label} title={tr('厂区新手探索|Factory quick start')}
    onClick={()=>set({guideOpen:!s.guideOpen,engineer:false,menu:false,sceneMenu:false,pop:false})}>
    <IconCompass/>
    <code>{completed}/{total}</code>
    {!allDone&&<i className="guideDot" aria-hidden="true"/>}
  </button>
}

export function CampusGuide({ctx,floating}){
  const {s,tr,set,go,start,openRegion,resetOnboarding}=ctx
  const {completed,total,allDone}=onboardingSummary(s.onboarding)
  const done=s.onboarding?.done||{}
  const open=!!s.guideOpen
  if(!floating&&!open)return null

  function jump(id){
    if(id==='layers'){go(0);set({layer:2,guideOpen:false})}
    else if(id==='office'){go(2,2);set({guideOpen:false})}
    else if(id==='cell'){start(2,0,true,4);set({guideOpen:false})}
    else if(id==='map'){set({atlas:true,guideOpen:false})}
    else if(id==='rd'){set({guideOpen:false});openRegion()}
  }

  return <aside className={'campusGuide '+(floating?'floating':'docked')+(open?' isOpen':'')+(allDone?' allDone':'')}
    aria-label={tr('厂区探索清单|Factory quick start')}>
    {floating&&<button className="campusGuidePill" aria-expanded={open}
      onClick={()=>set({guideOpen:!open,engineer:false,menu:false,sceneMenu:false,pop:false})}>
      {!allDone&&<i className="guideDot" aria-hidden="true"/>}
      <IconCompass/>
      <b>{tr(allDone?'探索完成|Completed':'新手探索|Quick start')}</b>
      <code>{completed}/{total}</code>
      <IconChevronDown className="guideChevron"/>
    </button>}
    {open&&<div className="campusGuideCard" role="region" aria-label={tr('厂区探索清单|Factory quick start')}>
      <div className="guideHead">
        <div>
          <strong>{tr('厂区探索清单|Factory quick start')}</strong>
          <code>{completed} / {total}</code>
        </div>
        <button className="guideClose" aria-label={tr('收起新手探索|Close quick start')}
          onClick={()=>set({guideOpen:false})}><IconX/></button>
      </div>
      <div className="guideBar" aria-hidden="true"><i style={{width:(completed/total)*100+'%'}}/></div>
      <p className="guideLead">{tr('自由探索自动勾选，点击任意项直达体验|Auto-checks as you explore. Click any step to jump.')}</p>
      <div className="guideSteps">
        {onboardingSteps.map((step,idx)=>{
          const checked=!!done[step.id]
          return <button key={step.id} className={'guideStep'+(checked?' done':'')} onClick={()=>jump(step.id)}>
            <span className="guideBadge">{checked?<IconCheck/>:'0'+(idx+1)}</span>
            <span className="guideText">
              <b>{tr(step.title)}</b>
              <small>{tr(step.desc)}</small>
            </span>
            <IconArrowUpRight className="guideArrow"/>
          </button>
        })}
      </div>
      <div className="guideFoot">
        <span>{tr('演示前可在 ⚙ 场景设置 中一键重置|Reset anytime in ⚙ Scene settings')}</span>
        {completed>0&&<button className="guideResetLink" onClick={resetOnboarding}>
          <IconRotateClockwise/>{tr('重置进度|Reset')}
        </button>}
      </div>
    </div>}
  </aside>
}

export function ContextualTip({ctx}){
  const {s,tr,dismissOnboardingTip}=ctx
  const tip=activeTipFor(s)
  if(!tip)return null
  return <div className={'contextualTip anchor-'+tip.anchor} role="status" aria-live="polite">
    <IconBulb className="tipIcon" aria-hidden="true"/>
    <p>{tr(tip.text)}</p>
    <button className="tipDismiss" aria-label={tr('关闭引导提示|Dismiss tip')} onClick={()=>dismissOnboardingTip(tip.id)}>
      {tr('知道了|Got it')}
    </button>
  </div>
}

export function CausalToast({ctx}){
  const {s,tr,set,runCausalAction}=ctx
  const toast=s.causalToast
  if(!toast)return null
  return <div className="causalToast" role="status" aria-live="polite">
    <IconCircleCheck className="causalIcon" aria-hidden="true"/>
    <span>{tr(toast.text)}</span>
    {toast.action&&<button className="causalAction" onClick={()=>runCausalAction(toast.action)}>
      {tr(toast.cta)}<IconArrowRight/>
    </button>}
    <button className="causalClose" aria-label={tr('关闭提示|Dismiss')} onClick={()=>set({causalToast:null})}>
      <IconX/>
    </button>
  </div>
}
