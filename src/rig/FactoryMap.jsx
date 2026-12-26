import React from 'react'
import {IconMap2,IconX,IconChevronRight,IconArrowUpRight,IconArrowBackUp,IconBuildingFactory2,IconPencilRuler,IconTruckDelivery,IconTools,IconAssembly,IconChartLine} from '@tabler/icons-react'
import {WHOLE,parts,stages,stationPart} from './simulation'
import {lineOf,routesByLine} from './productionRoutes'
import {codeOf,paths,lotInfo,dateOf} from './horizon'
import {Locator} from './Locator'
import {decisionStudy} from './decisions'
import './factoryMap.css'

const chain=[
 ['制造准备|Engineering',IconPencilRuler],
 ['备料配送|Materials',IconTruckDelivery],
 ['生产执行|Production',IconTools],
 ['整机装调|Assembly',IconAssembly],
 ['交付验证|Verification',IconChartLine]
]
function position(s){
  if(s.chapter!=null)return [4,'交付分析|Risk review','review']
  if(s.page===0)return s.top||s.flow?[-1,s.top?'总平面|Site plan':'车间剖视|Cutaway flow','home']:s.layer===2?[1,'物料流向|Flow','flow']:s.layer===1?[2,'工序负荷|Load','load']:[-1,'厂区总览|Overview','home']
  if(s.page===1)return [0,s.drill?'零件拆解|Parts':'产品设计|Design','design']
  if(s.page===3)return s.stage<0?[2,'生产车间|Shop floor','shop']:[s.stage===5?3:2,stages[s.stage],'step'+s.stage]
  if(s.routing)return [2,routesByLine[s.routing].name,'lines']
  if(s.passport)return [1,'物料追溯|Trace','trace']
  if(s.consignment)return [4,s.dispatchView?'主机出厂|Dispatch':'客户签收核验|Customer receipts','consignment']
  if(s.audit)return [4,'方案核验|Compare','audit']
  return [[0,'套料编程|Nesting','nest'],[0,'单日排产|Schedule','plan'],[0,'制造办公室|Office','office'],[4,'七日预测|Forecast','forecast'],[3,'工单追踪|Orders','kits']][s.tab]
}
// Preserve only location and selection on a return. Do not rewind the
// production journal, applied configuration, language or order quantity.
const locationKeys='page designModel productDesk unitFocus tab previewFloor openBudget offer stage selected layer consignment dispatchView parallel traveler partMode ticketId over unit day node study routing branch operationNo routeU material drawing occurrence drill scope inspect explode spread query top flow shot fold rail compactHud linked u reference cutJob scrub boardZoom hours'.split(' ')
export function locationOf(s){
  return Object.fromEntries(locationKeys.map(k=>[k,s[k]]))
}
export function MapControl({ctx}){
  const {tr,s,set}=ctx,[current,name]=position(s)
  const object=s.traveler?.cutJob?.id||s.passport?.id||(s.drill?s.piece?.id:s.studio?s.blank?.id:null)
  const place=[current>=0&&name!==chain[current][0]?tr(chain[current][0]):null,tr(name),object].filter(Boolean).join(' / ')
  return <div className="wayfinder">
    {s.origin&&s.chapter==null&&<button className="returnVisit" title={tr('返回导航前的位置|Return to previous view')} onClick={()=>{
      set({...s.origin,origin:null,unit:Math.min(s.origin.unit,s.week.total),audit:null,running:false,linePlay:false,routePlay:false,nestPlay:false,engineer:false,journey:false,walk:-1,menu:false,pop:false,chain:0})
    }}><IconArrowBackUp/></button>}
    <button className="mapOpen" aria-haspopup="dialog" aria-expanded={!!s.atlas} aria-label={tr('全厂导航|Factory map')} onClick={()=>set({atlas:true,engineer:false,pop:false,sceneMenu:false,menu:false})}>
      <IconMap2/><strong>{tr('全厂导航|Factory map')}</strong>
      <span className="mapMeter" aria-hidden="true">{chain.map(([label],i)=><i key={label} className={i===current?'here':''}/>)}</span>
      <span className="whereNow" title={place}>{place}</span>
      {current!==-1&&<code>{s.excavator?.code||codeOf(s.unit)}</code>}
      <IconChevronRight/>
    </button>
  </div>
}
export function FactoryMap({ctx,closeReview}){
  const {tr,s,set,go,choose,trace,start,openLine,material,inspectPart}=ctx
  const [here,place,key]=position(s)
  const w=s.sceneWeek||s.week,unit=s.unit,last=w.days.at(-1),code=codeOf(unit)
  const piece=s.passport
  const j=s.excavator||s.selected===WHOLE?(w.issue>=0?w.issue:0):s.selected
  const kits=parts.filter((_,k)=>lotInfo(w,unit,k,7).ready<=7).length
  const tickets=s.stock.pending
  const close=()=>set({atlas:false})
  function jump(action){
    if(s.chapter!=null){closeReview();set({unit,selected:s.selected})}
    set({atlas:false,origin:s.chapter==null?locationOf(s):null,menu:false,pop:false,engineer:false,rail:false,walk:-1,journey:false})
    action()
  }
  const pending=tickets.find(t=>t.unit===unit)||tickets[0]
  const tracePiece=()=>material(j,s.drawing,s.traveler?.i??s.occurrence,s.traveler?.first??piece?.first??s.unit,null,s.traveler||piece)
  const audit=()=>{
    const study=decisionStudy(s.p,s.option,s.week)
    go(2,3)
    set({audit:study,unit:study.unit,day:7,trialId:study.best?.key||study.cases[0]?.key})
  }
  const risk=()=>{go(2,4);set({unit:w.firstRisk,selected:w.issue,day:7})}
  const openStage=n=>s.traveler&&paths[j].includes(n)?ctx.playPiece(s.traveler,n):start(n,0,true,n===5?WHOLE:paths[j].includes(n)&&!s.excavator&&s.selected!==WHOLE?j:stationPart[n])
  const nest=()=>{go(2,0);if(piece?.row.outline)set({unit:piece.first});if(s.traveler)set({unit:s.traveler.first,occurrence:s.traveler.i})}
  const design=()=>s.selected===WHOLE?choose(WHOLE):inspectPart(s.selected,s.traveler?.row||piece?.row||s.rows?.find(r=>r.id===s.drawing)||(s.blank?.index===s.selected?s.blank:undefined),s.occurrence)
  const route=()=>openLine(s.routing||lineOf(s.excavator?WHOLE:s.selected))
  const areas=[
    [
      ['office','制造办公室|Office',()=>go(2,2)],['design','研发 · 产品与拆解|R&D · Design & parts',design],
      ['nest','研发 · 套料编程|R&D · Nesting',s.traveler||piece?.row.outline||!ctx.visitCut?nest:()=>ctx.visitCut(true)],['plan','单日排产|Shift plan',()=>go(2,1)]
    ],[
      ['trace','追溯与报工|Trace & report',tracePiece],
      ['flow','AGV 配送|AGV trips',()=>{if(pending&&!pending.queued)ctx.showTrip(pending);else{go(0);set({layer:2})}}],
      ...(pending?[['receive','定位待签收件|Awaiting receipt',()=>material(pending.index,pending.drawing,pending.i,pending.first,null,pending)]]:[])
    ],[
      ['lines','并行产线|Parallel lines',route],...stages.slice(0,5).map((label,n)=>['step'+n,label,()=>openStage(n)])
    ],[
      ['kits','工单与齐套|Order & kits',()=>{trace(WHOLE);set({day:7})}],
      ['step5','主机装调|Fit rig',()=>openStage(5)],['test','整机检查|Final check',()=>start(5,4,true,WHOLE)]
    ],[
      ['forecast','七日预测|Forecast',()=>go(2,3)],
      ...(w.gap?[['risk','首台未完工|First unfinished',risk]]:[]),
      ['consignment','客户签收核验|Customer receipts',()=>ctx.receipts(unit)],['audit','措施对比与核验|Compare & verify',audit]
    ]
  ]
  const programs=Object.keys(s.p.programs||{}).length
  const detail=[
    programs?tr(`已关联 ${programs} 组套料任务|${programs} nesting jobs linked`):tr('图纸与排版决定切割工时|Layouts set cutting time'),
    tickets.length?tr(`${tickets.length} 件待签收，影响齐套|${tickets.length} pending receipts`):tr('领料、分拣、配送至线边|Stock to line buffer'),
    tr(`七日末待焊 ${last.waiting} 套|${last.waiting} kits waiting for weld`),
    tr(`${code} 预计齐套 ${kits} / 10|${code} · ${kits} / 10 ready`),
    w.promise.gap?tr(`签收缺 ${w.promise.gap} 台 · ${codeOf(w.promise.first)}|Receipt gap ${w.promise.gap} · ${codeOf(w.promise.first)}`):tr('预计全批按期签收|Batch on time')
  ]
  const focus=key==='trace'&&pending?areas[1].at(-1):key==='office'?areas[0][1]:key==='design'?areas[0][2]:
    key==='nest'?areas[0][3]:key==='plan'?areas[1][0]:key==='lines'||here===2?areas[3][0]:
    here===1?areas[2][0]:here===3?areas[4][0]:key==='forecast'||key==='review'?areas[4].at(-2):
    key==='audit'?areas[4].at(-2):key==='consignment'?areas[3][0]:areas[0][0]
  return <dialog ref={el=>{if(el&&!el.open)el.showModal()}} className="factoryAtlas" aria-label={tr('全厂导航|Factory map')}
    onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <section>
      <div className="atlasHeader">
        <div><small>{tr('当前位置|Current view')}　/　{tr(place)}</small>
          <h2>{tr('从制造准备到客户签收|From design to receipt')}</h2>
        </div>
        <button className="mapHome" onClick={()=>jump(()=>go(0))}><IconBuildingFactory2/>{tr('回到厂区|Overview')}</button>
        <button aria-label={tr('收起全厂导航|Close factory map')} onClick={close}><IconX/></button>
      </div>
      <div className="batchBand">
        <b>{code}</b><span>{tr(s.excavator?'旋挖钻机工单|Rig order':parts[s.selected]||'整机工单|Rig order')}{piece?' · '+piece.id:s.traveler?' · '+s.traveler.cutJob.id:''}</span>
        <div className="goalBar"><i style={{width:100*w.output/w.total+'%'}}/><i style={{width:100*w.promise.shipped/w.total+'%'}}/><i style={{width:100*w.promise.received/w.total+'%'}}/></div>
        <span>{dateOf(7)} {tr('完工 / 发运 / 签收|Built / Sent / Received')}</span><strong>{w.output} / {w.promise.shipped} / {w.promise.received}</strong>
      </div>
      <div className="atlasLayout">
      <Locator ctx={ctx} jump={jump} openStage={openStage} here={here} place={place} loc={key}/>
      <div className="atlasFlow">
        {chain.map(([label,Icon],i)=><div key={label} className={'phaseRow'+(here===i?' isHere':'')}>
          <div className="phaseSymbol"><Icon/></div>
          <div className="phaseIntro">
            <h3>{tr(label)}{i===here&&<em>{tr('当前|Here')}</em>}</h3>
            <small className={i===4&&w.promise.gap||i===1&&pending?'attention':''}>{detail[i]}</small>
          </div>
          <div className="phaseLinks">
            {areas[i].map(([id,label,fn])=><button key={id} aria-current={id===key?'location':undefined}
              onClick={id===key&&id!=='kits'?close:()=>jump(fn)}>{tr(label)}<IconArrowUpRight/></button>)}
          </div>
        </div>)}
      </div>
      </div>
      <div className="atlasFoot">
        <span>{tr(s.compare?s.previewFloor?'当前显示试算结果|Showing trial':'当前显示原方案|Showing baseline':'模拟工单 · 可自由跳转|Simulation · Explore in any order')}</span>
        <button onClick={()=>jump(focus[2])}>{tr('接着看|Explore next')}　{tr(focus[1])}<IconChevronRight/></button>
      </div>
    </section>
  </dialog>
}
