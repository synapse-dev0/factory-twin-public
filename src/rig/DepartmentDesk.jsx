import React from 'react'
import {IconArrowRight,IconBox,IconCheck,IconChevronRight,IconCut} from '@tabler/icons-react'
import {WorkbenchLink} from './DepartmentControls'
import {partCount,supplements} from './plateNesting'
import {batchId,orders,orderNames,frameId,complete,locked,sheetId} from './batchOrders'
import {codes,models,boardNo,trial,stamp,slots} from './engineeringBatch'
import {signed,waitingFor,isSent,departments,documents,layoutOf} from './engineeringFlow'

const jobs=['核对履带梁设计清单|Frame BOM review','编制组焊工艺卡|Frame process plan','履带梁混合套料|Mixed frame orders','验证双侧焊接动作|Double-sided weld study','评审试制到料风险|Pilot readiness review']
const verbs=['签发试制 BOM|Release pilot BOM','发布工艺卡|Release routing','','提交焊接仿真记录|Submit weld study','发送至制造办公室|Send to plant office']
const sources=[
  '项目管理部提出三款机型的履带梁试制需求。核对左右件、数量和材料后，向工艺工装部提供设计依据。|Project request for three machines. Check handedness, quantities and material for Process & Tooling.',
  '按产品研发部的板件清单，确定组对基准、成形顺序和首件检验要求。|Use the design BOM to define locating, forming sequence and first-piece inspection.',
  '制造办公室提供试制工单，工艺工装部提供板件轮廓和成形要求。|Pilot orders from the plant, blanks and forming requirements from Process & Tooling.',
  '按组焊工艺卡复核装夹、焊枪转移和退枪动作。现场试焊由工厂组织。|Check fixture loading, torch transfers and retraction against the routing. The plant owns weld trials.',
  '核对工程准备状态，比较焊接工位的需料时间与预计到料时间。制造办公室决定派工顺序。|Check engineering readiness and arrivals against weld slots. Plant dispatch remains with the office.'
]
function status(e,k){
  if(complete(e)&&isSent(e))return '已完工|Completed'
  if(signed(e,k))return ['已签发|Released','已发布|Issued','已提交|Submitted','已提交|Submitted','已发送|Sent'][k]
  if(e.feedback===k||k===2&&e.feedback==='stock')return '待修订|Revise'
  return waitingFor(e,k).length?'待输入|Waiting':'待处理|Ready'
}
export function OrderTask({ctx,k}){
  const {tr,engineering:e}=ctx
  return <section className="rdTaskList kitInbox">
    <div className="rdTasks"><div className="rdTaskRow">
      <button className="rdTaskButton mxTask" onClick={()=>ctx.openOrders(k)}>
        <span><strong>{tr(jobs[k])}</strong><small>{batchId}　·　{tr('三机型联合试制|Three-model pilot')}</small></span>
        <b className={signed(e,k)?'released':''}>{tr(status(e,k))}</b><IconChevronRight/>
      </button>
    </div></div>
  </section>
}
export function FrameBill({i,tr,reveal,focus,active,selected}){
  const o=orders[i]
  return <div className="kitBill">
    {focus&&<div className="kitTitle">{o.id} · {tr('试制梁段|Pilot section')}</div>}
    {reveal&&o.kits.map((parts,j)=><div key={frameId(i,j)}>
      <button className="prJump" aria-pressed={focus?j===active:undefined} onClick={()=>focus?.(j)} disabled={!focus}>
        <span>{tr(j?'右履带梁|Right frame':'左履带梁|Left frame')}　<code>{frameId(i,j)}</code></span>{focus?<IconChevronRight/>:'× 1'}
      </button>
      <div className="kitPieces">{parts.map(p=>focus?
        <button key={p.key} aria-pressed={j===active&&p.k===selected} onClick={()=>focus(j,p.k)}><code>{p.key}</code>{tr(orderNames[p.k])}</button>:
        <span key={p.key}><code>{p.key}</code>{tr(orderNames[p.k])}</span>)}</div>
    </div>)}
  </div>
}
export function DelayNote({tr,result}){
  const risks=result.delay.flatMap((v,i)=>v?[codes[i]+tr(' 将晚到 '+v+' 分钟| arrives '+v+' min late')]:[])
  return <p className={risks.length?'warn':'ok'}>{risks.length?risks.join(' · '):tr('三单均能按时到料。|All orders arrive on time.')}</p>
}
function Machine({tr,model,selectModel,section,weldSide,setSide}){
  return <>
    <h3>{tr('试制订单|Pilot order')}</h3>
    <div className="prChoices">{orders.map(o=><button key={o.id} aria-pressed={model===o.model} onClick={()=>selectModel(o.model)}>{o.code} · {tr(o.name)}</button>)}</div>
    {section!==0&&<div className="prChoices">{[0,1].map(j=><button key={j} aria-pressed={weldSide===j} onClick={()=>setSide(j)}>{tr(j?'右梁|Right':'左梁|Left')} · {frameId(model,j)}</button>)}</div>}
  </>
}
function Design({ctx,tr,model,orderPick,split}){
  return <>
    <div className="prTools"><WorkbenchLink icon={IconBox} name={tr('产品设计工作台|Product design workbench')} description={tr(models[model])+' · '+tr('整机拆解与履带梁定位|Explode and locate frame')} onClick={()=>ctx.openProduct(model,true)}/></div>
    <button className="prJump" aria-expanded={split} onClick={()=>orderPick(0)}>{tr(split?'收起试制清单|Collapse pilot BOM':'整机拆解 · 展开 BOM|Explode and expand BOM')}<IconChevronRight/></button>
    <FrameBill {...{tr,reveal:split,i:model}}/>
    <h3>{tr('签发范围|Release scope')}</h3>
    <div className="prRow">{tr('三机型各 1 台|One per model')}<b>{tr('6 根梁 · 24 块板件|6 frames · 24 plates')}</b></div>
    <div className="prRow">{tr('试制板材|Pilot stock')}<b>Q355B · 16 mm</b></div>
    <p>{tr('试制范围为标准外购履带梁中的箱形梁段，每侧 4 块主体板件。试制图单独管理。|Four plate types per frame. Pilot contours are simplified and leave the production drawings unchanged.')}</p>
  </>
}
function Process({tr,open,orderPick,e,change}){
  return <>
    <h3>{tr('组焊工艺卡|Process plan')}</h3>
    {['下料后去毛刺，核对左右件标识|Deburr blanks and verify side IDs','下盖板折弯成形，复核轮廓|Form lower cover and check profile','以下盖板定位，侧板夹紧后点固|Locate on lower cover, clamp and tack walls','装上盖板，分两侧施焊|Fit upper cover and weld both sides','复核对角线、孔距与焊缝外观|Check diagonals, hole pitch and weld appearance'].map((v,n)=><div key={n} className="prRow"><code>OP {(n+1)*10}</code><b>{tr(v)}</b></div>)}
    <button className="prJump" onClick={()=>orderPick(0)}>{tr(open?'恢复定位夹紧|Restore clamping':'分离板件，检查定位基准|Separate plates to inspect datum')}<IconChevronRight/></button>
    <h3>{tr('首件检验安排|First-piece inspection')}</h3>
    <div className="prChoices">{['常规检验|Standard','首板暂停待检|Hold first sheet'].map((a,i)=><button key={i} disabled={locked(e)} aria-pressed={!!e.firstCheck===!!i} onClick={()=>change({firstCheck:!!i})}>{tr(a)}</button>)}</div>
    <p>{tr(e.firstCheck?'首板增加 4 分钟待检，计入到料预测。|Adds a 4-minute hold to the forecast.':'按常规流程检验，套料编程部和自动化工程部共用这张工艺卡。|Standard inspection. Routing feeds both nesting and automation.')}</p>
  </>
}
function Welding({tr,u,playing,seek,orderPick,model,weldSide}){
  const phases=[0,.32,.59,.65,.92,1]
  return <>
    <h3>{tr('OP 40 · 焊接动作复核|OP 40 · Weld motion check')}</h3>
    <div className="kitTimeline">{['夹紧|Clamp','一侧焊接|Seam 1','转枪|Transfer','另一侧焊接|Seam 2','退枪|Retract'].map((a,i)=><button key={i} onClick={()=>seek((phases[i]+phases[i+1])/2)} aria-pressed={u>=phases[i]&&(u<phases[i+1]||i===4)}>{tr(a)}</button>)}</div>
    <div className="kitPlay"><button onClick={()=>orderPick(0)}>{tr(playing?'暂停|Pause':'播放|Play')}</button><input aria-label={tr('焊接进度|Weld progress')} type="range" min="0" max="1" step=".001" value={u} onChange={ev=>seek(+ev.target.value)}/><code>{Math.round(u*100)}%</code></div>
    <div className="prRow">{tr('工件|Frame')}<b>{frameId(model,weldSide)} · {tr('上盖板与两侧板|Upper cover to side walls')}</b></div>
    <div className="prRow">{tr('转枪要求|Transfer')}<b>{tr('熄弧 → 抬枪 → 换侧|Arc off → Lift → Cross')}</b></div>
    <p>{tr('此处只预演装夹和两条代表焊缝。碰撞、可达性及焊接质量需另行验证。|Preview of loading and two seams. Clearance, reach and weld quality require separate verification.')}</p>
  </>
}
function Review({tr,e,rows,change,model,selectModel,jump,recall}){
  const sent=isSent(e),ready=!waitingFor(e,4).length
  const result=trial(rows,e.priority,e.firstCheck)
  const original=trial(rows,false,e.firstCheck)
  const affected=orders.filter(o=>result.delay[o.model]!==original.delay[o.model])
  const run=e.mxRun?.release.number===e.release?.number?e.mxRun:null
  return <>
    <h3>{tr('试制准备|Pilot readiness')}</h3>
    <div className="prSteps">{[0,1,2,3].map(i=><div key={i} className={signed(e,i)?'signed':''}>
      <button onClick={()=>jump(i)}><span>{tr(departments[i])} · {tr(documents[i])}</span><small>{tr(status(e,i))}</small><IconChevronRight/></button>
      {ready&&!sent&&<button className="prReturn" aria-label={tr('退回|Return to ')+tr(departments[i])} onClick={()=>recall(i)}>{tr('退回|Return')}</button>}
    </div>)}</div>
    {signed(e,2)&&<>
      {!!e.fill&&<p>{tr('混排补库件|Replenishment')}　{partCount(e.fill)-24} {tr('件 · 切割后送备件库，不占用试制焊接工位。|pcs to stores, separate from pilot welds.')}</p>}
      <h3>{tr('焊接工位到料预测|Weld bay forecast')} · {tr(layoutOf(e))}</h3>
      <div className="prChoices">{['按板号顺序|Sheet order','建议优先保障 C|Recommend C first'].map((v,n)=><button key={n} disabled={locked(e)} aria-pressed={!!e.priority===!!n} onClick={()=>change({priority:!!n})}>{tr(v)}</button>)}</div>
      <div className="kitEta"><span>{tr('订单|Order')}</span><span>{tr('需料|Due')}</span><span>{tr('到料|ETA')}</span><span>{tr('偏差|Delay')}</span></div>
      {orders.map(({model:i,id,name})=><button key={id} className="kitEta" aria-pressed={i===model} onClick={()=>selectModel(i)}>
        <span>{codes[i]} · {tr(name)}</span><code>{stamp(slots[i])}</code><code>{stamp(result.ready[i])}</code>
        <b className={result.delay[i]?'warn':'ok'}>{result.delay[i]?'+'+result.delay[i]+' min':tr('准时|On time')}</b>
      </button>)}
      {affected.length>0&&<p className={result.late?'prAlert':'ok'}>{tr('相对原顺序，预计晚到时间变化|Delay vs original order')}　{affected.map(({model:i,code})=>code+' '+original.delay[i]+' → '+result.delay[i]+' min').join('　')}</p>}
      <p>{result.queue.map(q=>sheetId(q.id)).join(' → ')}　·　{tr('按模拟耗时估算|Simulated cycle times')}</p>
    </>}
    {sent&&<p>{tr('已发送至制造办公室|Sent to plant office')}</p>}
    {e.applied&&<div className="prRow">R{boardNo(e.release.number-1)} · {tr('已应用排产|Plant schedule')}<b>{tr(e.applied.priority?'优先保障 C|C first':'原始顺序|Original')}</b></div>}
    {run&&<div className="prRow">{tr('现场进度登记|Plant reports')}<b>{tr('钢板|Sheets')} {run.cut.length}/{run.sheets.length} · {tr('组焊|Weld')} {run.frames.length}/6 · {tr('总装|Built')} {run.machines.length}/3</b></div>}
  </>
}
export function DepartmentDesk(props){
  const {tr,e,section:k,ctx,version,jump,advance,workbench}=props
  const done=signed(e,k),waiting=waitingFor(e,k),hold=locked(e)
  const targets=k===4?[]:k===0?[1]:k===1?[2,3]:[k===2?3:2,4].filter(i=>i===4||!signed(e,i))
  return <>
    <div className="prScroll rdOverviewBody kitDesk" id="department-controls">
      <div className="prTask">
        <div><b>{batchId} / R{boardNo(version-1)}</b><small>{tr(status(e,k))}</small></div>
        <strong>{tr(jobs[k])}</strong><p>{tr(sources[k])}</p>
      </div>
      {waiting.length>0&&<p className="prAlert">{tr('待接收|Awaiting')} · {waiting.map(i=>tr(documents[i])).join(' / ')}</p>}
      {[0,1,3].includes(k)&&<Machine {...props}/>}
      {k===0&&<Design {...props}/>}
      {k===1&&<Process {...props}/>}
      {k===2&&<>
        <h3>{tr('试制下料工单|Pilot cutting orders')}</h3>
        {orders.map(o=><div key={o.id} className="prRow"><span>{o.id}　{tr(o.name)}</span><b>{tr('左右梁各 4 件|4 per side')}</b></div>)}
        <p>Q355B · 16 mm　/　{tr('3 单 · 24 件|3 orders · 24 plates')}</p>
        <h3>{tr('同材补库 · 制造办公室|Stock replenishment · Plant')}</h3>
        <p>{tr('制造办公室有 4 笔同材补库单，含结构备件和工装圆坯。可在工作台按需勾选，切割后分单入库。|Four compatible replenishment jobs including tooling blanks. Select in the workbench and sort cut parts to stores.')}</p>
        {signed(e,2)&&<p>{tr('本批已并入|Included')}　{supplements(e.fill).length} {tr('单|orders')} · {partCount(e.fill)-24} {tr('件|pcs')}</p>}
        {e.feedback==='stock'&&<p className="prAlert">{tr('制造办公室反馈板幅变更，请重新套料。|Stock change from the plant. Re-nest this batch.')}</p>}
        <div className="prTools"><WorkbenchLink icon={IconCut} name={tr('套料编程工作台|Nesting & cutting workbench')} description={tr('组合寻优 · 方案对比 · 三维切割仿真|Search · Compare · 3D cutting simulation')} onClick={()=>workbench('nest')}/></div>
        {!!waiting.length&&<p>{tr('工艺发布前可模拟排样，暂不能提交生产程序。|Trial only until the routing is issued.')}</p>}
      </>}
      {k===3&&<Welding {...props}/>}
      {k===4&&<Review {...props}/>}
      {done&&targets.length>0&&<><h3>{tr(k===1?'并行准备|Parallel preparation':'相关任务|Related work')}</h3>
        {targets.map(i=><button key={i} className="prJump" onClick={()=>jump(i)}>{tr(departments[i])} · {tr(jobs[i])}<IconChevronRight/></button>)}</>}
    </div>
    {(!done&&k!==2||waiting.length>0||k===4&&done)&&<div className="prFooter">
      {waiting.length?waiting.map(i=><button key={i} className="prMain" onClick={()=>jump(i)}>{tr('查看|Open ')}{tr(departments[i])}<IconChevronRight/></button>):
        done?<button className="prMain" onClick={()=>ctx.openRegion(-1,true,true)}>{tr('前往制造办公室|Go to plant office')}<IconArrowRight/></button>:
        <button className="prMain" disabled={hold} onClick={advance}>{tr(hold?'上版生产中，暂缓签发|Previous revision in progress':verbs[k])}<IconCheck/></button>}
    </div>}
  </>
}
