import React from 'react'
import {IconArrowRight,IconChevronLeft,IconDownload,IconCheck,IconArrowBackUp} from '@tabler/icons-react'
import {dateOf,signals} from './horizon'
import {decisionStudy,signalImpact} from './decisions'
import {checkOrder} from './delivery'
import {download} from './PartsPanel'
import {Field} from './Desk'
import './decision.css'
const due=(n,tr)=>n>7?tr('七日外|Later'):dateOf(n)
const names={downtime:'故障停机|Downtime',reject:'焊接返工率|Rework rate',supply:'来料能力|Inbound',cut:'切割有效工时|Cut hours',travel:'两段载货行程|Loaded trips',weld:'班组有效工时|Weld hours'}
const units={downtime:'min',reject:'%',supply:'套|sets',cut:'h',travel:'min',weld:'h'}
function curve(data,lo,hi,x=0){
  return data.map((v,i)=>(i?'L':'M')+((x+i)*10+4)+' '+(27-(v-lo)*22/(hi-lo||1))).join(' ')
}
export function SignalSummary({ctx}){
  const {s,tr,set}=ctx,day=Math.max(1,s.day),chosen=s.signal||'weld'
  const impact=signalImpact(s.p,s.option,chosen,s.week)
  const metric=signals[chosen],unit=tr(units[chosen])
  return <details className="signals">
    <summary>{tr('六项时序预测与回测|Forecast signals & backtest')}</summary>
    <p className="footnote">{tr(s.p.lossModel?'已将额外停机及返工预测计入排产。|Additional forecast losses applied.':'停机与返工仅作观察。可在“设备停机与返工试算”中计入排产。|Additional loss signals are optional. Enable them under downtime & rework.')}</p>
    <div className="signalDates">{s.week.days.map(d=><button className={day===d.d?'on':''} key={d.d} onClick={()=>set({day:d.d})}>{dateOf(d.d).slice(-2)}</button>)}</div>
    {Object.entries(signals).map(([key,a])=>{
      const y=[...a.past.slice(-7),...a.values],lo=Math.min(...y),hi=Math.max(...y)
      return <button key={key} aria-pressed={key===chosen} className="signalRow" onClick={()=>set({signal:key})}>
        <span>{tr(names[key])}</span>
        <svg viewBox="0 0 140 32" aria-hidden="true" fill="none">
          <path d={curve(y.slice(0,7),lo,hi)} stroke="#8ca4b3" strokeWidth="1.6"/>
          <path d={curve(y.slice(6),lo,hi,6)} stroke="#72efce" strokeWidth="1.6" strokeDasharray="3 2"/>
          <path d="M69 1 V31" stroke="#516674"/>
          <circle cx={64+day*10} cy={27-(a.values[day-1]-lo)*22/(hi-lo||1)} r="2.6" fill="#f7c071"/>
        </svg>
        <code>{a.values[day-1].toFixed(2)} {tr(units[key])}</code>
      </button>
    })}
    <p className="footnote">{dateOf(day)}　{tr('灰线为最近七日模拟记录，虚线为未来七日预测。各图纵轴独立。|Last seven samples in grey. Next seven forecasts dashed. Scales differ.')}</p>
    <section className="impact">
      <b>{tr(names[chosen])} · {tr('对交付的影响|Effect on delivery')}</b>
      <p>{tr('只替换这一项，其他条件保持不变。|Only this signal changes.')} {tr('完工 / 按期签收|Finished / On time')}</p>
      {impact.cases.map((item,i)=><div key={i}>
        <span>{tr(item.label)}</span>
        <i style={{'--finish':item.output/s.week.total*100+'%','--receive':item.received/s.week.total*100+'%'}}/>
        <code>{item.output} / {item.received}</code>
      </div>)}
      <p>{tr(!impact.used?'当前排产未启用此项损失。|This loss is disabled.':impact.change?'首个受影响日期|First difference':'本次未改变每日完工或按期签收数量。|No change to daily output or receipts.')}{impact.used&&impact.change?' '+dateOf(impact.change):''}</p>
      <button className="wide" onClick={()=>ctx.receipts(s.week.promise.first||s.unit)}>{tr('核验运输与增产方案|Check production and dispatch')} <IconArrowRight/></button>
    </section>
    <div className="lineText">{tr(names[chosen])} · MAE<code>{metric.mae.toFixed(2)} {unit}</code></div>
    <div className="lineText">{tr('上周同期基线误差|Seasonal MAE')}<code>{metric.weekly.toFixed(2)} {unit}</code></div>
    <p className="footnote">{tr('每项使用 70 日模拟序列，14 次滚动回测。切割按单台设备计，载货时间不含空返与拥堵倍率，来料按整套取整。|70 simulated days per series, 14 rolling tests. Per-bed cutting. Loaded time excludes returns and traffic. Supply is rounded down.')}</p>
  </details>
}
export function DecisionEntry({ctx}){
  const {s,tr,set}=ctx,v=s.lastCheck
  const open=()=>{
    const audit=decisionStudy(s.p,s.option,s.week)
    set({audit,trialId:audit.best?.key||audit.cases[0]?.key,unit:audit.unit,day:7,walk:-1})
  }
  return <>
    {v&&<div className="checkReceipt"><b>{v.code} · {tr(v.title)}</b>
      <div className="lineText">{tr('整批预计完工|Batch forecast')}<code>{v.output} → {s.week.output} / {s.week.total}</code></div>
      <div className="lineText">{tr('本台预计装机|Selected rig')}<code>{due(v.fitted,tr)} → {due(checkOrder(s.week,v.unit).fitted,tr)}</code></div>
      <button onClick={()=>set({p:v.p,option:v.option,lastCheck:null})}><IconArrowBackUp/>{tr('还原试算前配置|Restore baseline')}</button>
    </div>}
    <button className="traceLaunch" onClick={open}>{tr(s.week.gap?'对比措施并核验首台风险工单|Compare actions for first at-risk rig':'核对末台工单及资源方案|Verify last rig & resources')}<IconArrowRight/></button>
  </>
}
export function DecisionHud({ctx}){
  const {s,set,tr}=ctx,{base,before,unit,code,best,cases,reason}=s.audit
  const test=cases.find(a=>a.key===s.trialId)
  const close=()=>set({audit:null,trialId:null})
  const commit=()=>set({audit:null,p:test.p,option:test.option,lastCheck:{unit,code,title:test.title,output:base.output,fitted:before.fitted,p:s.p,option:s.option}})
  return <section className="decisionHud">
    <div className="traceBack"><button onClick={close}><IconChevronLeft/>{tr('七日预测|Forecast')}</button>
      <code>{dateOf(1)} — {dateOf(7)}</code></div>
    <div className="traceHero"><div><b>{code}</b><code>{before.ready} / 10 {tr('齐套|ready')}</code></div>
      <p>{tr(reason)}</p>
      {base.hold&&<p>{base.hold.serial} · {tr(base.hold.vehicle?'待签收|In transit':'缺料模拟|Simulated hold')}</p>}
      <div>{tr('预计缺件|Missing')}<code>{before.missing.map(v=>v.lot).join(' · ')||'—'}</code></div>
    </div>
    <div className="sub">{tr('保持订单与截止日不变|Fixed order & due date')}<code>{base.output} / {base.total}</code></div>
    <div className="decisionOptions">
      {cases.map(c=><button aria-pressed={test===c} key={c.key} onClick={()=>set({trialId:c.key})}>
        <span>{tr(c.title)}</span><small>{c===best?tr('优先试算|First pick'):''}</small><code>{c.gain>0?'+':''}{c.gain}</code></button>)}
    </div>
    <p className="footnote">{tr(best?'优先选择七日增产最多的方案，同等效果优先少改一项。未比较成本。|Largest output gain, fewer changes on ties. Costs excluded.':'所列措施均未提高七日完工量。|No tested option raises seven-day output.')}</p>
    {test&&<>
      <div className="sub">{tr('核验同一工单|Verify same rig')}<code>{code}</code></div>
      <div className="verification">
        <h3>{tr(test.title)}</h3>
        <div className="lineText">{tr('预计装机日|Fit date')} <code>{due(before.fitted,tr)} → {due(test.after.fitted,tr)}</code></div>
        <div className="lineText">{tr('部件齐套数|Ready assemblies')} <code>{before.ready} → {test.after.ready} / 10</code></div>
        <div className="lineText">{tr('整批预计完工|Batch forecast')} <code>{base.output} → {test.w.output} / {base.total}</code></div>
        <div className="lineText">{tr('剩余完工缺口|Shop gap')} <code className={test.w.gap?'caution':'mint'}>{test.w.gap}</code></div>
        <div className="lineText">{tr('按期签收|On-time receipts')} <code>{base.promise.received} → {test.w.promise.received}</code></div>
        <div className="compareDays">{test.w.days.map((d,j)=><div key={j}>
          <code>{d.assembled}</code><div><i style={{height:100*base.days[j].assembled/base.total+'%'}}/><i style={{height:100*d.assembled/base.total+'%'}}/></div>
          <small>{dateOf(j+1).slice(-2)}</small></div>)}</div>
        <p className="footnote">{tr('每日累计装机 · 灰为原方案，绿为试算。仅预测厂内完工。|Cumulative fit. Grey baseline, green trial. Factory completion only.')}</p>
      </div>
      <button className="traceLaunch" onClick={commit}><IconCheck/>{tr('带入七日试算|Preview in weekly plan')}</button>
      <button className="wide" onClick={()=>download(code+'-scenario',[
        ['Simulation',code,tr(test.title),base.total,s.revision],['Date','Target','Before','Trial','Kits before','Kits trial','Gap after'],
        ...test.w.days.map((d,i)=>[dateOf(d.d),d.plan,base.days[i].assembled,d.assembled,base.days[i].kits,d.kits,d.short])
      ])}><IconDownload/>{tr('导出逐日对比|Export daily comparison')}</button>
    </>}
  </section>
}
export function ResourceControls({ctx}){
  const {s,tr,edit}=ctx
  return <details><summary>{tr('切割设备与配送条件|Cutters & transfer conditions')}</summary>
    <Field caption={tr('切割机数量|Cutting beds')} min={1} max={2} field="beds" p={s.p} edit={edit}/>
    <Field caption={tr('载货耗时倍率|Loaded trip factor')} min={1} max={6} step={.5} unit="×" field="travel" p={s.p} edit={edit}/>
    <p className="footnote">{tr('用于模拟备用设备和通道拥堵，空返时间保持不变。|Simulates a spare machine and congestion. Empty returns stay fixed.')}</p>
  </details>
}
