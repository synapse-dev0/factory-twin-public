import React from 'react'
import {IconAlertTriangle,IconCheck,IconChevronRight,IconArrowUp,IconArrowDown,IconPlus,IconMinus,IconFileDescription,IconArrowRight} from '@tabler/icons-react'
import {inspectionSlots,processPlan} from './processPlan'
import {processCard,inspectionSize} from './processReview'
import {Choices} from './TeamStudies'
import {referenceStudy} from './processCatalog'

import {SetupForm,QualityForm,ProductionComparison,RouteOptions} from './ManufacturingPanel'

const sections=[
  ['route','路线编制|Routing'],['params','工序参数|Parameters'],['fixture','工装设计|Fixture'],['quality','质量计划|Quality'],['verify','方案验证|Validation']
]
export function Modes({tr,review,edit,r,verify,seek}){
  return <div className="pwModes" role="group" aria-label={tr('工艺设计|Process design')}>
    {sections.map(([key,name])=><button key={key} aria-pressed={(review.tab||'params')===key}
      data-rd-verify={key==='verify'?'':undefined} disabled={key==='fixture'&&!!r.source}
      onClick={key==='verify'?verify:key==='fixture'?()=>seek('fixture','fixture'):
        key==='quality'?()=>seek(r.source===1?'receive':'check','quality'):()=>edit({tab:key,card:false})}>
      {tr(name)}{key==='verify'&&r.block[1]&&<IconAlertTriangle/>}
    </button>)}
  </div>
}

function RouteForm({tr,plan,r,card,changeRoute,seek}){
  const {settings:p,op,steps}=plan
  const slots=inspectionSlots(r)
  const gate=slots.indexOf(p.gateAfter)
  const stageName=id=>tr(steps.find(s=>s.id===id)?.name)
  const move=dir=>changeRoute({gateAfter:slots[gate+dir]},'gate')
  const toggleSemi=()=>changeRoute({semi:!p.semi,gateAfter:p.gateAfter==='semi'?slots[0]:p.gateAfter},
    p.semi?slots[0]:'semi')
  const toggleGate=()=>changeRoute({gateAfter:gate>=0?'':slots[0]},gate>=0?p.gateAfter:'gate')
  return <>
    {r.source!==3&&<>
      <h4>{tr('制造方式|Sourcing')}</h4>
      <Choices tr={tr} label="制造方式|Source" values={['厂内自制|In-house','委托外协|Subcontract']} value={r.source}
        select={source=>{if(source!==r.source)changeRoute({source},source?'contract':'stock')}}/>
    </>}
    <RouteOptions {...{p,r,tr,changeRoute}}/>
    {r.source!==1&&<>
      <h4>{tr('增减工序|Optional operations')}</h4>
      <div className="pwAdd">
        {[[p.semi,'半精加工|Semi-finish',toggleSemi],[gate>=0,'中间检验|Interim check',toggleGate]].map(([on,label,toggle])=>{
          const Symbol=on?IconMinus:IconPlus
          return <button key={label} aria-pressed={!!on} onClick={toggle}>
            <Symbol/>{tr(on?'移除|Remove ':'添加|Add ')}{tr(label)}
          </button>
        })}
      </div>
    </>}
    <h4>{tr('工序顺序|Sequence')}<span>{card.rows.length} {tr('道工序|operations')}</span></h4>
    <div className="pwSequence">
      {card.rows.map(step=>{
        const hot=op.code===step.code
        return <div key={step.id} data-hot={hot}>
          <button className="pwStepName" onClick={()=>seek(step.focus)}
            title={tr('调整此工序参数|Edit this operation')}>
            <code>{step.code}</code><span>{tr(step.name)}{step.id==='gate'&&<small>{tr('安排在|After ')}{stageName(p.gateAfter)}{tr('后| ')}</small>}</span>
            <IconChevronRight/>
          </button>
          {step.id==='gate'&&<div className="pwMove">
            <button disabled={gate<=0} aria-label={tr('提前中间检验|Move inspection earlier')} onClick={()=>move(-1)}><IconArrowUp/></button>
            <button disabled={gate>=slots.length-1} aria-label={tr('推迟中间检验|Move inspection later')} onClick={()=>move(1)}><IconArrowDown/></button>
          </div>}
        </div>
      })}
    </div>
    <p>{tr(r.source===1?'外协件按签发图纸提出交付要求，到货后复核尺寸。|Specify the issued drawing and inspect on receipt.':
      gate>=0?'用上下箭头调整检验时点，模型显示该工序完成时的尺寸。|Move the check with the arrows. The model shows the size at that stage.':
      '半精加工分两次去除余量。添加中间检验后，可调整检验时点。|Split the finishing stock into two cuts or insert a movable inspection.')}</p>
  </>
}

function Validation({r,tr,plan,card,initial,checks,seek,review,edit}){
  const {settings:p}=plan
  const issues=checks.filter(a=>a.issue)
  const delta=card.seconds-initial.seconds
  const compare=initial.rows[0].id===card.rows[0].id
  const metric=(name,key)=><div key={key}>
    <span>{tr(name)}</span><span>{compare?(initial[key]||'—'):'—'}</span><b data-changed={!compare||initial[key]!==card[key]}>{card[key]||'—'}</b>
  </div>
  return <>
    <div className={'pwCheckState'+(issues.length?' issue':'')} role="status">
      {issues.length?<IconAlertTriangle/>:<IconCheck/>}
      {issues.length?issues.length+tr(' 项工艺冲突| process conflicts'):tr('未发现规则冲突|No rule conflicts')}
    </div>
    {issues.map(a=><button key={a.id} className="pwFix" onClick={()=>seek(a.id,a.id==='fixture'?'fixture':null)}>
      <span><b>{tr(plan.steps.find(step=>step.id===a.id).name)}</b>{tr(a.issue)}</span><IconChevronRight/></button>)}
    <div className="pwCompare">
      <div><span>{tr('方案对比|Compare')}</span><span>{tr('原方案|Original')}</span><span>{tr('当前方案|Current')}</span></div>
      {r.source!==1&&<>
        {metric('毛坯|Blank','blank')}
        {metric(r.row?'预孔|Pilot':'粗加工|Rough','pilotSize')}
        {metric('单边余量|Stock/side','allowance')}
        {metric('允许偏差|Deviation','tolerance')}
        {(p.semi||initial.intermediate)&&metric('半精加工|Semi','intermediate')}
        {(p.gateAfter||initial.gate)&&metric('中检尺寸|Interim size','gateTarget')}
        {(p.gateAfter||initial.gate)&&metric('中检方法|Interim test','gate')}
        {metric('精加工|Finish','finish')}
        {r.row&&metric('定位基准|Datum','setup')}
        {r.row&&metric('施焊|Welding','weld')}
      </>}
      {metric('终检|Final check','test')}
      <div><span>{tr(r.source===1?'验收估时|Receipt':'单件估时|Time/part')}</span><span>{compare?initial.seconds+' s':'—'}</span>
        <b data-changed={!!delta}>{card.seconds} s</b></div>
    </div>
    <p>{compare&&delta!==0&&<b className="pwCyan">{delta>0?'+':''}{delta} s　</b>}
      {tr('按示例工时累加，不含等待和转运。|Illustrative times exclude waiting and transfer.')}</p>
    <h4>{tr('校核项目|Review points')}<span>{tr('点击定位工序|Select to inspect')}</span></h4>
    <div className="pwAudit">
      {checks.map(a=><button key={a.id} aria-current={a.id===plan.op.id?'step':undefined} data-issue={!!a.issue} onClick={()=>seek(a.id)}>
        {a.issue?<IconAlertTriangle/>:<IconCheck/>}<span>{tr(a.title)}</span><b>{tr(a.value)}</b><IconChevronRight/>
      </button>)}
    </div>
    <button className="pwCardLink" aria-expanded={!!review.card} disabled={!!issues.length}
      onClick={()=>edit({card:!review.card})}><IconFileDescription/>
      {tr(review.card?'收起工艺卡|Close card':'预览工艺卡|Preview process card')}<IconChevronRight/></button>
    {review.card&&!issues.length&&<div className="pwSheet" ref={el=>{
      if(el&&!el.dataset.shown){el.dataset.shown='1';el.scrollIntoView({block:'nearest'})}
    }}>
      <h4>{tr('工艺过程卡|Process card')}<code>{r.part.id}</code></h4>
      <p>{r.part.material} · {r.part.size} mm</p>
      {card.rows.map(a=><div key={a.id}>
        <strong>{a.code}　{tr(a.name)}<span>{a.seconds!=null&&a.seconds+' s'}</span></strong>
        <small>{a.detail}</small>
      </div>)}
    </div>}
  </>
}

export function ProcessInspector({ctx,r,plan,teamData,review,edit,visit,seek,verify,checks,patch,Adjustment,children}){
  const {tr}=ctx
  const {op}=plan
  const tab=review.tab||'params'
  const card=processCard(r,plan,tr)
  let initial=card,original=r
  if(tab==='verify'&&review.draft){
    original=review.reference?referenceStudy({...review,draft:null},ctx.s.p):(teamData.records.get(r.p.job)||r)
    initial=processCard(original,processPlan(original),tr)
  }
  const issue=checks.find(a=>a.issue)
  const changeRoute=(values,id,target="route")=>visit(1,'route',false,null,{...review,
    draft:{...review.draft,...values},op:id,lockStep:null,dimension:null,bore:null,card:false,tab:target})
  const active=card.rows.find(a=>a.code===op.code)
  const showTime=active.seconds!=null
  return <>
    <div className="pwCurrent">
      <div><code>OP {op.code}</code><strong>{tr(op.name)}</strong>
        {showTime&&<small>{tr('估时 |Est. ')}{active.seconds} s</small>}</div>
      {tab!=='params'&&<button onClick={()=>edit({tab:'params'})}>
        {op.id==='gate'?inspectionSize(r,plan)+' mm':active.detail}<IconArrowRight/>
      </button>}
    </div>
    {tab==='route'?<RouteForm {...{tr,plan,r,card,changeRoute,seek}}/>:
      tab==='fixture'&&op.id==='fixture'?<SetupForm {...{r,review,patch,tr,edit,Adjustment}}>{children}</SetupForm>:
      tab==='quality'&&plan.sampling?<QualityForm {...{r,tr,plan,seek}} patch={delta=>{
        if(delta.gateAfter===''&&op.id==='gate')changeRoute({...delta},'check','quality')
        else patch(delta)
      }}>{children}</QualityForm>:
      tab==='verify'?<><ProductionComparison base={original} r={r} ctx={ctx}/><Validation {...{r,tr,plan,card,initial,checks,seek,review,edit}}/></>:<>
        <h3>{tr(op.caption)}</h3>
        {children}
      </>}
    {tab!=='verify'&&<button className={'pwSummary'+(issue?' issue':'')} onClick={verify}>
      <span>{issue?<IconAlertTriangle/>:<IconCheck/>}{tr(issue?'有冲突，查看原因|Resolve conflict':'查看方案对比|Compare plans')}</span>
      <span>{tr(r.source===1?'验收 |Receipt ':'单件估时 |Est. ')}{card.seconds} s<IconChevronRight/></span>
    </button>}
  </>
}
