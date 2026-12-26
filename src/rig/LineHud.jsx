import React from 'react'
import {IconChevronRight,IconCheck,IconPlayerPlayFilled,IconRotateClockwise,IconArrowRight} from '@tabler/icons-react'
import {Field} from './Desk'
import {codeOf} from './horizon'
import {lineSchedule,routesByLine,parallelAt} from './productionRoutes'
import './lineHud.css'

export function LineHud({ctx}){
  const {s,set,tr,edit,openLine,apply,restore,start,material,go}=ctx
  const {routing:k,branch=0,operationNo=0}=s
  const {spec,sections,capacity,limit,minutes}=s.work?.timeline||lineSchedule(k,s.p,s.option.order)
  const live=s.parallel?parallelAt(s.work.timeline,s.routeU):null
  const states={offline:'停机|Down',blocked:'待齐套|Blocked',waiting:'待合流|Waiting',done:'已完成|Done'}
  const lane=sections[branch],op=lane.operations[operationNo]
  const compare=lineSchedule(k,s.applied)
  const seek=(i,j)=>set({parallel:false,branch:i,operationNo:j,routePlay:s.autoMotion,routeU:0})
  const isFrame=k==='SF',demo=spec.optional
  const ready=Math.min(s.option.order,capacity*7)
  const short=s.option.order-ready
  return <section className="lineHud">
    <div className="blankChoice">
      <select aria-label={tr('选择产线|Choose line')} value={k} onChange={e=>openLine(e.target.value)}>
        {Object.entries(routesByLine).map(([key,v])=><option value={key} key={key}>{tr(v.name)}{v.optional?' · '+tr('独立示例|Study'):''}</option>)}
      </select>
      <button onClick={()=>go(2,3)}>{tr('七日预测|Forecast')}<IconChevronRight/></button>
    </div>
    {sections.length>=3&&<button className="multiStart" aria-pressed={s.parallel} onClick={()=>set({parallel:!s.parallel,routePlay:s.autoMotion,routeU:0,routeChain:false})}>
      {tr(s.parallel?'返回单工位|Single station':'多支线同屏演示|Play branches together')} <IconPlayerPlayFilled/></button>}
    <div className="branchPlayer">
      <div className="lineText"><b>{live?Math.floor(s.routeU*minutes)+" / "+minutes+" min":tr(op.label)}</b><code>{Math.round(100*(s.routeU||0))}%</code></div>
      <input type="range" aria-label={tr('工步进度|Station progress')} min="0" max="1" step=".002" value={s.routeU||0} onChange={e=>set({routePlay:false,routeU:+e.target.value})}/>
      <div className="choices">
        <button onClick={()=>set({routePlay:!s.routePlay,routeU:s.routeU===1?0:s.routeU})}>{tr(s.routePlay?'暂停工步|Pause':s.routeU===1?'重播工步|Replay':'播放工步|Play')}</button>
        {!live&&<button aria-pressed={!!s.routeChain} onClick={()=>set({routeChain:!s.routeChain,routePlay:!s.routeChain||s.routePlay,routeU:s.routeU===1?0:s.routeU})}>{tr(s.routeChain?'取消连播|Stop sequence':'按支线连播|Play sequence')}</button>}
      </div>
      {live?<div className="liveOps">{live.map(({j,status,op},i)=><button key={i} className={status} onClick={()=>seek(i,j)}>{i+1}　{tr(sections[i].name)} <span>{tr(states[status]||op.label)}</span></button>)}</div>:
      <small>{tr('点时间条查看工步。连播依次展示各支线，实际可并行。|Select an operation below. Playback visits each branch in turn.')}</small>}
    </div>
    <div className="traceHero"><div><b>{tr(spec.name)}</b><code>{demo?tr('参考工艺|Reference'):codeOf(s.unit)}</code></div>
      <p>{tr('首件用时|First pass')} {minutes} min　·　{tr('支线产能上限|Station limit')} {capacity} {tr('套/班|sets/shift')}</p>
      <div>{tr('限制环节|Constraint')} <span>{tr(limit.name)} · {limit.slowest} min</span></div>
    </div>
    <div className="sub">{tr('首件并行作业|First-piece timing')} <code>0 — {minutes} min</code></div>
    <div className="workTimeline">{sections.map((v,i)=><div key={i}>
      <div className="lineText"><span>{i+1}　{tr(v.name)}</span><code>{v.wait?tr('等待|Wait')+' '+v.wait+' min':v.after.length?'← '+v.after.map(n=>n+1).join(' + '):''}</code></div>
      <div className="timeLane">{v.operations.map((a,j)=><button key={j} aria-pressed={live?live[i].j===j&&live[i].status==='active':a===op} className={a.automated?'auto':''}
        onClick={()=>seek(i,j)} aria-label={tr(v.name)+' '+tr(a.label)} title={tr(a.label)+' · '+a.duration+' min'} style={{left:100*a.start/minutes+'%',width:100*a.duration/minutes+'%'}}>{a.duration/minutes>.058?j+1:''}</button>)}
        {live&&v.stop>0&&<i style={{left:0,width:100*v.stop/minutes+'%'}}/>}
        {live&&<div className="cursor" style={{left:s.routeU*100+'%'}}/>}
        {v.wait>0&&<i style={{left:100*v.end/minutes+'%',width:100*v.wait/minutes+'%'}}/>}</div>
    </div>)}</div>
    <div className="lineLegend">{tr('蓝灰 · 人形机器人或设备　薄荷绿 · 机械臂　斜线 · 等待|Grey · humanoid / machine　Mint · arm　Hatch · wait')}</div>
    {!live&&<div className="traceHero">
      <div><b>{tr(op.label)}</b><code>{op.start}–{op.end} min</code></div>
      <p>{op.id} · {tr(op.owner)} · {tr(op.automated?'报工 + 程序号|Report + program':'工位报工|Station report')}</p>
      <div><span>{tr(lane.name)}</span><code>{lane.capacity} {tr('套/班|sets/shift')}</code></div>
    </div>}
    {isFrame&&<>
      <Field field="frameStop" caption={tr('底座支线每班停机|Base downtime per shift')} p={s.p} min={0} max={450} step={30} edit={edit} unit="min"/>
      <div className="choices"><button onClick={()=>edit({frameStop:300})}>{tr('试算停机 5 小时|5 h outage')}</button><button onClick={()=>edit({frameStop:0})}>{tr('恢复生产|Resume')}</button></div>
      <div className="lineText">{tr('日上限 · 已应用 → 试算|Daily cap · applied → trial')}<code>{compare.capacity} → {capacity}</code></div>
      <div className="lineText">{tr('七日滑轮架最多齐套|7-day frame ceiling')}<code className={short?'caution':''}>{ready} / {s.option.order}</code></div>
    </>}
    {!demo&&<div className="lineText">{tr('七日整机预计完工|Rig forecast')}<code>{s.appliedWeek.output} → {s.week.output}</code></div>}
    {!live&&<><div className="sub">{tr('支线工位|Branch stations')}<code>{branch+1} / {sections.length}</code></div>
    <div className="eventTrail">{lane.operations.map((a,j)=><button className={a===op?'next':''} key={a.id} onClick={()=>seek(branch,j)}><i/>{tr(a.label)}<small>{a.duration} min</small></button>)}</div>
    {k==='MM'&&<button className="traceLaunch" onClick={()=>start(2,branch===1?8+operationNo:operationNo,true,4)}>{tr('演示该工位|Play station')} <IconPlayerPlayFilled/></button>}
    {isFrame&&branch===0&&<button className="traceLaunch" onClick={()=>start(2,branch===0?operationNo:0,true,6)}>{tr('架体支线三维演示|Frame cell demo')}<IconPlayerPlayFilled/></button>}
    {!demo&&<button className="traceLaunch" onClick={()=>material(spec.index,isFrame?['SF-SC','SF-SB','SF-SG','SF-SC'][branch]:'',0)}>{tr('查看对应物料|Trace related part')}<IconArrowRight/></button>}
    </>}
    <p className="footnote">{tr(live?'首件从班初开始。工位按从左到右、从后到前编号，黄色表示等待或停机。点支线查看单个工位。时间为模拟累计工作分钟。|First pass from shift opening in simulated working minutes. Rear row first, left to right. Amber means waiting or down. Select a lane for detail.':'各工位独立并行，按最慢工位和可用分钟估算稳态上限。首件图不含停机和排队，时长与工位号均为示例。|Independent stations. Limits use available minutes and the slowest operation. First-pass timing excludes outages and queues. Illustrative times and station IDs.')}</p>
    {demo&&<p className="footnote">{tr('此路线仅供工艺对照，未计入当前整机。是否折弯按图样确定。|Reference route only, outside this order. Bending depends on drawing.')}</p>}
    {s.changed&&<div className="choices"><button onClick={restore}><IconRotateClockwise/>{tr('撤销试改|Revert')}</button><button onClick={apply}><IconCheck/>{tr('应用到本次模拟|Apply locally')}</button></div>}
  </section>
}
