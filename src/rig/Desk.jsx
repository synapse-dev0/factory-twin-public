import {ResourceControls} from './DecisionHud'
import {LoadPanel} from './LoadPanel'
import {paths,ops,assemblyStep,dateOf,codeOf} from './horizon'
import {HudTitle,AssemblyGroups} from './Hud'
import React from 'react'
import {IconArrowRight,IconCheck,IconDownload,IconRotateClockwise,IconChevronRight,IconChevronLeft,IconX,IconAlertTriangle} from '@tabler/icons-react'
import {parts,stages,clock,layout,names,partStation,WHOLE,steps} from './simulation'
export function Field({field,caption,unit,min,max,step=1,p,edit}){
  const value=p[field]
  return <label className="field"><span>{caption}<b>{value} <small>{unit}</small></b></span>
    <input type="range" aria-label={caption} min={min} max={max} step={step} value={value} onChange={e=>edit({[field]:+e.target.value})} style={{'--value':(value-min)/(max-min)*100+'%'}}/>
  </label>
}
export function Sheet({s,edit,tr}){
  const {p,sim:{plan}}=s
  return <svg className="sheet" viewBox="-90 -360 7580 4230" role="img" aria-label={tr('钢板排版与余料|Sheet layout and offcut')}>
    <defs><pattern id="hatch" width="140" height="140" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="140" height="140" fill="#194840"/><rect width="17" height="140" fill="#36665b"/></pattern></defs>
    <rect width="7400" height="3640" fill="#263643" stroke="#8698a7" strokeWidth="22"/>
    <path d="M0 0V-180H7400V0" stroke="#50697c" strokeWidth="18" fill="none"/>
    <text x="3700" y="-95" textAnchor="middle" fill="#d6e9f6" fontSize="265" stroke="#101b26" strokeWidth="48" paintOrder="stroke">7400 × 3640 × 16 mm</text>
    {plan.parts.map((item,i)=>{
      const selected=p.slot===i,kind=item.type
      return <g key={i} transform={'translate('+(3700+1000*item.x)+' '+(1820+1000*item.z)+') rotate('+item.angle+')'} onClick={()=>{if(!kind)edit({slot:i})}} style={{cursor:kind?'default':'pointer'}}>
        <title>{item.id+' · '+tr(names[kind])}</title>
        <polygon points={plan.outlines[kind].map(([x,y])=>[1000*x,1000*y].join(',')).join(' ')} fill={selected?'#77ead2':kind?'#70879b':'#9baec1'} stroke="#10202b" strokeWidth="13"/>
        {plan.bores[kind].map(([x,y,r],j)=><circle key={j} cx={1000*x} cy={1000*y} r={1000*r} fill="#17212a"/>)}
        {!kind&&<text textAnchor="middle" y="92" fill="#141f2c" fontSize="270" fontWeight="700">{item.id}</text>}
      </g>
    })}
    <rect x={7400-plan.strip} y="0" width={plan.strip} height="3640" fill="url(#hatch)"/>
    <text transform={'translate('+(7520-plan.strip/2)+' 1920) rotate(-90)'} textAnchor="middle" fill="#bcfdeb" fontSize="303">{plan.strip} mm</text>
    <text x="2900" y="2480" fill="#96acbc" textAnchor="middle" fontSize="280">{tr('未排区域|Unassigned stock')}</text>
  </svg>
}
export function Drawing({p,tr}){
  const H=500,len=p.length,x=34,K=340/len,near=x+p.hole*K,far=x+340-120*K
  return <svg className="drawing" viewBox="0 0 410 156" role="img" aria-label={tr('中桅杆侧板下料图|Middle mast side plate drawing')}>
    <defs><pattern id="grid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" stroke="#263e51" fill="none" strokeWidth=".8"/></pattern></defs>
    <rect width="410" height="156" fill="url(#grid)"/>
    <g stroke="#b4d4e5" strokeWidth="1.2" fill="#314b61"><rect x={x} width="340" y="53" height={H*K}/>
    {[near,far].map((v,i)=><g key={i}><circle cx={v} cy={53+250*K} r={25*K} fill="#080f19" stroke="#80ffdd"/>
      <path d={'M'+(v-7)+' '+(53+250*K)+'h14m-7 -7v14'} stroke="#80ffdd" strokeWidth=".8"/></g>)}
    </g>
    <g stroke="#8eaabd" strokeWidth=".85" fill="none"><path d="M34 47V15m0 11h340m0 -11v32M30 30l8 -8m332 8l8 -8"/>
      <path d={'M380 53h14m-7 0v'+H*K+'m-7 0h14'}/></g>
    <path d={'M'+near+' '+(56+250*K)+'v41l14 12h12'} stroke="#f7b352" strokeWidth=".9" fill="none"/>
    <g fontFamily="Plex Mono,monospace" fontSize="12" fill="#d5e4f1"><text x="204" y="19" textAnchor="middle">{len}</text>
    <text x="402" y="71" transform="rotate(-90 402 71)" textAnchor="middle">500</text>
    <text x={near+29} y={113+250*K} fill="#80ffdd">{tr('孔心距左端|Offset')} {p.hole}</text>
    <text x="376" y="133" textAnchor="end">2× Ø50 · t16</text></g>
  </svg>
}
export const knobs=[
  ['feed','切割速度|Cutting speed','m/min',1.6,3.6,.1],['bevel','坡口进给|Bevel feed','m/min',.6,1.8,.05],
  ['weld','焊接速度|Weld travel','mm/s',4,9,.5],['mill','铣削进给|Mill feed','mm/min',300,780,20],
  ['passes','喷涂遍数|Coating passes','',1,2,1],['check','单点检测时间|Time per check','s',45,135,5]]
export function Knob({i,...ctx}){
  const [field,name,unit,min,max,step]=knobs[i]
  return <Field {...ctx} field={field} caption={ctx.tr(name)} unit={unit} min={min} max={max} step={step}/>
}
function saveCSV(s,base,tr){
  const rows=[[tr('模拟方案|Simulation'),s.revision,tr('板件|Plate'),s.sim.plan.parts[s.p.slot].id],
    ...Object.entries(s.p).filter(([k])=>k!=='programs'&&k!=='hold'),['SP mm','X','Y','rotation'],...s.sim.plan.parts.map(p=>[p.id,p.left,p.top,p.angle]),
    [tr('台序|Rig'),...stages.map(tr),tr('原方案完工|Base completion')],...s.sim.jobs.map((j,i)=>[j.id,...stages.map((_,k)=>clock(j.ops[k].end)),clock(base.jobs[i]?.end)])]
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const tag=document.createElement('a');tag.href=url;tag.download='Mast-Trial-'+s.revision+'.csv';tag.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function Metric({title,value,unit,light}){return <div className={'metric '+(light||'')}><span>{title}</span><strong>{value}<small> {unit}</small></strong></div>}
export function Desk({s,base,backToDesk,edit,set,tr,start,go,apply,restore,choose,trace,inspectPart,prepare}){
  const {p,sim,selected,tab}=s,plan=sim.plan,design=s.page===1
  const ctx={p,edit,tr},actual=sim.at(s.hours*3600),old=base.at(s.hours*3600)
  const changed=s.changed,ref=base.plan
  const focus=s.shiftFocus?s.week.days[s.day-1]:null
  const plateId=plan.parts[p.slot].id
  return <aside className="desk" hidden={!!s.fold}>
    <HudTitle s={s} set={set} tr={tr} title={design?tr('产品与工艺设计|Product design'):tr('计划与仿真|Simulation')}/>
    <div className="scroll" key={design?'d':tab}>
      {design&&<>
        <div className="sub">{tr(selected===WHOLE?'整机组成|Rig assemblies':parts[selected])}
          {selected===WHOLE?<code>{parts.length} {tr('类部件|types')}</code>:<button className="backRig" onClick={()=>choose(WHOLE)}><IconChevronLeft/>{tr('返回整机|Whole rig')}</button>}
        </div>
        {selected===WHOLE?<div className="bomIntro">{tr('选择总成，查看分组、零件和下料图。|Select an assembly for its parts and drawings.')}</div>:
          <button className="wide detailLaunch" onClick={()=>inspectPart(selected)}>{tr('逐件拆解与下料图|Explore parts & drawings')}<IconArrowRight/></button>}
        {(s.inspect>0||selected===WHOLE)&&<AssemblyGroups s={s} tr={tr} choose={inspectPart||choose}/>}
        {selected===4?<><div className="sub">{tr('侧板下料图|Side plate blank')} <code>{plateId} · {s.revision}</code></div>
          <Drawing p={p} tr={tr}/>
          <Field {...ctx} field="length" caption={tr('侧板长度|Plate length')} min={4400} max={5500} step={10} unit="mm"/>
          <Field {...ctx} field="hole" caption={tr('近端孔心距左端|Near hole offset')} min={80} max={380} step={5} unit="mm"/>
          <div className="choices"><button onClick={()=>edit({length:5000,hole:120})}>{tr('试用 5000 mm|Try 5000 mm')}</button><button onClick={()=>edit({hole:170})}>{tr('孔心距改为 170 mm|Offset 170 mm')}</button></div>
          <div className="metrics"><Metric title={tr('含孔切割长度|Contour')} value={plan.cuts[0].toFixed(3)} unit="m"/>
            <Metric title={tr('单件模拟工时|Piece cycle')} value={plan.single.toFixed(1)} unit="s"/></div>
          <div className="footnote">{tr('示例尺寸，单位 mm。设计变更仅用于几何与节拍比较，未校核结构强度及装配公差。|Illustrative dimensions, mm. Geometry and timing study only. Strength and fit are unverified.')}</div>
        </>:selected===WHOLE?
          <button className="wide" onClick={()=>start(5)}>{tr('演示主机装调|Play rig assembly')}<IconArrowRight/></button>
          :<>
            <div className="sub">{tr(paths[selected].includes('supply')?'配套供应路线|Supply route':'厂内制造路线|Shop route')}</div>
            <p className="context">{paths[selected].slice(2,-2).map(step=>tr(ops[step]||stages[step])).join(' → ')}</p>
            {partStation[selected]!==5&&<button className="wide" onClick={()=>start(partStation[selected],0,true,selected)}>{tr(stages[partStation[selected]])}<IconArrowRight/></button>}
            <button className="wide" onClick={()=>start(5,assemblyStep[selected],true,selected)}>{tr(stages[5])} · {tr(steps[5][assemblyStep[selected]])}<IconArrowRight/></button>
          </>}
      </>}
      {(!design&&!tab)&&<>
        <div className="sub">{tr('中桅杆 · 下料批次|Middle mast · sheet')}<code>{plateId} · {s.revision}</code></div>
        <Sheet s={s} edit={edit} tr={tr}/>
        <div className="legend"><i/>{tr('所选侧板|Selected plate')}<i/>{tr('同批板件|Other blanks')}<i/>{tr('整幅余料|Remnant')}</div>
        <div className="choices">{[0,3].map(slot=><button className={p.slot===slot?'on':''} key={slot} onClick={()=>edit({slot})}>{plan.parts[slot].id}</button>)}</div>
        <div className="choices">{[false,true].map((compact,i)=><button className={p.compact===compact?'on':''} key={i} onClick={()=>edit({compact})}>{tr(i?'轮廓套排|Interlock':'同向顺排|Straight')} · {layout({...p,compact}).strip}</button>)}</div>
        <Field {...ctx} field="gap" caption={tr('轮廓间距|Clearance')} min={10} max={80} step={5} unit="mm"/>
        <Field {...ctx} field="edge" caption={tr('板边余量|Edge margin')} min={20} max={120} step={5} unit="mm"/>
        <Field {...ctx} field="need" caption={tr('下一单所需整幅宽度|Next blank width')} min={800} max={1700} step={10} unit="mm"/>
        <Knob i={0} {...ctx}/>
      </>}
      {(design&&selected===4||!design&&!tab)&&<>
        <div className="metrics"><Metric title={tr('右侧整幅余料|Remnant width')} value={plan.strip} unit="mm" light="accent"/>
          <Metric title={tr('整板净利用率|Net yield')} value={plan.yield.toFixed(2)} unit="%"/></div>
        <div className={'notice '+(plan.balance<0?'warn':'')}>{plan.balance<0?<IconAlertTriangle/>:<IconCheck/>}{tr(plan.balance<0?'下一单宽度不足|Shortfall':'下一单宽度满足，富余|Extra width')} {Math.abs(plan.balance)} mm</div>
        <p className="footnote">{tr('相对已应用方案|vs. applied')}　{tr('余料|Offcut')} {plan.strip-ref.strip} mm　{tr('单件|Cycle')} {(plan.single-ref.single).toFixed(2)} s</p>
      </>}
      {(!design&&tab===1)&&<>
        {focus&&<>
          <button className="coordLink" onClick={()=>backToDesk()}><IconChevronLeft/>{tr('返回现场调度|Back to dispatch')}<code>{codeOf(s.unit)}</code></button>
          <div className="sub">{dateOf(s.day)} · {tr(stages[s.study])}<code>{tr(s.changed?'模拟|Trial':'正式排产|Active')}</code></div>
          <div className="metrics"><Metric title={tr('当日工序负荷|Daily load')} value={focus.loadPct[s.study]} unit="%"/>
            <Metric title={tr('当日预计完工|Forecast output')} value={focus.done} unit={tr('台|units')} light="accent"/></div>
          <div className="lineText">{tr('当日切割 / 焊接 / 累计完工|Cut / welded / built to date')}<code>{focus.cutNow} / {focus.weldNow} / {focus.assembled}</code></div>
          <p className="footnote">{tr('上方按选定日期核算。下方为标准班次产能模拟，调整资源将重算七日计划。|The date above uses the weekly plan. The reference shift below tests capacity and updates the forecast.')}</p>
        </>}
        <div className="sub">{tr(focus?'标准班次产能|Reference capacity':'日计划|Day plan')} <code>{tr('单班 8 小时|8 h shift')}</code></div>
        <Field {...ctx} field="target" caption={tr('当日目标|Daily target')} min={6} max={24} unit={tr('台|rigs')}/>
        <div className="pair"><Field {...ctx} field="fleet" caption="AGV" min={1} max={4} unit={tr('辆|units')}/><Field {...ctx} field="teams" caption={tr('焊接班组|Weld teams')} min={1} max={4}/></div>
        <div className="metrics"><Metric title={tr('已应用方案|Applied output')} value={base.output} unit={tr('台|rigs')}/><Metric title={tr(focus?'单班模拟产出|Shift capacity':'当班预计完成|Trial output')} value={sim.output} unit={'/ '+p.target} light="accent"/></div>
        <div className="notice">{tr('理论瓶颈|Capacity limit')} · {tr(stages[sim.limit]||'物料转运|Delivery')}</div>
        <ResourceControls ctx={{s,tr,edit}}/>
        <LoadPanel ctx={{s,tr,edit,go,prepare}}/>
        <div className="sub">{tr('工序参数|Operation settings')}</div>
        <select value={s.study} onChange={e=>set({study:+e.target.value})} aria-label={tr('模拟工序|Study stage')}>{stages.map((name,i)=><option key={i} value={i}>{tr(name)}</option>)}</select>
        <Knob i={s.study} {...ctx}/>
        <div className="lineText">{tr('工序模拟工时|Modelled cycle')} <b>{clock(base.seconds[s.study])} → {clock(sim.seconds[s.study])}</b></div>
        <div className="sub">{tr('开工后|Elapsed')} <code>{clock(s.hours*3600)}</code></div>
        <input aria-label={tr('班次时间|Shift time')} type="range" min={0} max={8} step={.01} value={s.hours} style={{'--value':s.hours*12.5+'%'}} onChange={e=>set({hours:+e.target.value,linePlay:false})}/>
        <table><thead><tr>{['工序|Stage','作业|Busy','排队|Queue','变化|Δ','完成|Done'].map(a=><th key={a}>{tr(a)}</th>)}</tr></thead><tbody>
          {actual.map((a,i)=><tr key={i} className={s.study===i?'accent':''}><td>{tr(stages[i]||'物料转运|AGV')}</td><td>{a.busy}/{sim.counts[i]}</td><td>{a.waiting}</td><td>{a.waiting-old[i].waiting}</td><td>{a.done}</td></tr>)}
        </tbody></table>
        <p className="footnote">{tr('焊接等料|Weld idle')} {clock(sim.summary[2].starved)}　{tr('待运峰值|Peak AGV queue')} {sim.summary[6].peak}</p>
        <p className="footnote">{tr('转运作业含空返，完成数按送达趟次统计。|AGV busy includes returns. Done counts deliveries.')}</p>
        <details><summary>{tr('逐台完工时间|Per-rig finish times')}</summary>
          {sim.jobs.map((j,i)=><div key={i} className="lineText"><code>RG-{String(i+1).padStart(2,'0')}</code><span>{clock(base.jobs[i]?.end)} → {clock(j.end)}</span></div>)}</details>
      </>}
      {!design&&<button className="wide" onClick={()=>saveCSV(s,base,tr)}><IconDownload/>{tr('导出模拟清单|Export trial CSV')}</button>}
    </div>
    <div className="deskFoot">
      <div className="choices"><button disabled={!changed} onClick={restore}><IconRotateClockwise/>{tr('撤销试改|Revert')}</button>
      <button disabled={!changed||!(sim.work?.valid??plan.valid)} onClick={apply}>{changed?tr('应用到本次模拟|Apply locally'):tr('方案已应用|Applied')}<IconCheck/></button></div>
      <button className="cta" onClick={()=>design?selected===4?go(2,0):trace(selected):tab?start(s.study):start(0,0,true,4)}>{design?tr(selected===4?'进入套料编程|Open nesting':selected===WHOLE?'查看零件备齐|Check parts ready':'查看部件全流程|Trace component'):tab?tr('演示所选工序|Preview operation'):tr('模拟下发切割|Simulate cut')}<IconArrowRight/></button>
    </div>
  </aside>
}
