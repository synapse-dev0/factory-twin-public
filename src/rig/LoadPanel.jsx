import React from 'react'
import {IconArrowRight,IconX} from '@tabler/icons-react'
import {parts} from './simulation'
import {removePattern} from './loadPlan'
export const minutes=t=>(t/60).toFixed(1)+' min'
export function CutTrial({ctx}){
  const {s,tr,go}=ctx
  const {pattern:a,week:w,trial}=s
  return <div className="cutTrial">
    <div className="lineText">{tr('本批切割|Batch cut')}<code>{minutes(a.seconds)} · {a.sets} {tr('套|kits')}</code></div>
    {!a.valid?<p className="caution">{tr('当前排版不足一套或未通过校验，无法发送至制造办公室。|Check stock, positions and set quantities before sending.')}</p>:<>
      <div className="lineText">{tr('每套平均用时|Average per set')}<code>{minutes(a.average)} · {a.sheets} {tr('张|sheets')}</code></div>
      <div className="lineText">{tr('当班完工 · 当前 → 纳入后|Shift · now → trial')}<code>{s.sim.output} → {trial.shift.output}</code></div>
      <div className="lineText">{tr('七日完工 · 当前 → 纳入后|Week · now → trial')}<code>{w.output} → {trial.week.output}</code></div>
      <p className="footnote">{tr('按当前图号组合重复排产。相同总成、材质和厚度的旧任务将被替换，其他已排任务共用切割机。|Repeat this mix. Replace the same assembly, grade and gauge. Linked batches share the bed.')}</p>
      {a.excess>0&&<p className="footnote">{tr('多余板件计入工时，不增加备齐的套数|Excess parts consume time without adding sets')} · {a.excess}</p>}
      {s.scheduleLinked&&<button className="traceLaunch" onClick={()=>go(2,1)}>{tr('核对单日排产|Inspect shift')}<IconArrowRight/></button>}
    </>}
  </div>
}
export function LoadPanel({ctx}){
  const {s,tr,edit,go,prepare}=ctx
  const work=s.sim.work
  return <details className="linkedLoads" open={!!work}>
    <summary>{tr('切割机负荷|Cutting schedule')} · {work?work.entries.length+' '+tr('个排版|patterns'):tr('参考批次|Reference')}</summary>
    {work?<>
      {work.entries.map(a=><div key={a.key} className="scheduledRow">
        <button onClick={()=>prepare({index:a.index,id:a.id})}>
          <span>{tr(parts[a.index])} · {a.solo?a.id:tr('混排|Mix')}　{a.gauge} mm</span>
          <code>{a.valid?a.qty+' '+tr('件|pcs')+' / '+a.sheets+' '+tr('张|sheets')+' / '+minutes(a.seconds):tr('请重新排版|Re-nest')}</code></button>
        <button title={tr('从模拟排产中移除|Remove from trial')} onClick={()=>edit({programs:removePattern(s.p,a.key).programs})}><IconX/></button>
      </div>)}
      <div className="lineText">{tr('平均每台切割用时|Cut time per rig')} <code>{work.valid?minutes(work.average):'—'}</code></div>
      <div className="lineText">{tr('首套放行|First kit release')} <code>{work.valid?minutes(work.elapsed(1)):'—'}</code></div>
      <p className="footnote">{tr('各图号的板件备齐后才能进入下一步。未排产的板件按已备齐处理。|Kits await all linked quantities. Other blanks are assumed ready.')}</p>
    </>:<p className="footnote">{tr('当前使用中桅杆六件参考工时。制造办公室载入研发中心的套料方案后，按整板刀路估算耗时。|Six-piece reference. Load a cut plan from R&D to preview whole-sheet cutting time.')}</p>}
    <button className="traceLaunch" onClick={()=>go(2,0)}>{tr('研发中心 · 套料工作台|R&D · Nesting')}<IconArrowRight/></button>
  </details>
}
