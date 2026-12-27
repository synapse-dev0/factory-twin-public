import React from 'react'
import {IconArrowRight,IconChevronLeft,IconX,IconPlayerPauseFilled,IconPlayerPlayFilled,IconRotateClockwise} from '@tabler/icons-react'
import {RiskGroups} from './ReceiptEvidence'
import {checkOrder,segmentBounds} from './delivery'
import {parts,steps,activeStep} from './simulation'
import {caseNames,dateOf,codeOf} from './horizon'

const titles=[null,'交付预警|Delivery risk','工单备料|Order readiness','结构件焊接|Structural welding','资源调配|Resource allocation','方案效果对比|Trial results']

function Curve({week,tr,baseline,verify=false}){
  const x=i=>18+i*50,y=n=>89-78*n/week.total
  const points=(list,key)=>list.map((d,i)=>x(i)+','+y(d[key])).join(' ')
  const neutral=verify?baseline.days:week.days
  const ref=verify?'assembled':'plan'
  const legend=tr(verify?'原方案|Original':'计划|Plan')
  const series=tr(verify?'调整后|Trial':'预测|Forecast')
  const tone=week.gap?'risk':'met'
  return <div className={'forecastPlot '+tone}>
    <div><span>{tr('累计完工量|Cumulative output')}</span><span>{legend} <b>{neutral.at(-1)[ref]}</b></span><span>{series} <b>{week.output}</b></span></div>
    <svg viewBox="0 0 336 112" role="img" aria-label={week.days.map((d,i)=>dateOf(d.d)+' '+legend+' '+neutral[i][ref]+' '+series+' '+d.assembled).join(' / ')}>
      {[0,.5,1].map(f=><path key={f} d={'M18 '+y(f*week.total)+'h300'} stroke="#adc6d335" />)}
      <polyline fill="none" stroke="#b2c1cc" strokeWidth="1.6" strokeDasharray="5 4" points={points(neutral,ref)}/>
      <polyline fill="none" stroke="currentColor" strokeWidth="2.3" points={points(week.days,'assembled')}/>
      {week.days.map((d,i)=><g key={d.d}>
        <circle cx={x(i)} cy={y(d.assembled)} r={d.d===week.days.length?4:2.5} fill="currentColor"/>
        {i%2===0&&<text x={x(i)} y="107" fontSize="11" fill="#c5d0d8" textAnchor="middle">{dateOf(d.d)}</text>}
      </g>)}
    </svg>
  </div>
}

function Clip({s,set,tr}){
  const [from,to]=segmentBounds(s),done=s.u>=to
  const label=tr(done?'重播|Replay':s.running?'暂停|Pause':'继续|Play')
  const Icon=done?IconRotateClockwise:s.running?IconPlayerPauseFilled:IconPlayerPlayFilled
  return <div className="storyClip">
    <button onClick={()=>set({running:!s.running,u:done?from:s.u})} aria-label={label} title={label}><Icon/></button>
    <span>{tr(steps[s.stage][activeStep(s.stage,s.u)])}</span>
    <input aria-label={tr('工位演示进度|Cell playback')} type="range" min={from} max={to} step="any" value={s.u}
      onChange={e=>set({u:+e.target.value,running:false})} style={{'--value':100*(s.u-from)/(to-from)+'%'}}/>
  </div>
}

function Readiness({before,tr}){
  return <div className="kitScan">
    <div><span>{tr('预计到齐部件|Available by deadline')}</span><strong>{before.ready} / {parts.length}</strong></div>
    <div className="kitMeter">{parts.map((part,i)=><i key={part} title={tr(part)} className={before.missing.some(l=>l.part===i)?'missing':''}/>)}</div>
    {before.missing.map(l=><div className="missing" key={l.lot}>
      <span>{tr(parts[l.part])}　<code>{l.lot}</code></span>{tr('预计缺件|Shortage')}
    </div>)}
  </div>
}

export function Briefing({receipts,s,tr,set,visit,close,preview,openPlan,traceRisk}){
  const {chapter:n,week:w,choice,review}=s
  const {week:base,unit,orderCode,due,before,welding,trials}=review
  const after=n===5?checkOrder(w,unit):null
  const other=trials.find(t=>t.i!==choice)
  const end=before.end
  const alternativeLabel=other?.i===1?tr('改试增配转运车|Try one more AGV'):tr('改试增派焊接班组|Try a welding team')
  const title=tr(titles[n])
  const rigs=tr('台|rigs')
  const orderLink=tr('查看工单|View order')+' '+orderCode
  const action=(text,fn)=><button className="riskAction" onClick={fn}>{text}<IconArrowRight/></button>
  return <>
    <aside key={n} className="reviewHud" aria-label={title}>
      <div className="reviewHead">
        {n>1&&<button onClick={()=>visit(n-1)} aria-label={tr('返回|Back')}><IconChevronLeft/></button>}
        <h2>{title}</h2><code>{n===1?dateOf(1)+' – '+dateOf(due):orderCode}</code>
        <button onClick={close} aria-label={tr('关闭|Close')}><IconX/></button>
      </div>
      <div className="reviewBody">
        {n===1&&<>
          <div className="impact">
            <span><strong>{base.promise.received}</strong> / {base.total} {rigs}</span>
            <b>{tr(`签收缺口 ${base.promise.gap} 台|${base.promise.gap} receipt risk`)}</b>
          </div>
          <div className="cutoff">{tr(`${dateOf(0)} 收班 · 根据近 70 天工时、供料及装调能力预测|As of ${dateOf(0)} · based on 70 days of team hours, supply and assembly capacity`)}</div>
          <div className="reviewRow"><span>{tr('完工 / 发运 / 签收|Fit / ship / receive')}</span><strong>{base.output} / {base.promise.shipped} / {base.promise.received}</strong></div>
          {action(tr('核验签收与运输方案|Check delivery options')+' · '+codeOf(base.promise.first||base.total),()=>receipts())}
          <RiskGroups plan={base.promise} tr={tr} select={(id,type)=>type==='shop'&&welding?visit(2):receipts(id)}/>
          <details className="factoryCurve"><summary>{tr('查看完工曲线|Show output curve')}</summary><Curve week={base} tr={tr}/></details>
          <div className="reviewRow"><span>{tr(base.gap?'首台未完工|First unfinished':'末台已完工|Last finished')}</span><code>{orderCode}</code></div>
          <div className="reviewRow"><span>{tr('零件备齐|Parts ready')}</span><strong>{before.ready} / {parts.length}</strong></div>
          {base.hold&&<div className="reviewRow">{tr(base.hold.vehicle?'待签收|In transit':'缺料模拟|Held part')}<code>{base.hold.serial}</code></div>}
          <button className="reviewLink" onClick={welding?()=>visit(2):traceRisk}>{orderLink}<IconArrowRight/></button>
          <button className="reviewLink" onClick={openPlan}>{tr('查看七日计划|Open weekly plan')}</button>
        </>}
        {n===2&&<>
          <h3>{tr(parts[base.issue])} · {tr('尚未备齐|Pending')}</h3>
          <Readiness before={before} tr={tr}/>
          <p>{tr(`截至 ${dateOf(due)}，该批次有 ${end.waiting} 套结构件预计仍在排队等待焊接。|By ${dateOf(due)}, ${end.waiting} sets in this batch are still expected to be waiting for welding.`)}</p>
          {action(tr('定位焊接工位|Locate welding cell'),()=>visit(3))}
          <button className="reviewLink" onClick={traceRisk}>{tr('工单明细|Order details')}</button>
        </>}
        {n===3&&<>
          <h3>{tr(`${end.waiting} 套待焊|${end.waiting} sets awaiting welding`)}</h3>
          <div className="stepCounts">{[
            ['已切割|Cut',end.cut],['已焊接|Welded',end.welded],['待焊接|Waiting',end.waiting]
          ].map(([label,count])=><div key={label}>{tr(label)}<strong>{count}</strong></div>)}</div>
          <p>{tr(`按近 70 天记录估算每组可用工时。现有 ${base.teams} 个焊接班组，七天内预计只能完成 ${end.welded} 套。|Team hours are forecast from 70 simulated days. With ${base.teams} welding teams, ${end.welded} sets are expected in seven days.`)}</p>
          {action(tr('对比资源方案|Compare resources'),()=>visit(4))}
        </>}
        {n===4&&<>
          <div className="reviewRow"><span>{tr('当前七日预计完工|Current 7-day output')}</span><strong>{base.output} / {base.total} {rigs}</strong></div>
          {trials.map(({i,week:t})=><button className="resourceOption" onClick={()=>visit(5,i)} key={i}>
            <span>{tr(caseNames[i])}<small>{i===1?tr(`转运车 ${base.vehicles} → ${t.vehicles} 辆|AGVs ${base.vehicles} → ${t.vehicles}`):tr(`焊接班组 ${base.teams} → ${t.teams} 组|Weld teams ${base.teams} → ${t.teams}`)}</small></span>
            <strong className={t.gap?'missing':'met'}>{t.output} {rigs}</strong><IconArrowRight/>
          </button>)}
          <p>{tr('每次仅调整一项资源，订单、供料与班次保持不变。|Each resource is tested independently. Orders, supply and shifts stay fixed.')}</p>
          <button className="reviewLink" onClick={openPlan}>{tr('手动调整计划|Edit plan manually')}</button>
        </>}
        {n===5&&<>
          <div className="reviewRow"><span>{tr(caseNames[choice])}</span><b className={w.gap?'missing':'met'}>{w.gap?tr(`仍差 ${w.gap} 台|${w.gap} short`):tr('厂内完成|Shop complete')}</b></div>
          <Curve week={w} tr={tr} verify baseline={base}/>
          <div className="reviewRow"><span>{tr('第 7 天积压待焊|Pending welds')}</span><strong>{before.end.waiting} → {after.end.waiting} {tr('套|sets')}</strong></div>
          <div className="reviewRow"><span>{orderCode} · {tr('备齐|Ready')}</span><strong>{before.ready}/{parts.length} → {after.ready}/{parts.length}</strong></div>
          <div className="reviewRow"><span>{tr('预计装调完成|Rig completion')}</span><strong>{after.fitted<=due?dateOf(after.fitted):tr('超出七日|Beyond 7 days')}</strong></div>
          <div className="reviewRow"><span>{tr('整批完工|Batch completion')}</span><strong>{after.clearedOn?dateOf(after.clearedOn):tr('超出七日|Beyond 7 days')}</strong></div>
          <div className="reviewRow"><span>{tr('客户按期签收|On-time receipts')}</span><strong>{base.promise.received} → {w.promise.received} / {w.total}</strong></div>
          {w.promise.gap>0&&!w.gap&&<p>{tr('整机已全部完工，普通运输仍有逾期风险。按原计划核算新增班组和加急费用。|All rigs can finish, but regular freight misses the deadline. Include the extra robot team and freight against the original schedule.')}</p>}
          {action(tr('继续核验发运与签收|Review outbound plan')+' · '+orderCode,()=>receipts(unit))}
          {w.gap>0&&other&&<button className="reviewLink" onClick={()=>visit(5,other.i)}>{alternativeLabel}</button>}
          <button className="reviewLink" onClick={()=>visit(4)}>{tr('返回方案对比|Compare resources')}</button>
          <button className="reviewLink" onClick={preview}>{tr('仅预览厂内调配|Preview factory resources only')}</button>
        </>}
        <small className="reviewNote">{tr('模拟数据 · 完工后计入发运等待与运输时间|Simulation · receipt includes dispatch and transit')}</small>
      </div>
    </aside>
    {s.stage>=0&&<Clip s={s} set={set} tr={tr}/>}
  </>
}
