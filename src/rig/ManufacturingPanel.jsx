import React,{useMemo} from 'react'
import {Choices} from './TeamStudies'
import {deviceNames,clipOrder,clampShift,clearance,coatNames,fitNames,prepNames,processKey} from './manufacturing'
import {inspectionSlots} from './processPlan'
import {createOrder} from './factoryOrders'
import {scheduleLoad,lanes} from './sharedLoad'
import {drawingSource} from './partParameters'
import {assemblies} from './partBook'
import {excavatorBook} from './excavatorBook'

export function SetupForm({r,review,patch,tr,edit,children,Adjustment}){
  const p=r.p,i=review.selectedJaw??0
  const move=v=>{
    const jaws=Array.from({length:4},(_,j)=>i===j?v:clampShift(p,j))
    patch({jaws})
  }
  return <>
    <h3>{tr('夹紧位置与通道|Clamps and access')}</h3>
    <div className="mpGates">{[0,1,2,3].map(j=><button key={j} aria-pressed={i===j} data-warn={clearance(p,j)<15} onClick={()=>edit({selectedJaw:j})}>
      {tr('压块|Pad')} {j+1}</button>)}</div>
    <p>{tr('也可点击模型上的压块。沿板边调整，虚线圈表示原位置。净距按示例规则估算。|Pick a clamp. Dashes mark the original position. Clearance is estimated.')}</p>
    <Adjustment name={tr('沿边偏移|Edge offset')} value={clampShift(p,i)} min={-30} max={30} step={5} update={move}/>
    <div className="pwResult" role="status">{tr('当前压块净距 · 示例下限 15 mm|Selected pad · demo min 15 mm')}
      <strong data-warn={clearance(p,i)<15}>{clearance(p,i)} mm</strong></div>
    <div className="mpGates">
      <button onClick={()=>move(-25)}>{tr('试验干涉位置|Test interference')}</button>
      <button onClick={()=>move(10)}>{tr('移至避让位置|Clear path')}</button>
    </div>
    <h4>{tr('支承布局|Support pattern')}</h4>
    <Choices tr={tr} label="支承布局|Supports" values={['三点支承|Three points','增加辅助支承|Auxiliary pad']} value={p.support} select={support=>patch({support})}/>
    <h4>{tr('压紧顺序|Clamping order')}</h4>
    <Choices tr={tr} label="压紧顺序|Sequence" values={['依次压紧|Sequential','对角压紧|Diagonal']} value={+p.diagonal} select={i=>patch({diagonal:!!i})}/>
    <div className="mpGates">{[0,1,2,3,4].map(n=><button key={n} aria-pressed={(review.lockStep??(p.clamped?4:0))===n}
      onClick={()=>edit({lockStep:n,selectedJaw:clipOrder(p)[Math.max(0,n-1)],draft:{...review.draft,clamped:n===4}})}>
      {n?clipOrder(p)[n-1]+1:''}{n?tr(' 号| +'):tr('松开|Open')}</button>)}</div>
    <p>{tr('夹紧预演|Clamp study')}　{(review.lockStep??(p.clamped?4:0))} / 4 · {tr('按顺序点选，全部锁紧方可签发。|Step through to lock all pads before approval.')}</p>
    {children}
  </>
}
export function QualityForm({r,tr,plan,patch,seek,children}){
  const p=r.p,slots=inspectionSlots(r)
  return <>
    <h3>{tr('检验控制点|Inspection points')}</h3>
    <Choices tr={tr} label="首件控制|First article" values={['常规抽检|Routine','首件暂停送检|Hold first article']} value={+p.first} select={first=>patch({first:!!first})}/>
    <p>{tr(p.first?'首件检验需要 4 分钟。现场确认合格后才能继续加工。|Reserve 4 min for first article. Reporting stops for acceptance.':'按工艺卡规定的方法验收。|Inspect using the card method.')}</p>
    {slots.length>0&&<><h4>{tr('中间检验时点|Intermediate inspection')}</h4>
      <div className="mpGates">{['',...slots].map(id=><button key={id} aria-pressed={p.gateAfter===id}
        onClick={()=>patch({gateAfter:id})}>{id?tr(plan.steps.find(a=>a.id===id).name)+tr('后| · after'):tr('不设置|None')}</button>)}</div></>}
    <div className="mpGates">
      {p.gateAfter&&slots.length>0&&<button aria-pressed={plan.op.id==='gate'} onClick={()=>seek('gate','quality')}>{tr('中检测量|In-process')}</button>}
      <button aria-pressed={plan.op.id!=='gate'} onClick={()=>seek(r.source===1?'receive':'check','quality')}>{tr(r.source===1?'到货验收|Receipt':'终检测量|Final')}</button>
    </div>
    {children}
    <p>{tr('超差时暂停工单，复核原工序后回到现场复验。|On failure, hold the order for review and reinspection.')}</p>
    {!r.source&&<><h4>{tr('涂装要求|Paint controls')}</h4>
      <Choices tr={tr} label="涂装要求|Coating" values={coatNames} value={p.coating} select={coating=>patch({coating})}/></>}
    <h4>{tr('装调要求|Assembly controls')}</h4>
    <Choices tr={tr} label="装调要求|Fit" values={fitNames} value={p.fitCheck} select={fitCheck=>patch({fitCheck})}/>
  </>
}
export function RouteOptions({p,r,tr,changeRoute}){
  if(r.source===1)return null
  return <>
    {!r.source&&<>
      <h4>{tr('组焊与精加工|Weld sequence')}</h4>
      <Choices tr={tr} label="组焊与精加工|Weld sequence" values={['先加工后组焊|Finish first','先组焊后加工|Weld first']}
        value={+p.afterWeld} select={v=>changeRoute({afterWeld:!!v},'fixture')}/>
      {p.afterWeld&&<p>{tr('焊前保留预孔，定位请使用板边基准。|Pilot bores remain at welding. Use edge datums.')}</p>}
      <h4>{tr('下料件加工|Blank preparation')}</h4>
      <Choices tr={tr} label="下料件加工|Preparation" values={prepNames} value={p.prepOp} select={prepOp=>changeRoute({prepOp},'profile')}/>
    </>}
    <h4>{tr('精加工资源|Finishing resource')}</h4>
    <div className="mpGates">{deviceNames.map((d,i)=><button key={i} aria-pressed={i===p.device} onClick={()=>changeRoute({device:i},r.source?'size':'finish')}>{tr(d)}</button>)}</div>
    {p.device===2&&<p>{tr('仅精加工外协 · 计入示例周转 45 分钟。|Finish off-site only · includes 45 min handling.')}</p>}
  </>
}
export function ProductionComparison({r,base,ctx}){
  const {engineering:e,tr,s}=ctx
  const calc=target=>{
    const factory=e.factory||{}
    const order=createOrder(target.p,s.p,{id:'estimate'})
    if(!order.card||order.layout&&!order.layout.valid)return null
    const orders=Object.fromEntries(Object.entries(factory.orders||{}).filter(([,a])=>a.dispatched||a.doc!==order.doc||a.i!==r.model))
    const run=scheduleLoad({...factory,orders:{...orders,estimate:order}}).results.estimate
    return {order,run}
  }
  const [before,after]=useMemo(()=>r.block[1]?[null,null]:[calc(base),calc(r)],[base,r,e.factory,s.p])
  if(!after||!before)return <p>{tr('请先处理工艺或排样冲突，再预估排产。|Resolve process or layout issues first.')}</p>
  const {order,run}=after
  const line=(label,a,b)=><div><span>{tr(label)}</span><span>{a}</span><b data-changed={a!==b}>{b}</b></div>
  return <div className="diContext">
    <small>{tr('制造办公室 · 模拟排产|Plant · Schedule preview')}　× {order.qty}　{tr('未派工|Not dispatched')}</small>
    <div className="pwCompare">
      <div><span>{tr('工单评估|Order')}</span><span>{tr('原方案|Original')}</span><span>{tr('当前方案|Current')}</span></div>
      {line('工单累计 / 分|Order min',before.order.card.minutes,order.card.minutes)}
      {line('排队 / 分|Queue min',before.run.wait,run.wait)}
      {line('预计完工|Finish','D'+before.run.finish,'D'+run.finish)}
      {!r.source&&!base.source&&line('最小净距|Min gap',Math.min(...[0,1,2,3].map(i=>clearance(base.p,i)))+' mm',Math.min(...[0,1,2,3].map(i=>clearance(r.p,i)))+' mm')}
      {order.layout&&line('单图利用率|Sheet yield',before.order.layout?before.order.layout.yield.toFixed(1)+'%':'—',order.layout.yield.toFixed(1)+'%')}
    </div>
    {order.route.filter(t=>{
      const a=before.order.route.find(v=>v.code===t.code)
      return !a||a.minutes!==t.minutes||a.resource!==t.resource||a.instruction!==t.instruction
    }).map(t=><small key={t.code}>{tr(t.label)}{t.code!=='FIRST'&&(t.resource||t.instruction)?' · '+tr(t.resource||t.instruction):''}　{t.minutes} min</small>)}
    <p>{tr('目标|Due')} D{order.due} · {run.late?tr('预计延期|Late')+' '+run.late+tr(' 天| days'):tr('计划内|On time')}
      {run.bottleneck!=null?' · '+tr(lanes[run.bottleneck]):''}</p>
    <small>{tr('含备料、转运及装调，各工位按批向上取整至分钟。|Includes staging, transport and fit. Minutes rounded up per batch step.')}</small>
    <details><summary>{tr('查看车间执行顺序|Shop sequence')}</summary>
      {order.route.map(t=><p key={t.code}>{tr(t.label)} · {t.minutes} min {t.control?' ◇':''}</p>)}
    </details>
  </div>
}
export function structureOf(r,params,catalog,design){
  const items=new Map(catalog.map(a=>[a.part.id,a]))
  const book=r.model?excavatorBook(r.model).groups:assemblies(params)
  const result=[]
  for(const index of new Set(catalog.map(a=>a.part.index))){
    const assembly=catalog.find(a=>a.part.index===index).assembly
    const rows=book[index].map(base=>{
      const item=items.get(base.id)||{model:r.model,part:base,assembly,bought:true}
      const source=item.bought?2:item.part.id===r.part.id?r.source:item.p?.source??drawingSource(base)
      const family=['下料与组焊|Plate & weld','外协验收|Subcontract','外购装配引用|Purchased · assembly','机械加工|Machining'][source]
      return {...item,groupName:design?base.section:family,source}
    })
    result.push(...(design?rows:rows.filter(a=>!a.bought).sort((a,b)=>a.source-b.source)))
  }
  return result
}
export function DraftLink({ctx,r,review,edit}){
  const {s,tr}=ctx
  const saved=s.processHolds?.[processKey(r)]
  if(!saved||review.draft)return null
  return <button className="mpResume" onClick={()=>edit({draft:saved.draft})}>{tr('继续工艺草稿|Resume saved plan')} · {r.part.id} ↗</button>
}
