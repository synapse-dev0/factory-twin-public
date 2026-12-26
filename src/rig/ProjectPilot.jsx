import {WorkbenchBack,HudTitle,HudOpen} from './Hud'
import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'
import {IconArrowRight,IconChevronLeft,IconCalendarTime,IconCheck,IconSparkles,IconMaximize,IconRotateClockwise,IconFocus2,IconArrowsDiagonal,IconArrowsDiagonalMinimize2,IconChevronRight,IconAlertTriangle,IconPlayerPlayFilled,IconPlayerPauseFilled} from '@tabler/icons-react'
import {TwinMark} from '../TwinMark'
import {programInfo,recordOf,schedule,comparePM,budgets,projectTab,life,stagesPM,strategyNames,batchOf} from './projectPlan'
import {ProgramCards} from './ProjectHub'
import './automationBench.css'
import './projectPilot.css'

const tabs={impact:'变更影响|Impact',ai:'AI 协调|AI plans',review:'联合评审|Review',pilot:'试制跟踪|Pilot'}
const cost=n=>'¥'+n.toLocaleString('en-US')
const percent=x=>x*100+'%'
const delay=(p,tr)=>p.late>0?tr('延期 |Late ')+p.late+tr(' 天| d'):p.late===0?tr('按期|On time'):tr('提前 |Early ')+(-p.late)+tr(' 天| d')
const facts=[
  ['核对焊接定位基准|Verify frame datums','复核夹具和装配间隙|Check clearance','复核下料文件|Verify cutting file','复核焊接节拍|Check cycle','确认工位窗口|Check availability'],
  ['比对马达接口|Check motor interface','核定安装基准|Check mounting datums',null,null,'确认供货批次与齐套|Verify delivery'],
  ['更新板厚与物料清单|Update thickness and BOM','检查夹具间隙与坡口|Check clamp clearance and bevel','更换板厚组，重做试排|Renest by thickness','复核焊枪避让与节拍|Check clearance and cycle','隔离旧版件，核对新料|Verify stock by revision']
]
const plans=['保留原有验证顺序，不追加资源。|Keep sequence and staffing.',
  '工装复核后并行校验下料程序和焊接轨迹，需共享同版基准。|Check NC and welding in parallel using a common revision.',
  '增派工装工程师，复核缩短 1 天。下料与焊接并行验证，需两组人员同期到位。|Extra fixture support saves one day. Reserve teams for parallel NC and welding checks.']
const miniPlans=[plans[0],'同步安排到货和试装方案，需提前锁定供货规格。|Confirm supply early to prepare fit checks in parallel.','增加试装方案人手，同时预约到货。|Add fit support and reserve delivery.']

function Gantt({tr,r,p,active,pick,wide,expand,act,drag}){
  const days=Math.max(18,p.finish+1,p.due+2),draft=r.phase==='draft'
  const begin=(e,row)=>{
    if(!draft||e.button!==0)return
    const el=e.currentTarget
    el.setPointerCapture(e.pointerId)
    drag.current={x:e.clientX,step:el.parentElement.clientWidth/days,base:r.lags[row.id]||0,id:row.id}
  }
  const move=e=>{
    const d=drag.current
    if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
    const days=Math.max(0,Math.min(6,d.base+Math.round((e.clientX-d.x)/d.step)))
    if(days!==(r.lags[d.id]||0))act('lag',{id:d.id,days})
  }
  const change=(id,days)=>act('lag',{id,days})
  const pos=x=>percent(x/days)
  return <section className="pmChart" data-edit={draft} style={{'--due':pos(p.due),'--day':pos(1),'--rows':p.rows.length}}>
    <div className="pmBar">
      <b><IconCalendarTime/>{tr('多部门甘特图|Department schedule')}</b>
      <span className="pmLegend"><i/>{tr('关键路径|Critical')}　<i/>{tr('非关键任务|Other tasks')}</span>
      <small>{tr(draft?'拖动任务条调整等待天数，后续任务随之顺延|Drag to change waits and shift dependent tasks':'已锁定项目计划|Schedule locked')}</small>
      <strong>{tr('目标|Due')} D+{p.due}</strong>
      {draft&&<button onClick={()=>act('reset')}><IconRotateClockwise/>{tr('重置排期|Reset plan')}</button>}
      <button aria-expanded={wide} onClick={()=>expand(!wide)}>{wide?<IconArrowsDiagonalMinimize2/>:<IconArrowsDiagonal/>}{tr(wide?'收起|Restore':'展开|Expand')}</button>
    </div>
    <div className="pmGrid">
      <div className="pmLine pmDays"><span>{tr('部门|Department')}</span><span>{tr('任务|Task')}</span>
        <div>{Array.from({length:days},(_,i)=><small key={i} style={{width:pos(1)}}>{days<26||i%2===0?i+1:''}</small>)}</div><span>{tr('完成日|Finish')}</span></div>
      <svg className="pmDeps" viewBox={'0 0 1000 '+p.rows.length*100} preserveAspectRatio="none" aria-hidden="true">
        {p.rows.map((row,j)=>row.deps.map(id=>{
          if(!wide&&row.id!==active.id&&id!==active.id)return null
          const a=p.rows.findIndex(t=>t.id===id),x=p.rows[a].end/days*1000,y=a*100+50
          const end=row.start/days*1000,b=j*100+50
          return <path key={row.id+'-'+id} vectorEffect="non-scaling-stroke" data-hot={id===active.id||row.id===active.id}
            d={'M '+(x-7)+' '+y+' H '+x+' V '+((y+b)/2)+' H '+end+' V '+b+' H '+(end+6)}/>
        }))}
      </svg>
      {p.rows.map(row=><div key={row.id} className="pmLine" data-active={row.id===active.id} data-related={active.deps.includes(row.id)}>
        <button onClick={()=>pick(row.id)}>{tr(row.dept)}</button>
        <button onClick={()=>pick(row.id)}>{tr(row.label)}</button>
        <div className="pmTrack">
          <button className="pmBand" data-critical={row.critical} style={{left:pos(row.start),width:pos(row.duration)}} aria-pressed={row.id===active.id}
            title={tr(row.output)} aria-label={tr(row.dept)+' · '+tr(row.label)+' D'+(row.start+1)+'–'+row.end}
            onPointerDown={e=>begin(e,row)} onPointerMove={move} onLostPointerCapture={()=>drag.current=null}
            onKeyDown={e=>{if(draft&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(row.id);change(row.id,(r.lags[row.id]||0)+(e.key==='ArrowLeft'?-1:1))}}}
            onClick={()=>pick(row.id)}>{r.evidence.includes(row.id)?<IconCheck/>:row.duration+tr(' 天| d')}</button>
        </div><code data-late={row.end>p.due}>D+{row.end}</code>
      </div>)}
    </div>
  </section>
}

function Analysis({tr,info,r,p,act,active,pick}){
  return <>
    <div className="pmKicker">{tr(info.subject)} <code>R{r.revision}</code></div>
    <div className="pmChange"><span>{tr('现行|Current')}<b>{info.from}</b></span><IconArrowRight/><span>{tr('拟变更|Proposed')}<b>{info.to}</b></span>
      {info.model===2&&<button onClick={()=>pick(2)}>{tr('对比板件|Compare')}</button>}</div>
    {info.model===2&&<div className="pmMass">
      <span>{info.file.base.material} · {info.file.base.dims.slice(0,2).join(' × ')} mm · {info.file.base.qty} {tr('件|pcs')}</span>
      <strong>{tr('单机估算|Est. per machine')} {info.massChange>=0?'+':''}{info.massChange} kg</strong></div>}
    <p>{tr(info.summary)}</p>
    <h4>{tr('生效批次|First affected lot')} <code>{batchOf(info.model,r)}</code></h4>
    <div className="pmSeg">{['本批试制|Current lot','下批切换|Next lot'].map((name,id)=><button key={id} disabled={r.phase!=='draft'} aria-pressed={r.batch===id} onClick={()=>act('batch',{id})}>{tr(name)}</button>)}</div>
    <p>{tr(r.batch?'本批沿用原版。下批另等 2 天安排试制，目标日期不变。|Current WIP keeps the old revision. Next lot adds two days.':'隔离受影响的旧版件，评估返工或留用。试制件单独追踪。|Hold old parts for disposition. Trace the pilot separately.')}</p>
    <h4>{tr('受影响部门|Affected teams')} <code>{p.required.length}</code></h4>
    {p.rows.filter(row=>row.id<5).map(row=><button className="pmRow" key={row.id} aria-pressed={active.id===row.id} onClick={()=>pick(row.id)}>
      <b>{tr(row.dept)}</b><span>{tr(facts[info.model][row.id])}</span><IconChevronRight/></button>)}
  </>
}

function Strategies({tr,info,r,p,act}){
  const choices=comparePM(info.model,r),best=choices[0],baseline=choices.find(a=>!a.strategy)
  const details=info.model===1?miniPlans:plans
  return <>
    <div className="pmKicker"><IconSparkles/> {tr('AI 协调建议|AI coordination')} <code>{tr('本地规则模拟|Rule simulation')}</code></div>
    <p>{tr('优先满足目标日期，再比较追加成本。保留手动设置的等待时间。|Meet the target first, then minimize added cost. Retain manual waits.')}</p>
    <h4>{tr('追加预算上限|Extra budget limit')}</h4>
    <div className="pmSeg">{budgets.map(cap=><button disabled={r.phase!=='draft'} key={cap} aria-pressed={r.cap===cap} onClick={()=>act('budget',{cap})}>{cost(cap)}</button>)}</div>
    <div className="pmSuggestion">
      <b>{tr(strategyNames[best.strategy])} · {tr('可缩短|Saves')} {baseline.finish-best.finish} {tr('天|d')}</b>
      <p>{tr(details[best.strategy])}</p>
      <strong data-late={best.late>0}>{best.late>0?tr('最快仍将|Best still ')+delay(best,tr)+tr('，请复核等待时间或协商交期。|. Review holds or due date.'):tr('预计按期完成，需责任部门确认资源。|On time, subject to resource confirmation.')}</strong>
    </div>
    <h4>{tr('选择方案，联动预览排期|Select to preview schedule')}</h4>
    {choices.map((c,n)=><button className="pmChoice" key={c.strategy} disabled={r.phase!=='draft'||c.cost>r.cap} aria-pressed={c.strategy===r.strategy} onClick={()=>act('strategy',{id:c.strategy})}>
      <span><b>{tr(strategyNames[c.strategy])}</b>{!n&&<em>{tr('推荐|Best')}</em>}{r.strategy===c.strategy&&<IconCheck/>}</span>
      <span>{c.cost>r.cap&&tr('超预算 · |Over budget · ')}D+{c.finish}　<strong data-late={c.late>0}>{delay(c,tr)}</strong><code>+ {cost(c.cost)}</code></span></button>)}
    {r.strategy!==best.strategy&&<p>{tr('当前方案|Selected')} · {tr(details[r.strategy])}</p>}
    <p>{tr('模拟增量成本|Estimated extra cost')} {cost(p.cost)}　{tr('评审完成|Review ends')} D+{p.handoff}</p>
  </>
}

import {canCheck} from './projectBridge'
import {pilotId,orderBy} from './factoryOrders'
function Review({ctx,tr,info,r,p,act,active,pick}){
  return <>
    <div className="pmKicker">{tr('验证结果|Verification')} <code>{r.evidence.length} / {p.required.length}</code></div>
    <p>{tr('工程验证与齐套确认收齐后，联合评审可放行一台样机。|All engineering and kit checks are required for one pilot.')}</p>
    {p.rows.filter(a=>a.id<5).map(a=><div className="pmEvidence" key={a.id}>
      <button aria-pressed={active.id===a.id} onClick={()=>pick(a.id)}><span>{tr(a.dept)}<small>{tr(r.results?.[a.id]||a.output)}</small></span></button>
      {r.phase==='assigned'&&p.missing.includes(a.id)?canCheck(r,info.model,a.id)?<span className="flChecks">
        <button onClick={()=>ctx.visitTeam(info.model,a.id)}>{tr('办理|Open')}</button>
        <button onClick={()=>act('check',{id:a.id})}>{tr('模拟回传|Simulate')}</button></span>:<small>{tr('待前序|Waiting')}</small>:
        r.phase==='review'?<button onClick={()=>act('return',{id:a.id})}>{tr('退回复核|Return')}</button>:
        r.evidence.includes(a.id)?<IconCheck/>:<small>{tr('待分派|Pending')}</small>}
    </div>)}
    <p>{tr('试制批次|Lot')} {batchOf(info.model,r)} / R{r.revision} · {tr(strategyNames[r.strategy])}</p>
    {['assigned','review'].includes(r.phase)&&<button className="waPlain" onClick={()=>act('replan')}>{tr('撤销验证并重排|Invalidate checks and replan')}</button>}
    <p>{tr('可进入部门办理或模拟回传。试制版本单独管理，改版后重新验证受影响项。|Open a desk or simulate a check. Pilot revisions reopen affected checks.')}</p>
  </>
}

function Tracking({ctx,tr,r,info,p}){
  const has=['failed','reported','closed'].includes(r.phase)
  return <>
    <div className="pmKicker">{tr(life[r.phase])}<code>{batchOf(info.model,r)} / R{r.revision}</code></div>
    <p>{tr('样机 1 台|One pilot')} · {info.doc} · {info.from} → {info.to}</p>
    {has?<div className="pmSuggestion"><b data-late={r.phase==='failed'}>{tr('装配偏差|Fit deviation')} {r.deviation} mm · {tr(r.phase==='failed'?'超限|Failed':'合格|Passed')}</b>
      <p>{tr('模拟限值|Simulated limit')} ≤ 1 mm · {tr(r.phase==='failed'?'首件检测|Inspection':'试制完成|Pilot finished')} D+{p.rows.find(a=>a.id===6).end}</p>
      <p>{tr(r.phase==='failed'?'需复查工装及相关程序，再试制增加 1 天。|Recheck fixture and programs. Retest adds a day.':'首件已通过，核对试制记录和量产准备条件。|Pilot passed. Check report and readiness.')}</p></div>:
      <p>{tr('评审放行后由制造办公室签收和派工，车间回传首件结果。|The plant office receives the release, dispatches a pilot and collects the first-build result.')}</p>}
    <h4>{tr('项目记录|Project history')}</h4>
    {r.history.map((h,j)=><p className="pmLog" key={j}>{tr(h)}</p>)}
    <p className="pmLog">{tr(info.subject)} · {tr('提出变更|Change requested')}</p>
  </>
}

const trialSteps=[
  ['工位准备|Prepare','滑轮架定位|Align frame','装配固定|Fasten','首件检测|Inspect'],
  ['核对规格|Verify','平台定位|Align platform','马达装配|Fit motor','首件检测|Inspect'],
  ['试制备料|Prepare','动臂定位|Align boom','加强板装配|Fit doublers','首件检测|Inspect']
]
export function ProjectPilot({ctx}){
  const {s,tr,set,engineering:e,pmAct,toPM}=ctx
  const {model:i,tab:initial,shop}=s.pmDesk
  const r=recordOf(e,i),phase=r.phase,order=orderBy(e,pilotId(i,r))
  const info=useMemo(()=>({...programInfo(i,e,s.p),...r.input}),[i,e,s.p])
  const p=schedule(i,r),draft=phase==='draft'
  const [tab,changeTab]=useState(initial),[mode,setMode]=useState('whole'),[row,selectRow]=useState(initial==='pilot'?6:0)
  const [wide,expand]=useState(false),[progress,seek]=useState(0),[playing,play]=useState(false),[failure,fail]=useState(false)
  const [loading,load]=useState('load')
  const [folded,fold]=useState(false)
  const controls={tr,set:({fold:value})=>fold(value)}
  const host=useRef(null),tag=useRef(null),studio=useRef(null),scroll=useRef(null),drag=useRef(null),current=useRef(null)
  const active=p.rows.find(a=>a.id===row)||p.rows[0],lag=r.lags[row]||0
  const pending=phase==='failed'||r.blocked
  const risk=pending||(shop?progress===1&&failure:p.late>0)
  const act=(a,d)=>pmAct(i,a,d)
  const close=()=>set({pmDesk:null})
  function show(next){
    changeTab(next)
    if(scroll.current)scroll.current.scrollTop=0
  }
  function select(model){
    if(model===i)return
    const phase=recordOf(e,model).phase
    set(d=>({pmDesk:{...d.pmDesk,model},lab:{...d.lab,pmModel:model}}))
    show(projectTab(phase))
    setMode('whole');selectRow(0)
  }
  function pick(id){selectRow(id);setMode(id===2&&i===2?'compare':id>=4?'whole':'focus')}
  function inspect(next){setMode(next);if(next==='focus')selectRow(0)}
  current.current={mode,progress,risk,row:active.id}
  useLayoutEffect(()=>{studio.current?.update(current.current)},[mode,progress,risk,active.id])
  useEffect(()=>{
    let disposed=false
    load('load')
    import('./projectStudio').then(({mountProject})=>{
      if(disposed)return
      studio.current=mountProject(host.current,tag.current,info,shop,ctx.pmSnapshot,inspect,s.reducedMotion)
      studio.current.update(current.current);load('ok')
    }).catch(err=>{if(!disposed){load('error');console.error(err)}})
    return ()=>{disposed=true;studio.current?.dispose();studio.current=null}
  },[i,shop,info.thick])
  useEffect(()=>{
    const key=e=>{if(!s.region&&!e.repeat&&e.key==='Escape')s.info?set({info:false}):close()}
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[s.region,s.info])
  useEffect(()=>{
    if(!playing||loading!=='ok'||s.region)return
    const id=setInterval(()=>{if(!document.hidden)seek(t=>Math.min(1,t+.005))},40)
    return ()=>clearInterval(id)
  },[playing,loading,s.region])
  useEffect(()=>{if(progress>=1)play(false)},[progress])
  const primary=(label,click,disabled=false)=><button className="waPrimary" disabled={disabled} onClick={click}>{tr(label)}<IconArrowRight/></button>
  const reported=phase==='reported'||phase==='failed'
  const forward=()=>{
    if(shop)return reported?primary('回到项目管理部复核|Review with project team',()=>toPM(i,true)):
      primary('提交试制结果|Report pilot result',()=>act('report',{progress,failed:failure}),progress<1||loading!=='ok'||!!order?.hold||!!order?.recheck)
    if(draft&&tab!=='ai')return primary('查看 AI 协调建议|Compare AI plans',()=>show('ai'))
    if(draft)return primary('采用当前方案并分派验证|Apply and assign checks',()=>{
      const {from,to,base,thick,massChange}=info
      act('assign',{input:{from,to,base,thick,massChange}});show('review')
    })
    if(['assigned','review'].includes(phase)&&tab!=='review')return primary('查看联合评审|View review',()=>show('review'))
    if(phase==='assigned')return primary('模拟收集剩余验证结果|Simulate remaining checks',()=>act('check'))
    if(phase==='review')return primary('通过评审并发送至制造办公室|Approve and send to plant',()=>{act('send');show('pilot')})
    if(['sent','received','trial'].includes(phase))return primary('前往制造办公室|Go to plant office',()=>toPM(i,false))
    if(reported&&tab!=='pilot')return primary('查看试制结果|Review pilot result',()=>show('pilot'))
    if(phase==='failed')return primary('退回整改并重新验证|Return for correction',()=>{act('correct');show('review');pick(1)})
    if(phase==='reported')return primary('确认量产准备就绪|Confirm readiness',()=>{act('close');pick(7)})
    return <button className="waPlain" onClick={()=>{act('restart');show('impact');selectRow(0);setMode('whole');expand(false)}}>
      <IconRotateClockwise/>{tr('开始新一轮演示|Start a new demonstration')}</button>
  }
  const steps=trialSteps[i],stage=Math.min(3,Math.floor(progress*4))
  const panel={ctx,tr,info,r,p,act,active,pick}
  const Screen={impact:Analysis,ai:Strategies,review:Review,pilot:Tracking}[tab]
  const program=tr(info.name)
  return <div className="wa pm" data-shop={shop} data-wide={wide} inert={!!s.region||!!s.info}>
    {shop&&<div className="waTop">
      <TwinMark/><b>{tr('工程装备制造数字孪生|Equipment manufacturing twin')}</b>
      <span>{tr('工厂厂区|Factory')}</span>
      <span>{tr('主机装调|Assembly')}</span>
      <strong>{tr('样机试制|Pilot build')}</strong>
      <button onClick={close}><IconChevronLeft/>{tr('返回主机装调|Back to assembly')}</button>
      <button onClick={()=>set({en:!s.en})}>{s.en?'中':'EN'}</button>
      <button aria-label={tr('全屏|Full screen')} onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()?.catch(()=>{})}><IconMaximize/></button>
    </div>}
    <div className="waMid" data-folded={!shop&&folded}>
      {!shop&&<WorkbenchBack label={tr('返回项目管理部|Back to Project Management')} caption={s.en?tr('项目管理部|Project management'):undefined} onClick={close}/>}
      {!shop&&folded&&<HudOpen {...controls}/>}
      <div className="waPane waLeft">
        <div className="waTitle"><IconCalendarTime/>{tr(shop?'试制派工单|Pilot order':'整机项目|Machine projects')}</div>
        <div className="waScroll">
          {!shop?<ProgramCards selected={i} {...{ctx,select}}/>:<><h3>{program}</h3><code>{batchOf(i,r)} / R{r.revision}</code>
            <p>{tr('制造办公室派工 · 1 台|Plant office · 1 pilot')}</p><h4>{tr(info.subject)}</h4><p>{info.doc}　{info.from} → {info.to}</p></>}
          <div className="pmNumbers">
            <span>{tr('目标|Target')}<b>D+{p.due}</b></span>
            <span>{tr(pending?'原计划|Plan':phase==='closed'?'实际完成|Completed':'预计完成|Forecast')}<b data-late={pending||p.late>0}>D+{p.finish}</b></span>
            <span>{tr('追加成本|Extra cost')}<b>{cost(p.cost)}</b></span>
          </div>
          {!shop?<div className="pmCurrent">
            <div className="pmKicker">{tr(active.dept)} <code>{tr(stagesPM[active.stage])}</code></div>
            <b>{tr(active.label)}　D+{active.start+1} – {active.end}</b>
            <p>{tr(active.output)}</p>
            <p>{tr('前置任务|Depends on')}　{active.deps.map(id=>tr(p.rows.find(a=>a.id===id).label)).join(' / ')||tr('无|None')}</p>
            <strong data-late={active.critical}>{tr(active.critical?'关键路径|Critical path':'可浮动 |Slack ')}{!active.critical&&active.slack+tr(' 天| d')}</strong>
            {draft&&<div className="pmAdjust">{tr('等待天数|Wait days')}<button disabled={!lag} onClick={()=>act('lag',{id:row,days:lag-1})}>−</button>{lag}<button disabled={lag===6} onClick={()=>act('lag',{id:row,days:lag+1})}>+</button></div>}
          </div>:<><h4>{tr('试制工序|Pilot steps')}</h4>{steps.map((s,j)=><p className="pmLog" key={s} data-on={stage===j}>0{j+1}　{tr(s)} {j<stage||progress===1?'✓':''}</p>)}</>}
        </div>
      </div>
      <div className="waWorld">
        <div ref={host} className="waCanvas"/>
        {loading!=='ok'&&<div className="waLoad">{tr(loading==='error'?'三维场景加载失败|3D scene unavailable':'正在加载|Loading')}</div>}
        <div className="waStatus"><i/><strong>{program}</strong><code>{info.id}</code></div>
        <div className="waCam">
          {!shop&&['whole','focus'].map((key,n)=><button key={key} aria-pressed={mode===key} onClick={()=>key==='focus'&&row>3?inspect('focus'):setMode(key)}>{!!n&&<IconFocus2/>}{tr(n?'变更件|Part':'整机|Machine')}</button>)}
          <button aria-label={tr('复位视角|Reset view')} onClick={()=>studio.current?.reset()}><IconRotateClockwise/></button>
        </div>
        <div ref={tag} className="pmPin" data-risk={risk} hidden={loading!=='ok'}>
          <button onClick={()=>shop?studio.current?.reset():setMode(mode==='focus'?'whole':'focus')}><b>{tr(info.focus)}</b><code>{info.doc}</code>
            <small>{tr(shop?steps[stage]:active.label)}　{shop&&progress===1?(failure?'2.0 mm':'0.4 mm'):info.from+' → '+info.to}</small></button></div>
        {mode==='compare'?<div className="pmPair"><span>{tr('现行板厚|Current')}　{info.from}<b style={{height:'.45em'}}/></span><span>{tr('拟变更板厚|Proposed')}　{info.to}<b style={{height:.45*info.thick/info.base+'em'}}/></span></div>:
          <div className="waHint">{tr(shop?'拖动旋转 · 滚轮缩放|Drag to orbit · Scroll to zoom':'点击部件定位变更 · 拖动旋转 · 滚轮缩放|Select to inspect · Drag to orbit · Scroll to zoom')}</div>}
      </div>
      <div className="waPane waRight" hidden={!shop&&folded}>
        {!shop&&<HudTitle {...controls} title={tr('项目管控|Project controls')}/>}
        {shop?<div className="waTitle"><IconFocus2/>{tr('首件检验|First article inspection')}</div>:
        <div className="pwModes opsModes">{Object.entries(tabs).map(([id,s])=><button key={id} aria-pressed={tab===id} onClick={()=>show(id)}>{tr(s)}</button>)}</div>}
        <div className="waScroll" ref={scroll}>
           {order&&!order.cancelled&&(shop||tab==='pilot')&&<>
            {r.blocked?<p>{tr('现场异常 · 暂停试制|Shop issue · On hold')}</p>:r.capacityDelay>0&&<p>{tr('共享工位等待 |Shared capacity delay ')}+{r.capacityDelay} d</p>}
            <button className="waPlain" onClick={()=>ctx.followOrder(order.id)}>{tr('逐工序办理与追踪|Track each operation')} · {order.cursor}/{order.route.length}<IconArrowRight/></button>
            {shop&&!reported&&<p>{tr(order.hold||order.recheck?'异常暂停，请先进入工单处理。|Resolve the hold first.':order.cursor<order.route.length-1?'快速试制提交时将一并模拟前序报工。|Submitting also simulates outstanding operations.':'前序工序已报工，等待首件验收。|Preceding steps complete.')}</p>}
          </>}
          {shop?<><h3>{tr(steps[stage])}</h3>
            <p>{tr('按试制放行单完成装配，检查安装贴合偏差。|Assemble to the pilot release and check fit.')}</p>
            <div className="pmSuggestion"><b>{tr('装配偏差|Fit deviation')}　{progress<1?'—':failure?'2.0 mm':'0.4 mm'}</b>
              <p>{tr('模拟限值 ≤ 1 mm|Simulated limit ≤ 1 mm')}</p>
              <strong data-late={failure}>{tr(progress<1?'等待检测|Awaiting inspection':failure?'超限，需复验|Outside tolerance':'首件合格|Passed')}</strong>
            </div>
            {!reported?<><h4>{tr('模拟检验工况|Simulated condition')}</h4>
              <div className="pmSeg">{['正常贴合|Nominal','装配偏差超限|Out of tolerance'].map((s,j)=><button key={s} aria-pressed={failure===!!j} onClick={()=>fail(!!j)}>{tr(s)}</button>)}</div>
              <p>{tr('播放或拖动至试制结束，再提交检验记录。|Play or seek to the end to submit.')}</p></>:
              <p>{tr('试制记录已回传项目管理部和制造办公室。|Result returned to the project and plant teams.')}</p>}
            <button className="waPlain" onClick={()=>toPM(i,false)}>{tr('返回制造办公室|Return to plant office')}</button>
          </>:<Screen {...panel}/>}
        </div>
        <div className="waFoot">
          {!shop&&<p data-late={pending||p.late>0}>{pending||p.late>0?<IconAlertTriangle/>:<IconCheck/>} {pending?tr('交期待复核|Schedule under review'):delay(p,tr)}　·　{tr(draft&&tab==='ai'?strategyNames[r.strategy]:life[phase])}</p>}
          {forward()}
        </div>
      </div>
    </div>
    {shop?<div className="pmPlayback">
      <button disabled={reported||loading!=='ok'} className="waPlay" aria-label={tr(playing?'暂停试制|Pause pilot':'播放试制|Play pilot')} onClick={()=>{if(progress===1)seek(0);play(!playing)}}>{playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
      <div><input type="range" aria-label={tr('试制进度|Pilot progress')} disabled={reported} value={Math.round(progress*1000)} min="0" max="1000" onChange={e=>{play(false);seek(+e.target.value/1000)}}/>
        <div>{steps.map((s,j)=><button key={s} disabled={reported} aria-pressed={stage===j} onClick={()=>{play(false);seek(j===3?1:j/4)}}>{tr(s)}</button>)}</div>
      </div><code>{Math.round(progress*100)}%</code>
    </div>:<Gantt {...{tr,r,p,active,pick,wide,expand,act,drag}}/>}
  </div>
}
