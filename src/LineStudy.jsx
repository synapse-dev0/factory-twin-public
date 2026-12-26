import {useMemo,useEffect,useState,useRef} from 'react'
import {IconX,IconArrowRight,IconPlayerPlayFilled,IconPlayerPauseFilled,IconRotateClockwise,IconDownload,IconAdjustmentsHorizontal,IconTimeline,IconArrowBackUp} from '@tabler/icons-react'
import {resources,shift,simulate,readLine,duration} from './line'
import {fields,choices} from './process'
import {report} from './ProcessStudy'
import {useLanguage} from './language'
import './line.css'

const shortNames=[['套料','切割','AGV','焊接','喷涂','总装'],['Nest','Cut','AGV','Weld','Coat','Assembly']]
const name=(i,zh)=>shortNames[+!zh][i]
const number=(v)=>String(v).padStart(3,'0')
const clockDiff=(value,base)=>value==null||base==null?'—':Math.round(value)===Math.round(base)?'±0 s':(value>base?'+':'−')+duration(Math.round(value)-Math.round(base))
const getPlan=sheet=>sheet.options[sheet.kind]
const endTime=(line,base)=>Math.ceil(Math.max(shift,line.end,base.end)/3600)*3600
export function useSchedule({plans,applied,trial,draft,i,slot,cutSlot,playing,pause,jump,savePlans,setCutSlot,commit,setDraft,change,setMode,reset,page,mode,setCycle}){
  const [config,saveConfig]=useState(resources)
  const [state,set]=useState(null)
  const preview=useMemo(()=>draft?plans.map((p,n)=>n===draft.stage?draft.settings:p):plans,[draft,plans])
  const sheet=trial||applied
  const valid=getPlan(sheet).valid
  const base=useMemo(()=>simulate(getPlan(applied),plans,config),[applied,plans,config])
  const line=useMemo(()=>state?simulate(getPlan(state.sheet),state.plans,state.config):
    valid&&(draft||trial)?simulate(getPlan(sheet),preview,config):base,
    [base,preview,sheet,config,valid,draft,trial,state?.plans,state?.sheet,state?.config,!!state])
  const max=endTime(line,base)
  const now=Math.min(max,state?.now??0)
  const snapshot=useMemo(()=>state?readLine(line,now):null,[line,now,!!state])
  const reference=useMemo(()=>state?readLine(base,now):null,[base,now,!!state])
  const patch=obj=>set(s=>s&&({...s,now:Math.min(max,s.now),...obj}))
  const open=()=>{
    if(!valid)return
    if(page)setMode(mode)
    pause(true)
    set({plans:preview,config,sheet,tab:i>=0?i:1,slot:trial?slot:cutSlot,now:7200,rate:120,run:false,playing,reset})
  }
  function close(apply=false){
    if(apply&&line.models[5].hold)return
    if(apply){
      jump(0);saveConfig(state.config);savePlans(state.plans);commit(state.sheet);setCutSlot(state.slot)
      setDraft(null);change(null);setMode('work');setCycle(false)
    }
    pause(i<0||(!apply&&!state.playing))
    set(null)
  }
  useEffect(()=>{
    if(state&&(state.reset!==reset||page))set(null)
  },[page,reset])
  const run=state?.run,rate=state?.rate
  useEffect(()=>{
    if(!run)return
    let last=performance.now()
    const timer=setInterval(()=>{
      const t=performance.now(),dt=(t-last)/1000
      last=t
      if(document.hidden)return
      set(s=>{
        if(!s?.run)return s
        const next=Math.min(max,s.now+dt*rate)
        return {...s,now:next,run:next<max}
      })
    },90)
    return ()=>clearInterval(timer)
  },[run,rate,max])
  const toggle=()=>patch({run:!run,now:now>=max?0:now})
  const seek=t=>patch({now:t,run:false})
  const revert=()=>patch({sheet:applied,plans,config,slot:cutSlot,run:false,now:Math.min(now,endTime(base,base))})
  return {state,line,base,snapshot,reference,valid,patch,open,close,now,max,toggle,seek,revert}
}

export function LineEntry({schedule,compact=false}){
  const {zh}=useLanguage(),{base,line,valid,open}=schedule
  return <button className={'lineEntry '+(compact?'lineSummary':'')} disabled={!valid} onClick={open}>
    <IconTimeline/>{zh?'整线试算':'Line study'}
    {compact&&<><b>{valid?'8 h　'+base.output+' → '+line.output+(zh?' 台':' trucks'):zh?'排版越界':'Invalid layout'}</b><IconArrowRight/></>}
  </button>
}

export function LinePin({schedule,n}){
  const {zh}=useLanguage(),{line,snapshot}=schedule
  const {cells,partial,held,released}=snapshot
  const ref=schedule.reference
  const delta=n===5&&!held?released-ref.released:n===2||n===3?cells[n].waiting.length-ref.cells[n].waiting.length:0
  const {active,waiting,done}=cells[n],live=active.length,q=waiting.length
  const t=(c,e)=>zh?c:e
  const finished=done===line.lanes[n].length
  const idle=finished?t('完成','Done'):t('待料','Idle')
  const id=live?'#'+number(active[0].id):idle
  const stats=[
    done+'/'+line.config.orders+t(' 张',' plans'),
    finished?t('完成','Done'):live+'/'+line.config.cnc+t(' 台运行',' busy'),
    q||delta?t('待运 ','Queue ')+q+t(' 托',' plts'):live?active.some(e=>snapshot.now<e.done)?t('载货','Loaded'):t('返程','Return'):idle,
    q||delta?t('待焊 ','Queue ')+q+t(' 套',' kits'):partial?t('待齐套 ','Partial ')+partial:id,
    q?t('待喷 ','Queue ')+q:id,
    (held?t('拦截 ','Held ')+held:t('下线 ','Out ')+released)+t(' 台','')
  ]
  return <><strong>{name(n,zh)}</strong><small className={n===5&&held?'held':n>1&&q?'wait':live?'busy':''}>{stats[n]}</small>{delta!==0&&<b title={n===5?t('对比同刻已下线台数','Change in releases'):t('对比同刻排队量','Change in queue')} className={n===5?delta>0?'less':'more':delta>0?'more':'less'}>{delta>0?'+':''}{delta}</b>}{n===5&&q>0&&!held&&<small className="wait">{t('待装 ','Q ')+q}</small>}</>
}

function lineCSV(line,base,zh){
  const rows=[[zh?'离线仿真 · 非生产指令':'Simulation only',line.plan.kind,line.plan.gap,line.plan.margin],
    [zh?'8 小时基准与试算下线':'8h baseline and trial',base.output,line.output],
    ...Object.entries(line.config),...line.pieces.map(m=>[m.part.id,report(m,zh).name,m.total.toFixed(2),'s']),
    ...[line.pieces[0],...line.models.slice(2)].flatMap(m=>[
      [name(m.i,zh),m.choice<0?(zh?'自动':'Auto'):report(m,zh).name],...fields[m.i].map(([key,c,e,,,,unit])=>[zh?c:e,m[key],unit])]),
    (zh?'车号 套料完成 切割开始 一托就绪 一托发车 一托送达 二托就绪 二托发车 二托送达 焊接开始 焊接结束 喷涂开始 喷涂结束 总装开始 总装结束 下线 基准下线 切割机 首托AGV 次托AGV 首托待运秒 次托待运秒 待焊秒':'Truck NestEnd CutStart Ready1 Pickup1 Delivered1 Ready2 Pickup2 Delivered2 WeldStart WeldEnd CoatStart CoatEnd BuildStart BuildEnd Released Baseline CNC AGV1 AGV2 PickupWait1_s PickupWait2_s WeldWait_s').split(' '),
    ...line.jobs.map(({id,steps,pallets,release})=>[id,...[steps[0].end,steps[1].start,...pallets.flatMap(p=>[p.ready,p.start,p.done]),...steps.slice(3).flatMap(e=>[e.start,e.end]),release,base.jobs[id-1].release].map(duration),
      steps[1].machine+1,...pallets.map(p=>p.machine+1),...[...pallets,steps[3]].map(e=>(e.start-e.ready).toFixed(1))])]
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\uFEFF',rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  a.download='line-simulation.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function History({schedule}){
  const {zh}=useLanguage(),{state,line,base,max,now,seek,toggle,patch,snapshot}=schedule
  const t=(a,b)=>zh?a:b
  const lanes=useMemo(()=>[2,3,5].map(i=>{
    const size=i===5?line.config.orders:Math.max(line.queues[i].peak,base.queues[i].peak,1)
    const draw=p=>{
      const series=i===5?p.releases.map((t,n)=>[t,n+1]):p.queues[i].series
      return 'M0 24'+series.map(([t,y])=>'H'+(t*1000/max)+'V'+(24-22*y/size)).join('')+'H1000'
    }
    return [draw(base),draw(line)]
  }),[line,base,max])
  const ticks=max/3600,step=ticks>20?8:ticks>12?4:2
  return <div className="lineTime glass">
    <div className="linePlay">
      <button className="linePlayBtn" aria-label={state.run?t('暂停整线','Pause line'):t('播放整线','Play line')} onClick={toggle}>{state.run?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
      <time>{duration(now)}</time>
      <button onClick={()=>patch({rate:({30:120,120:480,480:30})[state.rate]})} aria-label={t('整线倍速','Line speed')}>{state.rate}×</button>
      <button onClick={()=>seek(0)} title={t('回到开工','Shift start')}><IconRotateClockwise/></button>
      <span className="lineKey">{t('已应用','Applied')}</span><span className="lineKey trial">{t('试算','Trial')}</span>
      <button onClick={()=>seek(shift)}>{t('8 h 班末','8 h shift')}</button>
      <button onClick={()=>seek(line.end)}>{t('批次结束','Batch end')}</button>
    </div>
    <div className="linePlot">
      <div className="lineAxis">{[t('待转运','Pickup'),t('待焊接','Weld Q'),t('已下线','Output')].map((s,i)=><span key={s}>{s}<b>{i===2?snapshot.released:snapshot.cells[i+2].waiting.length}</b></span>)}</div>
      <div className="lineGraphs">
        {lanes.map(([a,b],k)=><svg key={k} viewBox="0 0 1000 26" preserveAspectRatio="none">
          <path d={b+'V26H0Z'} fill={['#ffad501f','#8bcaff20','#64ffe71c'][k]}/>
          <path d={a} stroke="#c5d4e4" strokeDasharray="4 3" fill="none" vectorEffect="non-scaling-stroke"/>
          <path d={b} stroke={['#fab674','#8bcaff','#68dec7'][k]} fill="none" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/></svg>)}
        {Array.from({length:ticks+1},(_,i)=>i).filter(h=>h%step===0||h===8).map(h=><span key={h} className={h===8?'shiftMark':''} style={{left:h/ticks*100+'%'}}><small>{h}h</small></span>)}
        <i style={{left:now/max*100+'%'}}/>
        <input type="range" aria-label={t('整线时间轴','Line clock')} aria-valuetext={duration(now)} min="0" max={max} step="1" value={Math.round(now)} onChange={e=>seek(+e.target.value)}/>
      </div>
    </div>
  </div>
}
function Controls({s}){
  const {zh}=useLanguage(),{state,line,patch}=s
  const t=(c,e)=>zh?c:e
  const {plans,tab:i,config,sheet}=state,p=plans[i]
  const edit=values=>patch({plans:plans.map((v,n)=>n===i?{...p,...values}:v),run:false})
  const pick=(k)=>i?edit({choice:k}):patch({sheet:{...sheet,kind:k?'compact':'straight'},run:false})
  const m=i===1?line.pieces[state.slot]:line.models[i]
  const extra=[
    ['prep','套料时间','Prep time',60,600,30,'s'],
    ['cnc','切割机数','Cutters',1,6,1,t('台','CNC')],
    ['fleet','AGV 数量','AGVs',1,3,1,t('台','AGV')]
  ]
  const options=i?choices[i][+!zh]:[t('同向顺排','Straight'),t('轮廓套排','Contour fit')]
  const values=i<=2?[...fields[i],extra[i]]:fields[i]
  const alerts=[line.pieces[0],...line.models.slice(2)].filter(m=>report(m,zh).warn)
  return <>
    <div className="lineTabs">{shortNames[+!zh].map((v,n)=><button key={v} className={i===n?'on':''} aria-pressed={i===n} onClick={()=>patch({tab:n})}>{v}</button>)}</div>
    <div className="lineChoice">
      {(i===1||i===2)&&<button className={p.choice===-1?'on':''} onClick={()=>pick(-1)}>{t('自动','Auto')}</button>}
      {options.map((label,k)=><button key={k} disabled={!i&&!(k?sheet.options.compact:sheet.options.straight).valid} className={(i?p.choice===k:+(sheet.kind==='compact')===k)?'on':''} onClick={()=>pick(k)}>{label}{i&&p.choice<0&&m.k===k?' ✓':''}</button>)}
    </div>
    <div className="lineSliders">{values.map(([k,c,e,min,max,step,unit])=>{
      const global=Object.hasOwn(config,k),value=(global?config:p)[k]
      return <label key={k}>{t(c,e)}
        <input aria-label={t(c,e)} type="range" min={min} max={max} step={step} disabled={k==='pause'&&!m.k} value={value}
          onChange={e=>global?patch({config:{...config,[k]:+e.target.value},run:false}):edit({[k]:+e.target.value})}/>
        <output>{k==='pause'&&!m.k?'—':value+' '+unit}</output></label>
    })}</div>
    {alerts.length>0&&<div className="lineWarning">{alerts.map(v=><button key={v.i} onClick={()=>patch({tab:v.i})}>{name(v.i,zh)} · {report(v,zh).quality}</button>)}</div>}
  </>
}
function Review({s}){
  const {zh}=useLanguage(),{line,base,seek,snapshot}=s
  const t=(c,e)=>zh?c:e
  const {pace,limit,queues}=line
  const bottleneck=name(limit,zh)
  const [job,setJob]=useState(1),order=line.jobs[job-1]
  const next=line.jobs.find(j=>j.release>snapshot.now)
  const diff=line.output-base.output
  return <>
    <div className="lineHeading">{t('整车下线','Truck releases')}<small>{t('已应用 → 试算','Applied → Trial')}</small></div>
    <div className="lineResults">
      {[[t('8 h 产量','8 h output'),base.output,line.output,shift,(diff>0?'+':'')+diff+t(' 台',' units')],
        [t('首车','First'),base.first,line.first,line.first,clockDiff(line.first,base.first)],
        [t('末车','Last'),base.last,line.last,line.last,clockDiff(line.last,base.last)]].map(([k,a,b,at,delta],i)=>
        <button key={k} disabled={at==null} onClick={()=>seek(at)}><span>{k}</span><s>{i?duration(a):a}</s><b>{i?duration(b):b}</b><em>{delta}</em></button>)}
    </div>
    <div className="lineHeading">{t('瓶颈工序','Rate limit')}<b>{bottleneck} · {Math.round(pace[limit])} s/{t('台','truck')}</b></div>
    <div className="lineBars">{pace.map((v,i)=><button key={i} onClick={()=>s.patch({tab:i})} className={i===limit?'bottleneck':''}>
      <div><i style={{height:v/pace[limit]*100+'%'}}/></div><b>{Math.round(v)}</b>{name(i,zh)}</button>)}</div>
    <p className="lineCause">{line.models[5].hold?t('P4 漏检，全批拦截，禁止应用。','P4 missed. All releases and application blocked.'):
      (Math.max(pace[0],pace[1])<pace[2]?t('切割出料快于回车，待运托盘会累积。','Cutting outruns return trips. Pickup queue grows.'):t('AGV 平均运力充足，集中出料时仍可能排队。','Average AGV capacity covers cutting. Bursts can still queue.'))+
      (Math.max(...pace.slice(0,3))<pace[3]?t(' 齐套快于施焊，焊前积压。',' Kits outpace welding.'):t(' 焊接累计等料 ',' Weld idle ')+duration(line.starved)+t('。','.'))}</p>
    <div className="lineQueues">{[2,3].map(i=>{
      const q=queues[i]
      return <button key={i} disabled={!q.peak} onClick={()=>{s.patch({tab:i});seek(q.at)}}>
        <span>{i===2?t('待运峰值','Pickup peak'):t('待焊峰值','Weld peak')}<IconArrowRight/></span>
        <b>{base.queues[i].peak} → {q.peak} {i===2?t('托','plts'):t('套','kits')}</b>
        <small>{t('最长等待 ','Max wait ')}{duration(q.maxWait)}</small>
      </button>
    })}</div>
    <details className="lineTrace"><summary>{t('逐车追踪','Truck trace')}　{next?t('下一台 ','Next ')+'#'+number(next.id)+' · '+duration(next.release):t('无待下线车辆','No releases left')}</summary>
      <label>{t('生产序号','Truck')}<select value={job} onChange={e=>setJob(+e.target.value)}>{line.jobs.map(j=><option key={j.id} value={j.id}>#{number(j.id)}</option>)}</select></label>
      {[[t('套料完成','Plan ready'),order.steps[0].end],...order.pallets.flatMap((p,i)=>[
        [t('托盘','Pallet ')+(i+1)+t(' 切完',' cut'),p.ready],[t('托盘','Pallet ')+(i+1)+t(' 取货',' pickup'),p.start],[t('托盘','Pallet ')+(i+1)+t(' 送达',' delivery'),p.done]]),
        ...[3,4,5].map(i=>[name(i,zh)+t(' 开始',' start'),order.steps[i].start]),
        [t('整车下线','Release'),order.release]].map(([label,at])=><button key={label} disabled={at==null} onClick={()=>seek(at)}>{label}<time>{duration(at)}</time></button>)}
    </details>
    <details><summary>{t('计算依据与边界','Model assumptions')}</summary>
      <p>{zh?'空线开工，60 台订单。每车用一张板，按两行各切 A、B、C 三件，每行一托。逐件按排版坐标与当前走刀策略计算，整线切割参数对六件生效。一个套料工位连续发单，多机并行切割。':'Empty line, 60 trucks. One sheet per truck, two rows of A, B and C, one pallet per row. Cut settings apply to all six profiles at their layout coordinates. One nesting desk feeds parallel cutters.'}</p>
      <p>{zh?'AGV 先到先运，按当前速度和加速度估算接驳段，途经所选路线，含装卸和空返。两托齐套后进入焊接、喷涂、总装，各一工位，间接移交耗时忽略。缓存无限，不计堵塞回传、会车、故障与交接班。':'FIFO vehicles use approach legs and the selected local route, handling and empty return. Both pallets must arrive for serial welding, coating and assembly. Single cells, unlimited buffers, no other transfer delays, traffic, downtime or breaks.'}</p>
      <p>{t('单托去程 / 空返 ','Loaded / empty ')}{duration(line.road.loaded)} / {duration(line.road.total-line.road.loaded)} · {t('单张切割 ','Sheet cut ')}{duration(pace[1]*line.config.cnc)}</p>
      <p>{zh?'瓶颈按单车平均占用秒数除以并行数取最大值。峰值按整批计算，仅计排队，不含在制。焊接等料不含首车前及末车后。8 h 产量只计放行车，质量提示不折算良率。拦截车移至隔离区。场景线为物流示意，发光点为工序进度，橙块为排队量。未接实机。':'The largest per-truck time divided by parallel capacity sets the rate limit. Batch peaks exclude work in progress. Weld idle excludes startup and shutdown. Shift counts releases only. Warnings do not predict yield. Holds go to quarantine. Schematic links, progress lights and queue blocks. Offline simulation.'}</p>
    </details>
  </>
}
export function LineStudy({schedule:s,frame,top,flip,resetView}){
  const body=useRef()
  const {zh}=useLanguage(),{line,state,close,revert,base,snapshot}=s
  useEffect(()=>{if(body.current)body.current.scrollTop=0},[state.tab])
  const t=(c,e)=>zh?c:e
  return <>
    <div ref={frame} className="lineMap"/>
    <div className="lineTitle">
      <button onClick={()=>close()}><IconArrowBackUp/>{t('返回','Back')}</button>
      <h2>{t('整线试算','Line study')}</h2>
      <span>{t('60 台 · 空线开工','60 trucks · empty start')}</span>
      <b className="lineYield">8 h　{base.output} → {line.output} {t('台','')}</b>
      <button onClick={flip}>{top?t('三维','3D'):t('俯视','Top')}</button>
      <button onClick={resetView} title={t('重置视角','Reset view')}><IconRotateClockwise/></button>
    </div>
    <div className="lineLegend"><span>{t('作业中','Busy')}</span><span>{t('排队','Queued')}</span><span>{t('等料 / 完成','Idle / done')}</span><span className="lineDiffKey">{t('± 同刻排队或下线变化','± Queue or release change vs. applied')}</span><b>{t('已下线 ','Released ')}{snapshot.released} / {line.config.orders}</b></div>
    <History schedule={s}/>
    <section className="lineSide glass">
      <div className="lineHead"><IconAdjustmentsHorizontal/>{t('工艺与资源','Process & resources')}<small>{t('离线仿真','Simulation')}</small><button aria-label={t('关闭整线试算','Close line study')} onClick={()=>close()}><IconX/></button></div>
      <div ref={body} className="scroll lineBody"><Controls s={s}/><Review s={s}/></div>
      <footer><button onClick={()=>lineCSV(line,base,zh)}><IconDownload/>CSV</button><button onClick={revert}>{t('还原参数','Revert')}</button><button disabled={!!line.models[5].hold} onClick={()=>close(true)}>{t('应用整线方案','Apply line plan')}<IconArrowRight/></button></footer>
    </section>
  </>
}
