import {automationTask,setupFor,saveStudy,deliverStudy,stations} from './automationFlow'
import {chooseJob,returnProject} from './engineeringProjects'
import {flagDrawing} from './designPolicy'
import {models} from './engineeringBatch'
import {transferTracks} from './weldStudy'
import {WorkbenchBack,HudTitle,HudOpen} from './Hud'
import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'
import {IconArrowRight,IconChevronLeft,IconPlayerPlayFilled,IconPlayerPauseFilled,IconRotateClockwise,IconFocus2,IconCheck,IconRobot,IconSparkles,IconArrowsMove,IconAlertTriangle,IconMaximize,IconAdjustmentsHorizontal,IconCircleCheck} from '@tabler/icons-react'
import {TwinMark} from '../TwinMark'
import {stationId,ticket,program,atTime,caseLabel,labels,tracks,baseline,suggested,goal,evaluate,observe} from './weldStudy'
import './automationBench.css'

const steps=['缩短耗时|Cycle','轨迹编程|Paths','虚拟调试|Signals','工作站配置|Setup','验证与交付|Delivery']
const signals=['焊枪自检通过|Torches ready','夹紧到位|Clamp closed','双枪退回|Tools parked','允许变位|Index enabled','焊接中|Arc on']

const mm=n=>Math.round(n*1000)
const stamp=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const pct=n=>(n*100).toFixed(4)+'%'

function Timeline({balance,tr,plan,t,seek,toggle,playing,rate,setRate,device,pick,active}){
  const names=plan.cfg.handling?transferTracks:tracks
  const wait=plan.rows[1].find(e=>e.key==='wait')
  const drag=e=>{
    const rect=e.currentTarget.getBoundingClientRect()
    seek(plan.total*Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width)))
  }
  return <section className="waTime">
    <div className="waBar">
      <button className="waPlay" aria-label={tr(playing?'暂停仿真|Pause simulation':'播放仿真|Play simulation')} onClick={toggle}>{playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
      <button aria-label={tr('回到起点|Rewind')} onClick={()=>seek(0)}><IconRotateClockwise/></button>
      <code>{stamp(t)} <em>/ {stamp(plan.total)}</em></code>
      <button className="waRate" title={tr('切换仿真倍速|Playback rate')} onClick={()=>setRate(rate===24?6:rate===6?48:24)}>{rate}×</button>
      <strong>{tr('多设备同步时间轴|Synchronized devices')}</strong>
      {balance&&<label className="waSplit">{tr('分配至 B|Shift to B')}
        <input type="range" min="0" max="45" step="15" value={plan.cfg.share} onChange={e=>balance(+e.target.value)}/>
        <b>{plan.cfg.share} s</b></label>}
      <span className="waLegend"><i/>{tr(plan.cfg.handling?'搬运|Transfer':'焊接|Weld')}<i/>{tr('联动|Motion')}<i/>{tr('等待|Wait')}</span>
      {wait&&<button className="waWait" onClick={()=>{pick(1,false);seek((wait.start+wait.end)/2)}}>{tr('定位 B 等待|Find B idle')} · {plan.waits[1]} s</button>}
    </div>
    <div className="waTracks" style={{'--progress':pct(t/plan.total)}}>
      <div className="waNames"><span>{tr('设备 / 动作|Device / state')}</span>{names.map((name,i)=><button key={name} aria-pressed={device===i} onClick={()=>pick(i,true)}>{tr(name)}<small>{tr(labels[active[i].key])}</small></button>)}</div>
      <div className="waChart" onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId)
          const lane=e.target.closest('.waLane')
          if(lane)pick(Number(lane.dataset.i),true)
          drag(e)}}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))drag(e)}}>
        <div className="waScale">{Array.from({length:11},(_,i)=><code key={i} style={{left:pct(i/10)}}>{Math.round(plan.total*i/10)}s</code>)}</div>
        {plan.rows.map((row,i)=><div key={i} className="waLane" data-i={i} data-on={device===i}>{row.map(e=>
          <span className={'waEvent '+e.key} data-live={active[i]===e} key={e.start}
            title={tr(names[i])+' · '+(e.seam?.id||tr(labels[e.key]))+' · '+e.start+'–'+e.end+' s'}
            style={{left:pct(e.start/plan.total),width:pct((e.end-e.start)/plan.total)}}>
            {e.end-e.start>=35&&(e.key==='weld'?e.seam.id:e.key==='wait'?(e.end-e.start)+' s':tr(labels[e.key]))}
          </span>)}</div>)}
        <div className="waPlayhead"/>
        <input type="range" aria-label={tr('仿真进度|Simulation progress')} min={0} max={plan.total} value={Math.round(t)} onChange={e=>seek(+e.target.value)}/>
      </div>
    </div>
  </section>
}
function Option({title,items,select,value,tr}){
  return <div className="waOption"><label>{tr(title)}</label>
    <div>{items.map(([key,name])=><button key={String(key)} aria-pressed={key===value} onClick={()=>select(key)}>{tr(name)}</button>)}</div></div>
}
function Facts({plan,tr,nominal}){
  return <div className="waFacts">
    <span>{tr('单件耗时|Cycle')}<b>{plan.total} s</b></span>
    <span>{tr(plan.cfg.handling?'准备等待|Prep wait':'B 等待|B idle')}<b>{plan.waits[1]} s</b></span>
    <span>{tr(plan.total<=nominal.total?'节省|Saved':'增加|Added')}<b>{Math.abs(nominal.total-plan.total)} s</b></span>
  </div>
}
function Signals({state,tr,code}){
  const names=code?['到位检查|Check',stations[code][2],stations[code][3],'交接完成|Transferred','允许出料|Release']:signals
  return <div className="waSignals">{names.map((s,i)=><div key={s} data-on={state.signals[i]}><i/>{tr(s)}<code>{state.signals[i]?'ON':'OFF'}</code></div>)}</div>
}
export function AutomationBench({ctx}){
  const {s,tr,set,engineering,updateEngineering,visitWeld,weldAction}=ctx
  const shop=s.weldView==='trial'
  const task=useMemo(()=>!shop&&s.autoTask?automationTask(engineering,s.autoTask,s.p):null,[shop,s.autoTask,engineering,s.p])
  const handling=task?.handling,ref=task?.ref,study=!!task
  const w=engineering.weldCase||{},sealed=study?task.locked:!!w.packet
  const base=useMemo(()=>setupFor(task),[task])
  const nominal=useMemo(()=>program({...base,interlock:true,clearance:90}),[base])
  const cfg=study?(sealed&&task.r.p.robotReport?.cfg||engineering.robotDrafts?.[task.key]||base):w.packet||w.draft||baseline
  const plan=useMemo(()=>program(cfg,shop),[cfg,shop])
  const estimate=useMemo(()=>shop?program(cfg).total:null,[cfg,shop])
  const names=handling?transferTracks:tracks
  const tabs=handling?['动作时序|Timing','搬运动作|Motion',steps[2],steps[3],steps[4]]:steps
  const [compare,compareTo]=useState(false)
  const objective=study?null:goal
  const title=study?tr(task.label):tr('滑轮架焊接工作站|Sheave frame welding cell')
  const [tab,setTab]=useState(task?.o?2:study?3:0),[device,setDevice]=useState(-1),[segment,setSegment]=useState(0)
  const results=useMemo(()=>handling||tab!==0||shop?[]:evaluate(observe(plan),cfg),[plan,tab,shop])
  const [t,clock]=useState(shop?w.report?0:w.cursor||0:plan.issues[0]?.time??(handling?plan.ready:plan.ready+58)),[playing,play]=useState(shop&&!s.reducedMotion&&!w.report),[rate,setRate]=useState(24)
  const [checked,check]=useState(false),[ready,loaded]=useState(false),[failed,fail]=useState(false)
  const [folded,fold]=useState(false)
  const controls={tr,set:({fold:value})=>fold(value)}
  const host=useRef(null),scene=useRef(null),latest=useRef(null),picker=useRef(null)
  const state=atTime(plan,t),{active}=state
  const limit=plan.issues[0]?.time??plan.total
  const stage=plan.issues.length&&t>=limit?'校验暂停|Validation stop':handling?t>=plan.total?'仿真完成|Complete':state.stalled?'暂停 · 等待工位许可|Waiting for permit':t<plan.ready?'工件接收|Receiving':t<plan.ready+18?'门架搬运|Transfer':t<plan.release?stations[task.code][1]:'出料|Unload':state.stalled?'变位暂停 · 缺少退枪确认|Index held · Missing signal':t<plan.load?'焊枪自检|Torch check':t<plan.clamp?'托盘上料|Pallet in':t<plan.ready?'定位夹紧|Clamping':t<plan.index.start?'第一轮焊接|First pass':t<plan.index.end?'回转变位|Indexing':t<plan.release?'第二轮焊接|Second pass':t<plan.total?'松夹出料|Unload':'仿真完成|Complete'
  const focus=id=>scene.current?.focus(id,s.reducedMotion)
  const seek=v=>{play(false);clock(Math.min(limit,Math.max(0,v)))}
  function toggle(){
    if(t>=limit)clock(0)
    play(!playing)
  }
  function pick(i,zoom=true){
    setDevice(i)
    focus(zoom&&i<5?i+1:0)
    if(i===5)seek(handling?3:20)
  }
  function path(j){
    const p=plan.paths[j]
    if(!cfg.interlock&&p.pass){show(2);return}
    setSegment(j);setDevice(p.i);setTab(1);seek((p.start+p.end)/2);focus(6+p.i)
  }
  function show(i){
    setTab(i)
    if(handling){focus(i===3?8:0);seek(i===2?plan.ready:plan.ready+6)}
    else if(i===1)path(segment)
    else if(i===2){focus(3);seek(plan.index.start+8)}
    else focus(0)
  }
  const session=fields=>updateEngineering(e=>({...e,weldCase:{...e.weldCase,...fields}}))
  function patch(fields,time){
    if(sealed)return
    const draft={...cfg,...fields},next=program(draft)
    if(study)updateEngineering(e=>saveStudy(e,task,draft))
    else session({requested:true,draft})
    compareTo(false)
    check(false);play(false)
    clock(Math.min(time?time(next):t,next.issues[0]?.time??next.total))
  }
  function close(){
    if(shop)session({cursor:t})
    set({weldView:null})
  }
  picker.current=(type,i)=>type==='path'&&!shop?path(i):pick(i)
  latest.current={plan,t,selected:segment,paths:!shop&&!handling&&(tab===1||compare||!!plan.issues.length),compare,device}
  useLayoutEffect(()=>{scene.current?.update(latest.current)},[plan,t,segment,tab,compare,device])
  useEffect(()=>{
    let stopped=false
    import('./weldStudio').then(({mountStudio})=>{
      if(stopped||!host.current)return
      scene.current=mountStudio(host.current,shop,(type,i)=>picker.current(type,i),task)
      scene.current.update(latest.current);if(study&&!handling)scene.current.focus(3,true);loaded(true)
    }).catch(error=>{if(!stopped){console.error(error);fail(true)}})
    return ()=>{stopped=true;scene.current?.dispose();scene.current=null}
  },[shop])
  useEffect(()=>{
    if(!playing||!ready||s.region||s.info)return
    let frame,last=performance.now()
    function step(now){
      const dt=Math.min(.22,(now-last)/1000)
      if(dt>=.03){
        last=now
        if(!document.hidden)clock(t=>Math.min(limit,t+dt*rate))
      }
      frame=requestAnimationFrame(step)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[playing,ready,s.region,s.info,limit,rate])
  useEffect(()=>{if(t>=limit)play(false)},[t,limit])
  const shortcuts=useRef(null)
  shortcuts.current={close,toggle}
  useEffect(()=>{
    const escape=e=>{
      if(s.region||e.repeat)return
      if(s.info){if(e.key==='Escape')set({info:false});return}
      if(e.key==='Escape')shortcuts.current.close()
      if(e.code==='Space'&&!['INPUT','BUTTON'].includes(e.target.tagName)){e.preventDefault();shortcuts.current.toggle()}
    }
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[s.region,s.info])
  const maySend=checked&&!plan.issues.length&&(study||plan.total<=objective)
  const validate=()=>{
    if(!shop)ctx.learn?.('done',3)
    check(true)
    if(plan.issues.length){
      const clash=!handling&&(plan.gap<15||plan.reach<0)
      setTab(clash?1:2);setSegment(0);seek(plan.issues[0].time);focus(clash?9:3)
    }
    else if(!study&&plan.total>goal){setTab(0);focus(0);seek(plan.rows[1].find(e=>e.key==='wait')?.start||0)}
    else setTab(4)
  }
  const p=plan.paths[segment]
  function submit(){
    if(!maySend)return
    updateEngineering(e=>deliverStudy(e,task,cfg,s.p))
    if(task.o){set({weldView:null,autoTask:null});ctx.followOrder(task.o.id,'route',true)}
    else if(ref.pilot==null)set({weldView:null,autoTask:null,businessOverview:false,lab:{section:-1,current:-1,tool:''}})
    else close()
  }
  function feedback(k){
    const {model,job}=ref
    updateEngineering(e=>k===0?flagDrawing(e,task.r.p,3):returnProject(chooseJob(e,model,job),1,3))
    set({weldView:null,autoTask:null,lab:{section:k,current:k,tool:k?'fixture':'',browse:model,review:k?{model,job,op:'fixture',tab:'fixture'}:null}})
  }
  const action=()=>{
    if(shop){
      if(w.report)return <button className="waPrimary" onClick={()=>visitWeld(false)}>{tr('返回制造办公室|Return to plant office')}<IconArrowRight/></button>
      return <button className="waPrimary" disabled={t<plan.total||!ready} onClick={()=>weldAction('report',{elapsed:t,revision:w.revision})}>{tr('回报试运行结果|Report trial result')}<IconArrowRight/></button>
    }
    if(study){
      if(task.locked||task.block||ref.station)return <button className="waPrimary" data-rd-robot={maySend||task.locked?undefined:''} onClick={maySend||task.locked?close:validate}>{tr(task.locked||maySend?'返回自动化工程部|Back to Automation':'验证预演|Check preview')}</button>
      return maySend?<button className="waPrimary" onClick={submit}>{tr(task.o?'提交整改并回原工位复验|Return for shop recheck':'提交仿真结果至项目管理部|Submit cell report to Project Management')}</button>:<button className="waPrimary" data-rd-robot="" onClick={validate}>{tr('验证方案|Verify plan')}</button>
    }
    if(sealed)return <>
      {(!w.dispatched||w.report)&&<button className="waPlain" onClick={()=>{weldAction('revise');check(false);setTab(0)}}>{tr('另拟修订方案|Create revision')}</button>}
      <button className="waPrimary" onClick={()=>visitWeld(false)}>{tr('前往制造办公室|Go to plant office')}<IconArrowRight/></button>
    </>
    return maySend?<button className="waPrimary" onClick={()=>weldAction('send',cfg)}>{tr('发送改善方案至制造办公室|Submit plan to plant office')}<IconArrowRight/></button>:
      <button className="waPrimary" data-rd-robot="" onClick={validate}><IconCircleCheck/>{tr('验证方案|Verify plan')}</button>
  }
  return <div className="wa" inert={!!s.region||!!s.info}>
    {shop&&<div className="waTop">
      <TwinMark/><b>{tr('工程装备制造数字孪生|Equipment manufacturing twin')}</b>
      <span>{tr('工厂厂区|Factory')}</span>
      <span>{tr('结构件焊接|Frame welding')}</span>
      <strong>{tr('焊接工作站试运行|Welding cell trial')}</strong>
      <button onClick={close}><IconChevronLeft/>{tr('返回结构件焊接|Back to welding')}</button>
      <button onClick={()=>set({en:!s.en})} aria-label={s.en?'中文':'English'}>{s.en?'中':'EN'}</button>
      <button aria-label={tr('全屏|Full screen')} onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()?.catch(()=>{})}><IconMaximize/></button>
    </div>}
    <div className="waMid" data-folded={!shop&&folded}>
      {!shop&&<WorkbenchBack label={tr('返回自动化工程部|Back to Automation')} caption={s.en?tr('自动化工程部|Automation'):undefined} onClick={close}/>}
      {!shop&&folded&&<HudOpen {...controls}/>}
      <div className="waPane waLeft">
        <div className="waTitle"><IconRobot/>{title}</div>
        <div className="waScroll">
          <div className="waId"><code>{task?.id||stationId}</code><span>{tr(study?task.locked?'已交付|Sent':task.o?'现场整改|Rework':ref.station||task.block?'预演|Preview':'工程验证|Study':caseLabel(w))}</span></div>
          {study?<><h4>{tr(models[task.r.model])} · {task.doc}</h4>
            <p>{task.o?.id||tr(task.r.name)} · R{task.version}　{task.r.thick?task.r.thick+' mm':tr('载具|Carrier')}</p>
            {task.o?.packet&&<p>{task.o.packet} · {task.o.order}</p>}
            <p>{tr(task.o?'工厂反馈 → 原工位复验|Shop feedback → Recheck':ref.station?'独立预演 · 不派工|Local preview only':'工艺工装 → 项目评审|Tooling → Project')}</p></>:<>
          <h4>{tr('制造办公室 · 缩短焊接耗时|Plant office · Cycle')}</h4>
          <p>{ticket}　{tr('旋挖钻机|Drilling rig')}　{sealed?'R'+w.revision:tr('草案|Draft')}</p>
          <div className="waCompare">
            <label>{tr('原耗时|Baseline')}<b>{nominal.total} s</b></label>
            <label>{tr('目标耗时|Target')}<b>≤ {goal} s</b></label>
          </div></>}
          <h4>{tr('设备与状态|Equipment')}</h4>
          <div className="waDevices">{names.slice(0,5).map((name,i)=>
            <button key={i} aria-pressed={i===device} onClick={()=>pick(i)}>
              <i data-kind={active[i].key}/><span>{tr(name)}</span><small>{tr(labels[active[i].key])}</small>
            </button>)}</div>
          <h4>{tr('工位动作|Cell sequence')}</h4>
          {(handling?[[plan.clamp,'夹取工件|Grip'],[plan.ready+6,'横移与落位|Transfer'],[plan.release,'出料|Unload']]:[[plan.load+17,'托盘上料|Pallet in'],[plan.ready+55,'双机协同焊接|Dual welding'],[plan.index.start+15,'双枪退回与变位|Park and index'],[plan.release-48,'变位后焊接|Finish seams'],[plan.total-17,'松夹与出料|Release and exit']]).map(([v,name])=>
            <button key={name} className="waGo" onClick={()=>{seek(v);focus(0)}}><code>{stamp(v)}</code>{tr(name)}</button>)}
          <p>{tr('本地仿真 · 未连接现场设备|Local simulation · No equipment connected')}</p>
        </div>
      </div>
      <div className="waWorld">
        <div ref={host} className="waCanvas"/>
        {!ready&&<div className="waLoad">{tr(failed?'无法载入三维工位，请返回重试|3D loading failed. Reopen the cell.':'正在加载|Loading')}</div>}
        <div className="waStatus"><i/>{tr(stage)} <code>{Math.floor(t)} s</code></div>
        <div className="waCam">
          <button onClick={()=>pick(-1)}><IconFocus2/>{tr('全景|Fit')}</button>
          <button onClick={()=>focus(8)}>{tr('俯视|Top')}</button>
          {!handling&&<button onClick={()=>{seek(plan.ready+58);focus(6)}}>{tr('焊缝特写|Seam')}</button>}
        </div>
        {!handling&&(tab===1||compare||plan.issues.length>0)&&<div className="waMeasure" data-risk={plan.gap<15||plan.reach<0}>
          {compare?tr('虚线 原方案 · 实线 当前路径|Dashed baseline · Solid current'):tr('压块|Pad')+' '+(plan.pad+1)+' · '+tr('预计间距|Est. gap')+' '+plan.gap+' mm'}　{tr('可达余量|Reach margin')} {plan.reach} mm
        </div>}
        <div className="waHint"><IconArrowsMove/>{tr('拖动旋转 · 滚轮缩放 · 点击设备聚焦|Drag to orbit · Scroll to zoom · Select equipment')}</div>
      </div>
      <div className="waPane waRight" hidden={!shop&&folded}>
        {!shop&&<HudTitle {...controls} title={tr('方案与验证|Plan and verification')}/>}
        {shop&&<div className="waTitle"><IconAdjustmentsHorizontal/>{tr('车间试运行|Shop trial')}<code>{sealed?'R'+w.revision:ticket}</code></div>}
        {!shop&&<div className="pwModes opsModes">{tabs.map((title,i)=><button key={title} aria-pressed={tab===i} onClick={()=>show(i)}>{tr(title)}</button>)}</div>}
        <div className="waScroll" key={tab}>
          <Facts plan={plan} tr={tr} nominal={nominal}/>
          {shop?<><h4>{tr('现场信号回放|Trial signals')}</h4><Signals {...{tr,state}}/>
            <h4>{tr('试运行偏差|Trial variance')}</h4>
            <p>{tr('模拟夹紧信号延迟 6 秒，用原程序重新计算耗时。|Simulate a 6 s clamp delay with the same program.')}</p>
            <div className="waNote">{tr('工程预估|Plan')} {estimate} s　→　{tr('试运行|Trial')} {plan.total} s</div>
            <button className="waPlain" onClick={()=>{clock(0);play(true);focus(0)}}>{tr('从头试运行|Start full trial')}</button>
          </>:tab===3?<>
            <h4>{tr('工作站配置|Workcell setup')} · {task?.id||stationId}</h4>
            <p>{tr(handling?'门架 / 夹具 / 输送|Gantry / Grip / Carrier':'双机器人 / 回转变位机 / 夹具|Twin robots / Indexer / Clamps')}</p>
            {!handling&&<><p>{tr('压块偏移|Clamp offsets')}　{(cfg.offsets||[0,0,0,0]).join(' / ')} mm</p>
              <fieldset disabled={sealed}><Option tr={tr} title="基座偏移|Base offset" items={[-250,0,250].map(n=>[n,n+' mm'])} value={cfg.shift||0} select={shift=>patch({shift})}/></fieldset>
              <div className="waNote">{tr('最小预计间距|Min. gap')} {plan.gap} mm　{tr('可达余量|Reach')} {plan.reach} mm</div>
              <button className="waPlain" onClick={()=>{show(1);focus(9);seek(plan.ready+5)}}>{tr('检查焊枪与压块|Inspect torch and pad')}</button></>}
            <p>{tr('工件和夹具取自任务版本，采用示例空间包络校验。|Illustrative envelope check on the task revision.')}</p>
            {study&&!task.o&&!ref.station&&!task.block&&!sealed&&<>
              <button className="waPlain" onClick={()=>feedback(1)}>{tr('退回工艺工装部复核压块|Request tooling review')}</button>
              <button className="waPlain" onClick={()=>feedback(0)}>{tr('请产品研发部复核可达性|Request design review')}</button></>}
          </>:tab===4?<>
            <h4>{tr('交付检查|Delivery checks')}</h4>
            <p>{tr(study?task.o?'整改方案 → 原工位复验|Correction → Recheck':ref.station?'设备预演 · 不会派工|Preview only':'仿真报告 → 项目管理部|Study → Project management':'改善方案 → 制造办公室 → 车间试运行|Plan → Office → Trial')}</p>
            <div className="waNote">{tr('基准|Base')} {nominal.total} s　→　{tr('仿真|Sim')} {plan.total} s</div>
            {!study&&<p>{tr('试运行|Trial')} {w.report||'—'}　·　{tr('正式采用|Adopted')} {engineering.factory?.weld?.seconds||nominal.total} s</p>}
            <p>{tr(cfg.interlock?'联锁确认正常|Interlock OK':'缺少联锁信号|Missing signal')}</p>
            {plan.issues.map(x=><button key={x.why} className="waPlain" onClick={validate}>{tr(x.why)}</button>)}
            {!handling&&<button className="waPlain" aria-pressed={compare} onClick={()=>{compareTo(!compare);focus(3)}}>{tr('叠加原始轨迹|Overlay original path')}</button>}
            {study&&!handling&&<><h4>{tr('产线出件间隔|Line cycle')}</h4><p>{tr('双工位可缩短本站的出件间隔，单件耗时不变。|Two cells reduce output interval, not individual cycle time.')}</p>
              <fieldset disabled={sealed}><Option tr={tr} title="工位数量|Cell count" items={[[false,'单工位焊接|One weld cell'],[true,'双工位并行|Two parallel cells']]} value={!!cfg.parallel} select={parallel=>patch({parallel})}/></fieldset>
              <p>{tr('出件间隔|Output interval')} {Math.ceil(plan.total/(cfg.parallel?2:1))} s · {tr('整线出件间隔|Line cycle')} {Math.max(...task.r.cycle.map((v,i)=>i===2?Math.ceil(plan.total/(cfg.parallel?2:1)):v))} s</p></>}
          </>:tab===2?<>
            <h4>{tr('信号监视|Signal monitor')}</h4><Signals {...{tr,state}} code={cfg.handling}/>
            <fieldset disabled={sealed}><Option tr={tr} title={handling?stations[task.code][3]:'变位前双枪退回确认|Retraction feedback'} items={[[true,'正常反馈|Normal'],[false,'模拟缺失|Missing']]} value={cfg.interlock} select={interlock=>patch({interlock},p=>p.index.start)}/>
              <Option tr={tr} title="夹紧确认延迟|Clamp delay" items={[0,6,12].map(n=>[n,n+' s'])} value={cfg.delay||0} select={delay=>patch({delay},p=>p.clamp+2)}/></fieldset>
            <button className="waPlain" onClick={()=>{seek(plan.index.start);focus(3)}}>{tr('定位联锁检查点|Inspect interlock')}</button>
          </>:handling?<>
            <h4>{tr(stations[task.code][1])}</h4><p>{tr(stations[task.code][2])} → {tr(stations[task.code][3])}</p>
            <fieldset disabled={sealed}><Option tr={tr} title="输送与到位检查|Carrier and checks" items={[[false,'依次执行|Serial'],[true,'并行准备|Parallel']]} value={cfg.overlap} select={overlap=>patch({overlap},p=>p.clamp)}/></fieldset>
            <button className="waPlain" onClick={()=>{seek(plan.ready+6);focus(0)}}>{tr('查看搬运位置|Locate transfer')}</button>
            <p>{tr('仅评估上下料与信号时序，不修改加工程序。|Handling and signals only. Process programs are unchanged.')}</p>
          </>:tab===0?<>
            <h4>{tr('双机分工|Balance both robots')}</h4>
            <p>{tr('移动两侧焊缝的分界点，减少 B 等待 A 退枪的时间。|Move the seam split to reduce B waiting for A to park.')}</p>
            <fieldset disabled={sealed}>
              <Option tr={tr} title="由 A 转交 B 的焊接时长|Transfer from A to B" items={[0,15,30,45].map(n=>[n,n+' s|'+n+' s'])} value={cfg.share} select={share=>patch({share},p=>p.ready+62)}/>
              <Option tr={tr} title="上料与焊枪自检|Load and torch check" items={[[false,'依次执行|Sequential'],[true,'并行准备|Parallel']]} value={cfg.overlap} select={overlap=>patch({overlap},p=>p.load+18)}/>
            </fieldset>
            <div className="waNote">{tr('等待减少|Wait saved')} {nominal.waits[1]-plan.waits[1]} s　·　{tr('准备缩短|Prep saved')} {nominal.ready-plan.ready} s</div>
            <h4>{tr('辅助优化 · 方案比较|Assisted comparison')}</h4>
            <p>{tr('先检查安全间距、焊枪能否到位和设备联锁，再按预计耗时和等待时间排序。|Filter by clearance, reach and signals. Rank by fitted cycle and idle time.')}</p>
            <p>{results.length} / 8　{tr('可行方案|Feasible options')}</p>
            {!sealed&&results.length>0&&<button className="waSuggest" onClick={()=>patch(results[0].cfg,p=>p.ready+58)}><IconSparkles/>{tr('应用推荐分工与并行上料|Apply best split and loading')}</button>}
            {results.slice(0,3).map(({cfg:c,score,wait},j)=><button key={j} className="waGo" disabled={sealed} onClick={()=>patch(c,p=>p.ready+58)}>
              <code>{score} s</code>{tr('转交|Shift')} {c.share} s · {tr('等待|Idle')} {wait} s<IconArrowRight/></button>)}
            {!sealed&&<button className="waPlain" onClick={()=>patch(base,p=>p.ready+58)}>{tr('恢复原方案|Reset')}</button>}
          </>:<>
            <h4>{tr('焊缝与执行顺序|Seams and order')}</h4>
            <div className="waPaths">{plan.paths.map((pt,j)=><button key={pt.id} aria-pressed={segment===j} onClick={()=>path(j)}>
              <code>{pt.id}</code><span>{tr(pt.side?'后侧板|Rear':'前侧板')} · {pt.i?'B':'A'}</span>{mm(Math.abs(pt.to-pt.from))} mm</button>)}</div>
            <p>{p.id}　X {mm(p.from)} → {mm(p.to)} mm　·　{p.start}–{p.end} s</p>
            <fieldset disabled={sealed}>
              <Option tr={tr} title="焊枪路径|Torch path" items={[[false,'直达路径|Direct path'],[true,'抬升避让|Lift clear']]} value={cfg.clearance>=90} select={lift=>patch({clearance:lift?90:40},()=>p.start-5)}/>
              <Option tr={tr} title="首段起点|Start side" items={[[false,'左端起焊|From left'],[true,'右端起焊|From right']]} value={cfg.reverse} select={reverse=>patch({reverse},()=>p.start)}/>
              <Option tr={tr} title="进退枪避让高度|Approach clearance" items={[40,90,140].map(n=>[n,n+' mm|'+n+' mm'])} value={cfg.clearance} select={clearance=>patch({clearance},()=>p.start-5)}/>
            </fieldset>
            <button className="waPlain" onClick={()=>{clock(Math.min(limit,p.start-10));play(true);focus(6+p.i)}}>{tr('从进枪点播放|Play from approach')}</button>
            <button className="waPlain" aria-pressed={compare} onClick={()=>compareTo(!compare)}>{tr('叠加原始轨迹|Overlay original path')}</button>
          </>}
        </div>
        <div className="waFoot">
          {study?<p className={plan.issues.length?'warn':'ok'}>{tr(plan.issues[0]?.why||task.block||(task.locked?'本版已交付 · 只读|Delivered · Read only':checked?'示例验证通过|Study passed':'调整后需重新验证|Verify after edits'))}</p>:w.report?<p className="ok"><IconCheck/>{tr('已回报制造办公室|Reported to plant office')} · {w.report} s</p>:
            shop?<p>{tr(t>=plan.total?'试运行结束，可回报|Ready to report':'请播放至出料完成|Complete unloading to report')}</p>:
            sealed?<p className="ok"><IconCheck/>{tr('已发送 · 本版只读|Submitted · Read only')}</p>:
            plan.issues.length?<p className="warn"><IconAlertTriangle/>{tr(plan.issues[0].why)}</p>:
            checked?<p className={maySend?'ok':'warn'}>{tr(maySend?'避让、联锁和耗时均达标|Checks passed':'耗时超出目标，请调整分工与上料顺序|Cycle exceeds target')}</p>:
            <p>{tr('调整后需重新验证|Verify after changes')}</p>}
          {action()}
        </div>
      </div>
    </div>
    <Timeline balance={!shop&&!handling&&!sealed?share=>patch({share},p=>p.ready+62):null} {...{tr,plan,t,seek,toggle,playing,rate,setRate,device,pick,active}}/>
  </div>
}
