import {WorkbenchBack,HudTitle,HudOpen} from './Hud'
import React,{useEffect,useState,useRef,useMemo,useLayoutEffect} from 'react'
import {IconArrowRight,IconChevronLeft,IconPlayerPlayFilled,IconPlayerPauseFilled,IconRotateClockwise,IconFocus2,IconCheck,IconRobot,IconSparkles,IconArrowsMove,IconAlertTriangle,IconMaximize,IconAdjustmentsHorizontal,IconCircleCheck} from '@tabler/icons-react'
import {TwinMark} from '../TwinMark'
import {stationId,ticket,program,atTime,caseLabel,labels,tracks,baseline,suggested,goal,evaluate,observe} from './weldStudy'
import './automationBench.css'

const steps=['节拍优化|Cycle','轨迹编程|Paths','虚拟调试|Signals','策略评估|Strategy']
const signals=['焊枪自检通过|Torches ready','夹紧到位|Clamp closed','双枪退回|Tools parked','允许变位|Index enabled','焊接中|Arc on']
const nominal=program()
const mm=n=>Math.round(n*1000)
const stamp=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const pct=n=>(n*100).toFixed(4)+'%'

function Timeline({tr,plan,t,seek,toggle,playing,rate,setRate,device,pick,active}){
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
      <span className="waLegend"><i/>{tr('焊接|Weld')}<i/>{tr('联动|Motion')}<i/>{tr('等待|Wait')}</span>
      {wait&&<button className="waWait" onClick={()=>{pick(1,false);seek((wait.start+wait.end)/2)}}>{tr('定位 B 等待|Find B idle')} · {plan.waits[1]} s</button>}
    </div>
    <div className="waTracks" style={{'--progress':pct(t/plan.total)}}>
      <div className="waNames"><span>{tr('设备 / 动作|Device / state')}</span>{tracks.map((name,i)=><button key={name} aria-pressed={device===i} onClick={()=>pick(i,true)}>{tr(name)}<small>{tr(labels[active[i].key])}</small></button>)}</div>
      <div className="waChart" onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);drag(e)}}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))drag(e)}}>
        <div className="waScale">{Array.from({length:11},(_,i)=><code key={i} style={{left:pct(i/10)}}>{Math.round(plan.total*i/10)}s</code>)}</div>
        {plan.rows.map((row,i)=><div key={i} className="waLane" data-on={device===i}>{row.map(e=>
          <span className={'waEvent '+e.key} data-live={active[i]===e} key={e.start}
            title={tr(tracks[i])+' · '+(e.seam?.id||tr(labels[e.key]))+' · '+e.start+'–'+e.end+' s'}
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
function Facts({plan,tr}){
  return <div className="waFacts">
    <span>{tr('单件节拍|Cycle')}<b>{plan.total} s</b></span>
    <span>{tr('B 等待|B idle')}<b>{plan.waits[1]} s</b></span>
    <span>{tr('节省|Saved')}<b>{nominal.total-plan.total} s</b></span>
  </div>
}
function Signals({state,tr}){
  return <div className="waSignals">{signals.map((s,i)=><div key={s} data-on={state.signals[i]}><i/>{tr(s)}<code>{state.signals[i]?'ON':'OFF'}</code></div>)}</div>
}
export function AutomationBench({ctx}){
  const {s,tr,set,engineering,updateEngineering,visitWeld,weldAction}=ctx
  const w=engineering.weldCase||{},shop=s.weldView==='trial',sealed=!!w.packet
  const cfg=w.packet||w.draft||baseline
  const plan=useMemo(()=>program(cfg,shop),[cfg,shop])
  const [tab,setTab]=useState(0),[device,setDevice]=useState(-1),[segment,setSegment]=useState(0)
  const [t,clock]=useState(shop?w.report?0:w.cursor||0:plan.ready+58),[playing,play]=useState(shop&&!s.reducedMotion&&!w.report),[rate,setRate]=useState(24)
  const [checked,check]=useState(false),[ready,loaded]=useState(false),[failed,fail]=useState(false)
  const [folded,fold]=useState(false)
  const controls={tr,set:({fold:value})=>fold(value)}
  const host=useRef(null),scene=useRef(null),latest=useRef(null),picker=useRef(null)
  const state=atTime(plan,t),{active}=state
  const limit=cfg.interlock?plan.total:plan.index.start
  const stage=state.stalled?'变位暂停 · 缺少退枪确认|Index held · Missing signal':t<plan.load?'焊枪自检|Torch check':t<plan.clamp?'托盘上料|Pallet in':t<plan.ready?'定位夹紧|Clamping':t<plan.index.start?'第一轮焊接|First pass':t<plan.index.end?'回转变位|Indexing':t<plan.release?'第二轮焊接|Second pass':t<plan.total?'松夹出料|Unload':'仿真完成|Complete'
  const focus=id=>scene.current?.focus(id,s.reducedMotion)
  const seek=v=>{play(false);clock(Math.min(limit,Math.max(0,v)))}
  function toggle(){
    if(t>=limit)clock(0)
    play(!playing)
  }
  function pick(i,zoom=true){
    setDevice(i)
    focus(zoom&&i<5?i+1:0)
    if(i===5)seek(20)
  }
  function path(j){
    const p=plan.paths[j]
    if(!cfg.interlock&&p.pass){show(2);return}
    setSegment(j);setDevice(p.i);setTab(1);seek((p.start+p.end)/2);focus(6+p.i)
  }
  function show(i){
    setTab(i)
    if(i===1)path(segment)
    else if(i===2){focus(3);seek(plan.index.start+8)}
    else focus(0)
  }
  const session=fields=>updateEngineering(e=>({...e,weldCase:{...e.weldCase,...fields}}))
  function patch(fields,time){
    if(sealed)return
    const draft={...cfg,...fields},next=program(draft)
    session({requested:true,draft})
    check(false);play(false)
    clock(Math.min(time?time(next):t,draft.interlock?next.total:next.index.start))
  }
  function close(){
    if(shop)session({cursor:t})
    set({weldView:null})
  }
  picker.current=(type,i)=>type==='path'&&!shop?path(i):pick(i)
  latest.current={plan,t,selected:segment,paths:!shop&&tab===1}
  useLayoutEffect(()=>{scene.current?.update(latest.current)},[plan,t,segment,tab])
  useEffect(()=>{
    let stopped=false
    import('./weldStudio').then(({mountStudio})=>{
      if(stopped)return
      scene.current=mountStudio(host.current,shop,(type,i)=>picker.current(type,i))
      scene.current.update(latest.current);loaded(true)
    }).catch(error=>{if(!stopped){console.error(error);fail(true)}})
    return ()=>{stopped=true;scene.current?.dispose();scene.current=null}
  },[shop])
  useEffect(()=>{
    if(!playing||!ready||s.region)return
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
  },[playing,ready,s.region,limit,rate])
  useEffect(()=>{if(t>=limit)play(false)},[t,limit])
  useEffect(()=>{
    const escape=e=>{
      if(s.region||e.repeat)return
      if(s.info){if(e.key==='Escape')set({info:false});return}
      if(e.key==='Escape')close()
      if(e.code==='Space'&&!['INPUT','BUTTON'].includes(e.target.tagName)){e.preventDefault();toggle()}
    }
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[s.region,s.info,t,playing])
  const maySend=checked&&!plan.issues.length&&plan.total<=goal
  const validate=()=>{
    check(true)
    if(plan.issues.length){setTab(cfg.clearance<60?1:2);setSegment(0);seek(plan.issues[0].time);focus(cfg.clearance<60?6:3)}
    else if(plan.total>goal){setTab(0);focus(0);seek(plan.rows[1].find(e=>e.key==='wait')?.start||0)}
  }
  const results=w.results||[],p=plan.paths[segment]
  const action=()=>{
    if(shop){
      if(w.report)return <button className="waPrimary" onClick={()=>visitWeld(false)}>{tr('返回制造办公室|Return to plant office')}<IconArrowRight/></button>
      return <button className="waPrimary" disabled={t<plan.total||!ready} onClick={()=>weldAction('report',{elapsed:t})}>{tr('回报试运行结果|Report trial result')}<IconArrowRight/></button>
    }
    if(sealed)return <>
      {(!w.dispatched||w.report)&&<button className="waPlain" onClick={()=>{weldAction('revise');check(false);setTab(0)}}>{tr('另拟修订方案|Create revision')}</button>}
      <button className="waPrimary" onClick={()=>visitWeld(false)}>{tr('前往制造办公室|Go to plant office')}<IconArrowRight/></button>
    </>
    return maySend?<button className="waPrimary" onClick={()=>weldAction('send',cfg)}>{tr('发送改善方案至制造办公室|Submit plan to plant office')}<IconArrowRight/></button>:
      <button className="waPrimary" onClick={validate}><IconCircleCheck/>{tr('验证方案|Verify plan')}</button>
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
        <div className="waTitle"><IconRobot/>{tr('滑轮架焊接工作站|Sheave frame cell')}</div>
        <div className="waScroll">
          <div className="waId"><code>{stationId}</code><span>{tr(caseLabel(w))}</span></div>
          <h4>{tr('制造办公室 · 节拍改善|Plant office · Cycle study')}</h4>
          <p>{ticket}　{tr('旋挖钻机|Rotary drill')}　{sealed?'R'+w.revision:tr('草案|Draft')}</p>
          <div className="waCompare">
            <label>{tr('原节拍|Original')}<b>{nominal.total} s</b></label>
            <label>{tr('目标节拍|Target')}<b>≤ {goal} s</b></label>
          </div>
          <h4>{tr('设备与状态|Equipment')}</h4>
          <div className="waDevices">{tracks.slice(0,5).map((name,i)=>
            <button key={i} aria-pressed={i===device} onClick={()=>pick(i)}>
              <i data-kind={active[i].key}/><span>{tr(name)}</span><small>{tr(labels[active[i].key])}</small>
            </button>)}</div>
          <h4>{tr('工位动作|Cell sequence')}</h4>
          {[[plan.load+17,'托盘上料|Pallet in'],[plan.ready+55,'双机协同焊接|Dual welding'],[plan.index.start+15,'双枪退回与变位|Park and index'],[plan.release-48,'变位后焊接|Finish seams'],[plan.total-17,'松夹与出料|Release and exit']].map(([v,name])=>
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
          <button onClick={()=>{seek(plan.ready+58);focus(6)}}>{tr('焊缝特写|Seam')}</button>
        </div>
        <div className="waHint"><IconArrowsMove/>{tr('拖动旋转 · 滚轮缩放 · 点击设备聚焦|Drag to orbit · Scroll to zoom · Select equipment')}</div>
      </div>
      <div className="waPane waRight" hidden={!shop&&folded}>
        {!shop&&<HudTitle {...controls} title={tr('方案与验证|Plan and verification')}/>}
        {shop&&<div className="waTitle"><IconAdjustmentsHorizontal/>{tr('车间试运行|Shop trial')}<code>{sealed?'R'+w.revision:ticket}</code></div>}
        {!shop&&<div className="pwModes opsModes">{steps.map((title,i)=><button key={title} aria-pressed={tab===i} onClick={()=>show(i)}>{tr(title)}</button>)}</div>}
        <div className="waScroll" key={tab}>
          <Facts plan={plan} tr={tr}/>
          {shop?<><h4>{tr('现场信号回放|Trial signals')}</h4><Signals {...{tr,state}}/>
            <h4>{tr('试运行偏差|Trial variance')}</h4>
            <p>{tr('模拟夹紧确认延迟 6 秒，按同一版程序重算节拍。|Simulate a 6 s clamp delay with the same program.')}</p>
            <div className="waNote">{tr('工程预估|Plan')} {program(cfg).total} s　→　{tr('试运行|Trial')} {plan.total} s</div>
            <button className="waPlain" onClick={()=>{clock(0);play(true);focus(0)}}>{tr('从头试运行|Start full trial')}</button>
          </>:tab===0?<>
            <h4>{tr('双机分工|Balance both robots')}</h4>
            <p>{tr('移动两侧焊缝的分界点，减少 B 等待 A 退枪的时间。|Move the seam split to reduce B waiting for A to park.')}</p>
            <fieldset disabled={sealed}>
              <Option tr={tr} title="由 A 转交 B 的焊接时长|Transfer from A to B" items={[0,15,30,45].map(n=>[n,n+' s|'+n+' s'])} value={cfg.share} select={share=>patch({share},p=>p.ready+62)}/>
              <Option tr={tr} title="上料与焊枪自检|Load and torch check" items={[[false,'依次执行|Sequential'],[true,'并行准备|Parallel']]} value={cfg.overlap} select={overlap=>patch({overlap},p=>p.load+18)}/>
            </fieldset>
            <div className="waNote">{tr('等待减少|Wait saved')} {nominal.waits[1]-plan.waits[1]} s　·　{tr('准备缩短|Prep saved')} {nominal.ready-plan.ready} s</div>
            {!sealed&&<><button className="waSuggest" onClick={()=>{patch({share:suggested.share,overlap:suggested.overlap},p=>p.ready+58);focus(0)}}><IconSparkles/>{tr('应用推荐分工与并行上料|Balance and load in parallel')}</button>
              <button className="waPlain" onClick={()=>patch(baseline,p=>p.ready+58)}>{tr('恢复原方案|Restore original')}</button></>}
          </>:tab===1?<>
            <h4>{tr('焊缝与执行顺序|Seams and order')}</h4>
            <div className="waPaths">{plan.paths.map((pt,j)=><button key={pt.id} aria-pressed={segment===j} onClick={()=>path(j)}>
              <code>{pt.id}</code><span>{tr(pt.side?'后侧板|Rear':'前侧板')} · {pt.i?'B':'A'}</span>{mm(Math.abs(pt.to-pt.from))} mm</button>)}</div>
            <p>{p.id}　X {mm(p.from)} → {mm(p.to)} mm　·　{p.start}–{p.end} s</p>
            <fieldset disabled={sealed}>
              <Option tr={tr} title="首段起点|Start side" items={[[false,'左端起焊|From left'],[true,'右端起焊|From right']]} value={cfg.reverse} select={reverse=>patch({reverse},()=>p.start)}/>
              <Option tr={tr} title="进退枪避让高度|Approach clearance" items={[40,90,140].map(n=>[n,n+' mm|'+n+' mm'])} value={cfg.clearance} select={clearance=>patch({clearance},()=>p.start-5)}/>
            </fieldset>
            <button className="waPlain" onClick={()=>{clock(p.start-10);play(true);focus(6+p.i)}}>{tr('从进枪点播放|Play from approach')}</button>
          </>:tab===2?<>
            <h4>{tr('信号监视|Signal monitor')}</h4><Signals {...{tr,state}}/>
            <fieldset disabled={sealed}><Option tr={tr} title="变位前双枪退回确认|Park confirmation before indexing" items={[[true,'正常反馈|Normal'],[false,'模拟缺失|Missing signal']]} value={cfg.interlock} select={interlock=>patch({interlock},p=>p.index.start)}/></fieldset>
            <button className="waPlain" onClick={()=>{seek(plan.index.start);focus(3)}}>{tr('定位变位联锁|Inspect index permissive')}</button>
            <p>{tr('示例规则校验，检查避让高度、退枪确认与目标节拍。|Illustrative checks for clearance, parked tools and cycle target.')}</p>
          </>:<>
            <h4>{tr('具身智能 · 虚拟训练|Embodied AI · Virtual training')}</h4>
            <p>{tr('从四段虚拟示教轨迹采集距离与用时，拟合焊接速度，比较 8 组分工和上料策略。|Fit speed to four virtual demonstrations and rank eight scheduling policies.')}</p>
            <button className="waPlain" onClick={()=>session({samples:observe(plan),results:[]})}>{tr('采集示教轨迹|Capture paths')}　{w.samples?.length||0} / 4</button>
            <button className="waSuggest" disabled={!w.samples} onClick={()=>session({results:evaluate(w.samples,cfg)})}><IconSparkles/>{tr('拟合并评估策略|Fit and evaluate')}</button>
            {results.length>0&&<><h4>{tr('候选策略 · 前三名|Top three policies')}</h4>
              {results.slice(0,3).map(({cfg:c,score},j)=><button key={j} className="waGo" disabled={sealed} onClick={()=>{patch(c,p=>p.ready+52);show(0)}}><code>{score} s</code>{tr('转交|Shift')} {c.share} s · {tr(c.overlap?'并行|Parallel':'顺序|Serial')}<IconArrowRight/></button>)}</>}
            <p>{tr('仅模拟工时拟合与策略筛选，不训练真实机器人。|Timing fit and ranking only. No robot training.')}</p>
            <div className="waNote">{tr('现场反馈|Trial feedback')}　{w.report||w.previous?(w.report||w.previous)+' s':tr('待试运行|Pending')}</div>
          </>}
        </div>
        <div className="waFoot">
          {w.report?<p className="ok"><IconCheck/>{tr('已回报制造办公室|Reported to plant office')} · {w.report} s</p>:
            shop?<p>{tr(t>=plan.total?'试运行结束，可回报|Ready to report':'请播放至出料完成|Complete unloading to report')}</p>:
            sealed?<p className="ok"><IconCheck/>{tr('已发送 · 本版只读|Submitted · Read only')}</p>:
            plan.issues.length?<p className="warn"><IconAlertTriangle/>{tr(plan.issues[0].why)}</p>:
            checked?<p className={maySend?'ok':'warn'}>{tr(maySend?'避让、联锁与节拍均通过|Checks passed':'节拍未达标，请调整分工与上料|Cycle exceeds target')}</p>:
            <p>{tr('调整后需重新验证|Verify after changes')}</p>}
          {action()}
        </div>
      </div>
    </div>
    <Timeline {...{tr,plan,t,seek,toggle,playing,rate,setRate,device,pick,active}}/>
  </div>
}
