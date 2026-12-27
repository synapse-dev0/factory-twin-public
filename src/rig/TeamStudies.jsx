import {clearance,clampShift,shopSequence} from './manufacturing'
import {revisionTag} from './designPolicy'
import React from 'react'
import {IconArrowUpRight,IconPlayerPauseFilled,IconPlayerPlayFilled,IconCheck,IconChevronRight,IconCornerUpLeft,IconAlertTriangle} from '@tabler/icons-react'
import {processDefaults} from './processPlan'
import {stages} from './simulation'
import {models} from './engineeringBatch'
import {departments} from './engineeringFlow'
import {needed,done,gates,dependencies,sources,studyProject} from './engineeringProjects'
import {jobName,portfolio,teamQueue,stationOf} from './departmentTasks'
import {purchasingRows} from './DesignCheck'
import {CapacityStudy} from './EngineeringExchange'

export function Choices({tr,values,value,select,label}){
  return <div className="prChoices" role="group" aria-label={tr(label)}>{values.map((v,i)=>
    <button key={v} aria-pressed={value===i} onClick={()=>select(i)}>{tr(v)}</button>)}</div>
}
export const rev=v=>'R'+String(v).padStart(2,'0')
const n=i=>String(i+1).padStart(2,'0')
function Row({name,value,warn}){
  return <div className={'prRow'+(warn?' accent':'')}><span>{name}</span><b>{value}</b></div>
}
function Metrics({values}){
  return <div className="teamMetrics">{values.map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b></div>)}</div>
}
function Playback({tr,player:{playing,u,seek,toggle}}){
  return <div className="prPlay"><button onClick={toggle} aria-label={tr(playing?'暂停仿真|Pause simulation':'播放仿真|Play simulation')}>{playing?<IconPlayerPauseFilled/>:<IconPlayerPlayFilled/>}</button>
    <input type="range" min="0" max="1" step=".001" value={u} aria-label={tr('仿真进度|Simulation position')} onChange={ev=>seek(+ev.target.value)}/><code>{Math.round(u*100)}%</code></div>
}

const operations=[
  '先切内孔，再沿外轮廓下料。|Cut bores before the perimeter.',
  '清除毛刺，核对定位边与坡口。|Deburr and check datum edges and bevels.',
  '核对定位基准、夹紧状态与施焊方式。|Check datums, clamps and weld setup.',
  '复核装配基准和加工余量。|Verify datums and machining allowance.',
  '检查表面处理与涂层覆盖。|Check surface preparation and coating.',
  '核对接口尺寸和装配顺序。|Check interfaces and assembly order.'
]
function Stations({tr,r,review,edit}){
  const current=stationOf(r,review.station)
  return <>
    <h3>{tr('各工位耗时|Station cycles')}<small>{tr('可直接点选模型中的工位|Pick a station in 3D')}</small></h3>
    <div className="teamRoute">{shopSequence(r.p).map((i,j)=>r.cycle[i]?<button key={i} aria-pressed={i===current} onClick={()=>edit({station:i})}>
      <code>{n(j)}</code>
      <span>{tr(stages[i])}</span>
      <i><em style={{width:(100*r.cycle[i]/r.peak)+'%'}} className={i===r.bottleneck?'slow':''}/></i>
      <b>{r.cycle[i]} s</b></button>:null)}</div>
    <p><strong>{tr(stages[current])}</strong>　{tr(operations[current])}</p>
  </>
}
function Automation(props){
  const {tr,r,tool,patch,player,edit}=props,{p}=r
  if(tool==='line'){
    const single=Math.max(...r.cycle.map((v,i)=>i===2?r.weld:v))
    const pair=Math.max(...r.cycle.map((v,i)=>i===2?Math.ceil(r.weld/2):v))
    return <>
      <Choices tr={tr} label="焊接工位|Weld cells" values={['单工位焊接|One weld cell','双工位并行|Two parallel cells']} value={+p.parallel} select={v=>{patch({parallel:!!v});edit({station:null})}}/>
      <Metrics values={[[tr('瓶颈工位|Bottleneck'),tr(stages[r.bottleneck])],[tr('小时产能|Hourly rate'),(3600/r.peak).toFixed(1)+tr(' 件| pcs')]]}/>
      <Stations {...props}/>
      <p>{tr('单工位 → 双工位，整线出件间隔|One → two cells, line cycle')} {single} → {pair} s　{tr(pair===single?'增加焊接工位后，最慢工序的耗时仍然不变。|Adding a weld cell does not improve this bottleneck.':'按连续运行估算，未计停机和等待。|Steady-state estimate, excluding downtime and queues.')}</p>
    </>
  }
  return <>
    <Row name={tr('作业对象|Study')} value={tr(r.row.label)+' · '+tr('焊枪空行程|Torch traverse')}/>
    <Row name={tr('工装压块偏移|Clamp offsets')} value={[0,1,2,3].map(i=>clampShift(p,i)).join(' / ')+' mm'}/>
    <Row name={tr('最小预留净距 · 估算|Min clearance · est.')} value={Math.min(...[0,1,2,3].map(i=>clearance(p,i)))+' mm'}/>
    <Choices tr={tr} label="焊枪路径|Torch path" values={['直达路径|Direct path','抬升避让|Lift clear']} value={+p.safe} select={i=>{patch({safe:!!i});player.seek(.5)}}/>
    <div className={'torchResult'+(p.safe?'':' blocked')}>{p.safe?<IconCheck/>:<IconAlertTriangle/>}
      <b>{tr(p.safe?'越过压块，路径无干涉|Clear of the central clamp':'直达路径与夹具干涉，请抬升避让|Path intersects the clamp. Lift clear.')}</b>
      <button onClick={()=>player.seek(.5)}>{tr('定位检查点|Inspect midpoint')}<IconChevronRight/></button></div>
    <Playback {...{tr,player}}/>
    <p>{tr('切换路径或点选压块，仿真暂停在检查点。播放或拖动进度查看完整动作。|Switching paths pauses at the clamp. Play or scrub to inspect the full motion.')}</p>
    <Row name={tr('施焊方式|Welding method')} value={tr(p.paired?'双侧协同|Two sides':'单侧施焊|One side')}/>
    <Row name={tr('整线瓶颈|Line bottleneck')} value={tr(stages[r.bottleneck])+' · '+r.peak+' s'}/>
  </>
}
function Portfolio({tr,ctx:{engineering:e,s},r,open,openHistory}){
  return <>
    <h3>{tr('三款产品的工程进度|Engineering progress')}<small>{tr('点击模型切换项目|Pick a model in 3D')}</small></h3>
    <div className="teamPortfolio">{models.map((m,i)=>{
      const t=portfolio(e,i)
      return <button key={i} aria-pressed={i===r.model} onClick={()=>open(i,null,'portfolio')}>
        <strong>{tr(m)}</strong><b>{t.issued} / {t.total}</b>
        <i><em style={{width:100*t.issued/t.total+'%'}}/></i>
        <small>{tr('待评审|Ready')} {t.ready}　{tr('退回|Returned')} {t.returned}　{tr('工厂已签收|Accepted')} {t.accepted}</small>
      </button>
    })}</div>
    <h3>{tr(r.product)} · {tr('任务进度|Task progress')}</h3>
    <div className="rdTaskList"><div className="rdTasks">{teamQueue(e,r.model,4).rows.map(p=>{
      const item=studyProject(p,s.p),deps=dependencies(p,4)
      const receipt=e.inbox?.[item.key]
      const text=done(p,4)?tr(receipt?.ack?'工厂已签收|Accepted':'待工厂签收|Sent to plant'):
        p.returned!=null?tr('退回|Returned')+' · '+tr(gates[p.returned]):
        deps.length?tr('等待|Waiting')+' · '+deps.filter(i=>!dependencies(p,i).length).map(i=>tr(gates[i])).join(' / '):tr('可评审|Ready')
      return <div key={item.key}><button className="rdTaskButton" onClick={()=>open(r.model,p.job,'review')}>
        <span><strong>{jobName(item,tr)}</strong><small>{item.part?.id||item.key} · {revisionTag(p)} · {tr(sources[p.source])}</small></span>
        <b className={done(p,4)?'released':''}>{text}</b><IconChevronRight/></button></div>
    })}</div></div>
    {openHistory&&<button className="prJump" onClick={openHistory}>{tr('在楼层回看交接记录|Replay handoffs on the floor')}<IconArrowUpRight/></button>}
  </>
}
function Review({tr,r,ctx:{engineering:e},review,edit,sendBack,inspect}){
  const {p,part,source}=r
  const receipt=e.inbox?.[r.key],returning=review.returnTo
  const signed=done(p,4)
  return <>
    <Metrics values={[[tr('工程文件|Document'),part?.id||r.key],[tr('制造方式|Source'),tr(sources[source])],[tr('已签环节|Signed'),needed(p).filter(k=>done(p,k)).length+' / '+needed(p).length]]}/>
    {source===2?<><h3>{tr('外购技术要求|Purchasing requirements')}</h3>
      {purchasingRows(r,tr,e).map(([name,value])=><Row key={name} name={name} value={value}/>)}
    </>:<>
      <Row name={tr('设计尺寸|Dimensions')} value={part.size+' mm'}/>
      {source===0?<><Row name={tr('预孔单边余量|Radial stock')} value={(p.allowance??processDefaults.allowance)+' mm'}/>
        <Row name={tr('定位基准|Datum')} value={tr(p.edgeDatum?'底面与两边|Face and edges':r.holes.length>1?'底面与两孔|Face and two bores':'单孔和侧边|Bore and edge')}/>
        <Row name={tr('装夹与施焊|Setup and weld')} value={tr(p.clamped?'已锁紧|Locked':'未锁紧|Open')+' · '+tr(p.paired?'双侧协同|Two sides':'单侧施焊|One side')}/>
        {p.ncReport&&done(p,2)?<>
          <Row name={tr('套料结果|Nesting')} value={p.ncReport.width+' × '+p.ncReport.height+' mm · '+p.ncReport.sheets+tr(' 张| sheets')+' · '+p.ncReport.yield.toFixed(1)+'%'}/>
          <Row name={tr('下料程序|Sheet program')} value={p.ncReport.blocks+tr(' 段| blocks')+' · '+r.feed+' mm/min · '+Math.round(p.ncReport.seconds)+' s'}/>
        </>:<Row name={tr('单件估时|Part estimate')} value={r.feed+' mm/min · '+r.cut+' s'}/>}
        {needed(p).includes(3)?<Row name={tr('机器人与瓶颈|Robot and bottleneck')} value={tr(p.safe?'抬升避让|Lift clear':'路径干涉|Conflict')+' · '+tr(stages[r.bottleneck])+' '+r.peak+' s'}/>:<Row name={tr('机器人验证|Robot verification')} value={tr('本次变更不涉及焊接轨迹|No weld path changes')}/>}
      </>:<Row name={tr('验收资料|Acceptance')} value={tr(source===3?'加工尺寸检验记录|Dimensional checks':'材料证明与尺寸报告|Material and dimensional reports')}/>}
    </>}
    <h3>{tr('评审清单|Review checklist')}<small>{tr('仅列所需环节|Required steps only')}</small></h3>
    <div className="teamChecks">{needed(p).map((i,step)=>{
      const ok=done(p,i),pending=dependencies(p,i).length
      const state=ok?'已签|Signed':p.returned===i?'退回修订|Returned':pending?'等待|Waiting':i===4?'待发布|Ready to release':'待处理|Ready'
      return <div key={i} className={ok?'signed':pending?'pending':'ready'}>
        <button aria-label={i===4?undefined:tr('前往|Go to')+' '+tr(departments[i])} disabled={i===4} onClick={()=>inspect(i)}>
          <i>{ok?<IconCheck/>:n(step)}</i><span>{tr(gates[i])}<small>{tr(departments[i])}</small></span>
          <b>{tr(state)}</b>{i!==4&&<IconChevronRight/>}
        </button>
        {ok&&!signed&&<button className="return" onClick={()=>edit({returnTo:returning===i?null:i})}><IconCornerUpLeft/>{tr('退回|Return')}</button>}
      </div>
    })}</div>
    {returning!=null&&!signed&&done(p,returning)&&<div className="teamReturn">
      <strong>{tr('退回至|Return to')} {tr(departments[returning])}</strong>
      <p>{tr(returning<2?'此环节和后续验证需要重新确认。|This step and downstream checks will need new signatures.':'只重做此项验证，另一项结果保留。|Only this check will reopen. The other report is preserved.')}</p>
      <button onClick={()=>edit({returnTo:null})}>{tr('取消|Cancel')}</button>
      <button onClick={()=>sendBack(returning)}>{tr('确认退回|Confirm return')}</button>
    </div>}
    {receipt&&<Row name={tr('工厂存档|Plant copy')+' · '+revisionTag(receipt)} value={tr(receipt.ack?'已签收|Accepted':'待签收|Awaiting receipt')}/>}
    {receipt&&receipt.version!==p.version&&<p>{tr('新版本待评审，工厂保留上次发布的工程文件。|The previous release stays at the plant until this revision is approved.')}</p>}
  </>
}
export function TeamStudy(props){
  const {ctx,tr,k,tool,study,review,edit}=props
  if(k===3)return <Automation {...props}/>
  if(tool==='portfolio')return <Portfolio {...props}/>
  if(tool==='forecast'){
    const update=patch=>ctx.updateEngineering(old=>({...old,...patch}))
    return <CapacityStudy study={study} tr={tr} e={ctx.engineering} update={update} updateEngineering={ctx.updateEngineering}
      expanded day={review.day??0} selectDay={day=>edit({day})}/>
  }
  return <Review {...props}/>
}
