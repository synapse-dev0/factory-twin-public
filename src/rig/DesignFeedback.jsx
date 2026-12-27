import React from 'react'
import {adviceTypes,adviceFor,answerAdvice,flagDrawing} from './designPolicy'
import {projectOf,studyProject,done} from './engineeringProjects'
import {departments} from './engineeringFlow'

export function FeedbackButton({ctx,r,k,visit}){
  const {tr,updateEngineering,engineering:e}=ctx
  const p=projectOf(e,r.model,r.p.job),advice=adviceFor(e,p)
  if(!done(p,0)||done(p,4)||done(p,k)||k>3||k>1&&!done(p,1))return null
  if(advice)return <div className="diContext">{advice.id} · {tr('等待研发复核|Awaiting R&D')}
    <button className="prJump" onClick={()=>visit(0,'design',false,0,{model:p.model,job:p.job})}>{tr('查看设计要求|Review drawing')}</button></div>
  return <button className="diAsk" onClick={()=>updateEngineering(old=>flagDrawing(old,projectOf(old,p.model,p.job),k))}>
    {tr(adviceTypes[k][0])} · {tr('反馈产品研发部|Request R&D review')}</button>
}

export function DesignFeedback({ctx,model,visit,checking,r}){
  const {tr,engineering:e,s,updateEngineering}=ctx
  return e.designNotes?.map(a=>{
    if(a.model!==model||a.resolved||checking&&a.job!==r.p.job)return null
    const p=projectOf(e,model,a.job)
    if(adviceFor(e,p)!==a)return null
    const file=studyProject(p,s.p)
    return <div key={a.id} className="rdAssignment">
      <small>{a.id} · {tr(departments[a.from])} · {file.part?.id||file.key} · {a.tag}</small>
      <p>{tr(adviceTypes[a.from][1])}</p>
      <div className="diViews">
        <button onClick={()=>ctx.openProduct(model,false,file)}>{tr('定位并改版|Revise drawing')}</button>
        <button onClick={()=>{
          updateEngineering(old=>answerAdvice(old,a.id,'retain'))
          visit(a.from,['','route','program','robot'][a.from],false,0,{model,job:p.job,mixed:false})
        }}>{tr('维持原图并反馈|Retain and reply')}</button>
      </div>
    </div>
  })
}
