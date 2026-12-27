import {DraftLink,structureOf} from './ManufacturingPanel'
import {TrialAction} from './TrialHandoff'
import {revisionTag,techText} from './designPolicy'
import React,{useMemo} from 'react'
import {IconFileDescription,IconPlus,IconMinus,IconChevronLeft,IconChevronRight,IconChevronDown,IconSearch,IconBox,IconFocus2,IconHierarchy2,IconRulerMeasure,IconArrowRight,IconLayersIntersect,IconCheck,IconListCheck,IconCurrentLocation} from '@tabler/icons-react'
import {models} from './engineeringBatch'
import {done,dependencies} from './engineeringProjects'
import {processBranches} from './processCatalog'
import {mm} from './processPlan'
import {inspectionSize,finishNames,measureName,processAudit} from './processReview'
import {Modes,ProcessInspector} from './ProcessInspector'
import {Choices} from './TeamStudies'
import {PlateAnnotations} from './PlateAnnotations'
import {HudOpen,HudTitle,WorkbenchBack} from './Hud'
import {PlateView} from './DesignCheck'
import {PartComparison} from './ProductWorkbench'
import './processWorkbench.css'

function Row({label,children}){
  return <div className="pwRow"><span>{label}</span><b>{children}</b></div>
}
export function Adjustment({name,value,min,max,step,update,prefix='',unit=' mm'}){
  const adjust=dir=>update(mm(Math.max(min,Math.min(max,value+dir*step))))
  return <div className="pwNumber">
    <span>{name}<output>{prefix}{value}{unit}</output></span>
    <div>
      <button aria-label={name+' −'+step} disabled={value<=min} onClick={()=>adjust(-1)}><IconMinus/></button>
      <input aria-label={name} type="range" min={min} max={max} step={step} value={value}
        style={{'--filled':(value-min)*100/(max-min)+'%'}} onChange={e=>update(+e.target.value)}/>
      <button aria-label={name+' +'+step} disabled={value>=max} onClick={()=>adjust(1)}><IconPlus/></button>
    </div>
  </div>
}

// Local cross section. The hatched face is the finished workpiece. Pilot
// deviation is diametral, so the uncertainty of one wall is half as large.
function StockSection({plan,tr}){
  const {roughTol}=plan.settings
  const split=plan.op.id==='semi'||plan.settings.semi&&['finish','size'].includes(plan.op.id)
  const allowance=split?plan.intermediate:plan.settings.allowance
  const bore=plan.pilot.length>0
  const error=split?0:roughTol/2
  const minimum=mm(allowance-error)
  const edge=212-allowance*51
  const danger=minimum<=0||!split&&plan.settings.semi&&minimum<=plan.intermediate
  return <div className={'pwSection'+(danger?' pwConflict':'')}>
    <div><span>{tr(bore?'孔壁剖面 · 局部放大|Bore wall detail':'外表面剖面 · 局部放大|Outer face detail')}</span>
      <b>{tr('单边余量|Stock')} {allowance} mm</b>
    </div>
    <svg viewBox="0 0 300 39" aria-hidden="true">
      <defs><pattern id="pwMetal" width="7" height="7" patternUnits="userSpaceOnUse">
        <path d="M0 7L7 0" stroke="#90bcce" strokeOpacity=".48"/>
      </pattern></defs>
      <g transform={bore?undefined:'translate(300 0) scale(-1 1)'}>
        <rect x="212" y="9" width="87" height="26" fill="#294252"/>
        <rect x="212" y="9" width="87" height="26" fill="url(#pwMetal)"/>
        <rect x={edge} y="9" width={212-edge} height="26" fill="currentColor" opacity=".33"/>
        {bore&&<rect x={edge-error*51} y="5" width={2*error*51} height="33" fill="currentColor" opacity=".33"/>}
        <path d={'M'+edge+' 2v36'} stroke="currentColor" strokeWidth="2"/>
        <path d="M212 2v36" stroke="#89ecd9" strokeWidth="2"/>
        <path d={'M'+(edge-18)+' 22h15m-5 -4l5 4 -5 4M230 22h-15m5 -4l-5 4 5 4'} fill="none" stroke="#fbfcff" strokeWidth="1.4"/>
      </g>
    </svg>
    <div className={bore?'':'pwReverse'}><span>{tr(split?'半精加工边界|Semi-finished edge':bore?'预孔边界|Pilot edge':'粗加工边界|Rough edge')}</span>
      <span>{tr('成品边界|Finished edge')}</span></div>
    {error>0&&<p>{tr(danger?(bore&&minimum<=0?'预孔上限已触及成品边界|Pilot may reach the finished edge':'后续加工余量不足|Insufficient stock for the next cut'):bore?'计入直径偏差后，单边最少保留 |Minimum stock after diameter deviation ':'计入偏差后，单边最少保留 |Minimum stock after deviation ')}
      {!danger&&<b>{minimum} mm</b>}</p>}
  </div>
}

function Settings({plan,r,tr,patch,lockStep,bore,pickBore,seek}){
  const {op,settings:p,beforeHoles,stockSize,radial,drawing}=plan
  const {part,row}=r
  const holeRow=(label,[x,y,a],i)=><button key={i} className="pwRow pwHole" aria-pressed={i===bore} onClick={()=>pickBore(i)}>
    <span>{tr(label)+' '+(i+1)+' · Ø'+mm(a*2)}</span><b>X {x}　Y {y}</b>
  </button>
  const amount=<Adjustment name={tr('单边加工余量|Stock per side')} value={p.allowance} min={.25} max={3} step={.25} update={allowance=>patch({allowance})}/>
  const gauge=op.id==='gate'?'gateMethod':'inspection'
  const check=<><h4>{tr('检验方式|Inspection method')}</h4>
    <Choices tr={tr} label="检验方式|Inspection method" values={['专用量具|Gauges','三坐标测量|CMM']} value={p[gauge]} select={inspection=>patch({[gauge]:inspection})}/>
    <p>{tr(p[gauge]?'按图纸建立测量坐标系，记录各特征相对基准的位置与尺寸。|Align to the drawing datums. Record feature positions and sizes.':
      '按图纸逐项复核关键尺寸，记录实测值与偏差。|Check critical sizes against the drawing and record actual values and deviations.')}</p></>
  if(op.id==='contract')return <>
    <Row label={tr('外协交付|Supply')}>{tr(part.label)} × {part.qty}</Row>
    <Row label={tr('随件资料|Documents')}>{tr('材料证明、尺寸报告|Material & inspection reports')}</Row>
    <p>{tr('依据已签发图纸向外协方提出要求，收货后按同一版本验收。|Use the issued drawing for both the supplier specification and receipt.')}</p>
  </>
  if(plan.sampling)return <>
    <div className="pwResult">{tr(row?'待检孔径|Bore size':'待检尺寸|Size to check')}<strong>{inspectionSize(r,plan)} mm</strong></div>
    {drawing.row?.holes.map((h,i)=>holeRow('孔|Bore',h,i))}
    {!row&&<Row label={tr('核对项目|Check')}>{tr('配合尺寸与表面质量|Fit and surface finish')}</Row>}
    {check}
  </>
  if(op.id==='semi')return <>
    <Adjustment name={tr('精加工留量比例|Stock reserved for finishing')} unit="%" value={p.semiPercent} min={20} max={80} step={5} update={semiPercent=>patch({semiPercent})}/>
    <div className="pwResult">{tr(row?'半精孔径|Semi-finished bore':'半精加工尺寸|Semi-finished size')}<strong>{inspectionSize(r,plan)} mm</strong></div>
    <Row label={tr('本次单边去除|Removed per side')}>{mm(p.allowance-plan.intermediate)} mm</Row>
    <Row label={tr('留给精加工|Reserved for finishing')}>{plan.intermediate} mm</Row>
    <StockSection {...{plan,tr}}/>
  </>
  if(op.id==='raw')return <>
    <Adjustment name={tr('粗加工单边留量|Roughing stock per side')} value={p.margin} min={2} max={20} step={1} update={margin=>patch({margin})}/>
    <div className="pwResult">{tr(radial?'毛坯外径|Blank OD':'毛坯外形|Blank size')}<strong>{radial?'Ø':''}{plan.blankSize} mm</strong></div>
    <Row label={tr('粗加工后|After roughing')}>{radial?'Ø':''}{stockSize} mm</Row>
    <Row label={tr('精加工后|After finishing')}>{radial?'Ø':''}{part.dims[0]} mm</Row>
    <p>{tr(radial?'以外径为例，先去掉粗加工留量，再按精加工余量达到图纸外径。毛坯形状为示意。|The example blank includes separate roughing and finishing stock on the outside diameter.':
      '毛坯为示意外形，在首项尺寸的两个相对表面分别留出粗加工和精加工余量。|The illustrative blank includes roughing and finishing stock on opposite faces of the first dimension.')}</p>
  </>
  if(op.id==='machine'||op.id==='size')return <>
    {op.id==='machine'&&<Row label={tr(radial?'毛坯外径|Blank OD':'毛坯外形|Blank size')}>{radial?'Ø':''}{plan.blankSize} mm</Row>}
    <Row label={tr(radial?'粗加工外径|Rough OD':'粗加工外形|Rough size')}>{radial?'Ø':''}{stockSize} mm</Row>
    {op.id==='size'&&p.semi&&<Row label={tr('半精加工尺寸|Semi-finished size')}>{radial?'Ø':''}{plan.semiSize} mm</Row>}
    <Row label={tr('精加工目标|Finish target')}>{radial?'Ø':''}{part.dims[0]} mm</Row>
    {op.id==='machine'?<>{amount}
      <Adjustment name={tr('粗加工尺寸允许偏差|Rough size deviation')} prefix="±" value={p.roughTol} min={.1} max={.8} step={.1} update={roughTol=>patch({roughTol})}/>
    </>:<>
      <h4>{tr('精加工方法|Finishing method')}</h4>
      <Choices tr={tr} label="精加工方法|Finishing method" values={finishNames(r,plan)} value={p.finishMethod} select={finishMethod=>patch({finishMethod})}/>
    </>}
    <StockSection {...{plan,tr}}/>
    <p>{tr(radial?'外径两侧各留一份余量，内孔与轴向尺寸按图纸复核。|Leave stock on both sides of the OD. Verify axial dimensions and bores against the drawing.':
      '以图纸首项尺寸为例，在相对两面留出精加工余量。|The first drawing dimension includes stock on each of the two opposed faces.')}</p>
    {part.teeth&&<Row label={tr('齿数|Teeth')}>{part.teeth}</Row>}
  </>
  if(op.id==='stock')return <>
    <Adjustment name={tr('四周单边留量|Margin per edge')} value={p.margin} min={2} max={20} step={1} update={margin=>patch({margin})}/>
    <div className="pwResult">{tr('备料长 × 宽|Stock L × W')}<strong>{drawing.L} × {drawing.W} mm</strong></div>
    <p>{tr('按零件外形的最大长宽预留四边余量。青线标出成品轮廓，板厚沿用图纸。|Add stock on all sides of the bounding rectangle. Cyan marks the finished profile. Thickness is unchanged.')}</p>
  </>
  if(op.id==='profile')return <>
    <div className="pwResult">{tr('矩形毛坯|Blank')}<strong>{mm(r.L+2*p.margin)} × {mm(r.W+2*p.margin)} mm</strong></div>
    <Row label={tr('下料外形|Profile size')}>{r.L} × {r.W} mm</Row>
    <Row label={tr('保留板厚|Retained thickness')}>{r.thick} mm</Row>
    <p>{tr('外形和预孔属于同一道下料工序，这里分开查看。实际切割顺序由套料编程部安排。|Profile and pilot bores are two views of one operation. Nesting & Cutting sets the cutting order.')}</p>
    <button className="pwSummary" onClick={()=>seek('rough')}>{tr('调整本工序预孔尺寸|Edit pilot sizes')}<IconArrowRight/></button>
  </>
  if(op.id==='fixture')return <>
    <h4>{tr('定位基准|Locating datums')}</h4>
    <Choices tr={tr} label="定位基准|Locating datums" values={[row.holes.length>1?'底面与两孔|Face & two bores':'单孔和侧边|Bore & edge','底面与两边|Face & edges']} value={+p.edgeDatum} select={v=>patch({edgeDatum:!!v})}/>
    {p.edgeDatum?<p>{tr('底面支承，长边设两个挡块，端边设一个挡块。|Support the underside, with two stops on the long edge and one on the end.')}</p>:
      drawing.holes.slice(0,2).map((h,i)=>holeRow('定位孔|Datum bore',h,i))}
    <h4>{tr('装夹要求|Clamp setting')}<span>{lockStep??(p.clamped?4:0)} / 4</span></h4>
    <Choices tr={tr} label="装夹状态|Clamp state" values={['打开夹具|Open fixture','锁紧夹具|Lock fixture']} value={+p.clamped} select={v=>patch({clamped:!!v})}/>
    <h4>{tr('施焊方式|Welding method')}</h4>
    <Choices tr={tr} label="施焊方式|Welding method" values={['单侧施焊|One side','双侧协同|Two sides']} value={+p.paired} select={v=>patch({paired:!!v})}/>
    <Row label={tr('单件焊接估时|Est. weld time')}>{r.weld} s</Row>
  </>
  const rough=op.id==='rough'
  return <>
    {rough?<>{amount}
      <Adjustment name={tr('预孔直径允许偏差|Pilot diameter deviation')} prefix="±" value={p.roughTol} min={.1} max={.8} step={.1} update={roughTol=>patch({roughTol})}/>
    </>:<>
      <h4>{tr('精加工方法|Finishing method')}</h4>
      <Choices tr={tr} label="精加工方法|Finishing method" values={finishNames(r,plan)} value={p.finishMethod} select={finishMethod=>patch({finishMethod})}/>
      <p>{tr(p.finishMethod?'以孔心坐标为基准，按成品直径铣削内壁。|Mill the bore to its finished diameter about its specified centre.':'按图纸孔心找正，精镗内壁至图示孔径。|Align to the specified bore centre and finish the bore to size.')}</p>
    </>}
    <div className="pwSizes">
      <div><span>{tr('孔号|Bore')}</span><span>{tr(!rough&&p.semi?'半精孔|Semi':'预孔|Pilot')}</span><span/><span>{tr('成品|Final')}</span></div>
      {beforeHoles.map((h,i)=><button key={i} aria-pressed={bore===i} onClick={()=>pickBore(i)}
        title={tr('在三维模型中定位孔 |Locate bore ')+(i+1)}>
        <code>0{i+1}</code><b className="pwAmber">Ø{mm(2*h[2])}</b><IconArrowRight/><b className="pwCyan">Ø{mm(row.holes[i][2]*2)}</b>
      </button>)}
    </div>
    <StockSection {...{plan,tr}}/>
    <p>{tr('点击孔号可在模型上定位。余量和偏差对所有预孔生效。|Select a row to locate the bore. Stock and deviation apply to all pilot bores.')}</p>
  </>
}

function DrawingTree({branches,filtered,review,edit,part,select,tr,locate}){
  const collapsed=review.collapsed||[]
  return <div className="pwParts bomScroll" role="group" aria-label={tr('选择工艺图纸|Select process drawing')}>
    {!branches.length&&<div className="pwEmpty">
      <p>{tr(review.tasksOnly?'没有符合条件的任务图纸|No matching task drawings':'没有匹配的零件|No matching parts')}</p>
      <button onClick={locate}>{tr('清除筛选并定位当前零件|Clear filters and locate current part')}</button>
    </div>}
    {branches.map(({index,name,items})=>{
      const expanded=filtered?!collapsed.includes(index):(review.expandedAssembly??part.index)===index
      const toggle=()=>filtered
        ?edit({collapsed:expanded?[...collapsed,index]:collapsed.filter(i=>i!==index)})
        :edit({expandedAssembly:expanded?-1:index})
      return <section key={index} className="pwBranch bomBranch">
        <button className="pwAssembly bomHead" aria-pressed={part.index===index} aria-expanded={expanded} onClick={toggle}>
          {expanded?<IconChevronDown/>:<IconChevronRight/>}<span>{tr(name)}</span><code>{items.length}</code>
        </button>
        {expanded&&<div className="pwItems bomItems">
          {items.map((item,j)=>{
            const row=item.part
            return <React.Fragment key={row.id}>
              {(item.groupName||row.section)!==(items[j-1]?.groupName||items[j-1]?.part.section)&&<h4>{tr(item.groupName||row.section)}</h4>}
              <button className="pwPart bomRow" disabled={!!item.bought} aria-pressed={part.id===row.id} onClick={()=>select(item)}>
                <span>{tr(row.label)}<code>{row.id}</code></span>
                {item.bought&&<small>{tr('外购引用|Purchased')} × {row.qty||1}</small>}
                {!item.reference&&!item.bought&&(done(item.p,1)?<IconCheck aria-label={tr('已确认|Confirmed')}/>:
                  <small>{tr(item.p.returned===1?'退回修订|Returned':dependencies(item.p,1).length?'待设计签发|Awaiting issue':'待办|Ready')}</small>)}
              </button>
            </React.Fragment>
          })}
        </div>}
      </section>
    })}
  </div>
}

const stageNames={
  semi:'半精加工|Semi',gate:'中检|In-process',
  stock:'毛坯|Blank',profile:'外形|Profile',rough:'预孔|Pilot',finish:'精加工|Finish',fixture:'试装|Fixture',check:'检验|Inspect',
  raw:'毛坯|Blank',machine:'粗加工|Rough',size:'精加工|Finish',contract:'外协要求|Supply',receive:'到货检验|Receipt'
}
function StageResult({plan,r,tr}){
  const {op,drawing,settings:p,pilot,radial,stockSize}=plan
  const bores=holes=>[...new Set(holes.map(h=>'Ø'+mm(2*h[2])))].join(' / ')
  const unit=radial?'Ø':''
  const result={
    stock:drawing.L+' × '+drawing.W+' × '+r.thick+' mm',
    profile:r.L+' × '+r.W+' mm',
    rough:bores(pilot)+' mm',
    finish:bores(plan.beforeHoles)+' → '+bores(r.row?.holes||[])+' mm',
    semi:inspectionSize(r,plan)+' mm',gate:inspectionSize(r,plan)+' mm · '+tr(measureName(p.gateMethod)),
    fixture:tr(p.clamped?'四点夹紧|Four clamps':'夹具打开|Released'),
    check:tr(p.inspection?'三坐标测量|CMM':'专用量具|Gauges'),
    raw:unit+plan.blankSize+' mm',machine:unit+stockSize+' mm',size:unit+(p.semi?plan.semiSize:stockSize)+' → '+unit+r.part.dims[0]+' mm'
  }[op.id]
  return <div className="pwOp" aria-live="polite"><code>OP {op.code}</code><span>{tr(op.name)}</span>{result&&<b>{result}</b>}</div>
}

function BlankingRequirements({tr,plan,r}){
  const groups=new Map()
  for(const [,,a] of plan.pilot){
    const d=mm(2*a)
    groups.set(d,(groups.get(d)||0)+1)
  }
  const bores=[...groups].map(([d,n])=>(n>1?n+' × ':'')+'Ø'+d).join(' / ')
  return <div className="pwHandoff">
    <div>{tr('下料要求|Blanking requirements')}<IconArrowRight/>{tr('套料编程部|Nesting & Cutting')}</div>
    <div><span>{r.L} × {r.W} mm</span><span>{tr('预孔 |Pilot ')}{bores} mm</span></div>
    <p>{tr('套料、切割顺序和刀路校验在套料编程部完成。|Nesting & Cutting handles nesting, sequencing and toolpath checks.')}</p>
  </div>
}

function RouteSlider({plan,playback,seekProcess,tr}){
  const {steps,op}=plan
  const names=steps.map(step=>'OP '+step.code+' · '+tr(step.name))
  return <div className="pwRail" role="group" aria-label={tr('切换工序|Switch operation')}>
    <input type="range" min="0" max={playback.last} step=".001" defaultValue={playback.position}
      aria-label={tr('工序进度|Operation progress')} aria-valuetext={names[steps.indexOf(op)]}
      ref={el=>{
        playback.slider=el
        playback.labels=names
        if(el){
          el.value=String(playback.position)
          el.style.setProperty('--progress',100*playback.position/playback.last+'%')
        }
      }}
      onKeyDown={e=>{
        const dir=['ArrowUp','ArrowRight'].includes(e.key)?1:['ArrowLeft','ArrowDown'].includes(e.key)?-1:0
        if(!dir)return
        e.preventDefault()
        seekProcess(dir>0?Math.floor(playback.position)+1:Math.ceil(playback.position)-1)
      }} onChange={e=>seekProcess(+e.target.value,true)}/>
    {steps.map((step,index)=><button key={step.id} aria-current={step===op?'step':undefined}
      aria-label={names[index]} onClick={()=>seekProcess(index)} style={{left:100*index/playback.last+'%'}}>
      <span className="pwLong">{tr(step.name)}</span><span className="pwShort">{tr(stageNames[step.id])}</span>
    </button>)}
  </div>
}

export function ProcessWorkbench({ctx,r,review,edit,patch,visit,teamData,backPanel,children}){
  const {tr}=ctx
  const {plan,catalog,anchor,reset,backLabel,playback,seekProcess}=teamData
  const {steps,op,drawing,showHoles}=plan
  const seek=(id,tab=null)=>seekProcess(steps.findIndex(step=>step.id===id),false,tab)
  const checks=processAudit(r,plan)
  const verify=()=>{
    ctx.learn?.('done',1)
    const conflict=checks.find(a=>a.issue&&a.id===op.id)||checks.find(a=>a.issue)
    if(conflict)seek(conflict.id,'verify')
    else edit({tab:'verify',card:false})
  }
  const {model,p,part}=r
  const query=review.filter?.trim().toLowerCase()
  const linked=catalog.filter(item=>!item.reference)
  const filtered=!!(query||review.tasksOnly)
  const structured=useMemo(()=>structureOf(r,ctx.s.p,catalog,review.designTree),[model,ctx.s.p,catalog,review.designTree,r.source,part.id])
  const branches=processBranches(review.tasksOnly?structured.filter(a=>!a.reference&&!a.bought):structured,query)
  const parts=branches.flatMap(branch=>branch.items).filter(a=>!a.bought)
  const assembly=catalog.find(item=>item.part.id===part.id)?.assembly
  const jobIndex=parts.findIndex(a=>a.part.id===part.id)
  const page=dir=>choose(model,parts[jobIndex<0?(dir>0?0:parts.length-1):(jobIndex+dir+parts.length)%parts.length])
  const pageDisabled=!parts.length||parts.length===1&&jobIndex===0
  const filterBy=options=>edit({collapsed:[],expandedAssembly:null,...options})
  const locate=()=>filterBy({filter:'',tasksOnly:false,expandedAssembly:part.index,locate:(review.locate||0)+1})
  const choose=(m,item)=>{
    if(m===model&&item?.part.id===part.id)return edit({treeOpen:false})
    const next={model:m,designTree:review.designTree,job:item?.p?.job,top:0,op:op.id,inspectorClosed:review.inspectorClosed,filter:m===model?review.filter:'',tasksOnly:review.tasksOnly}
    if(m===model&&filtered)next.collapsed=review.collapsed?.filter(index=>index!==item.part.index)
    if(item?.reference)next.reference=item.part
    const canFit=!item||(item.reference?!!(item.part.holes?.length||item.part.bores?.length):!item.p.source)
    visit(1,op.id==='fixture'&&canFit?'fixture':'route',false,null,next)
  }
  const marks=r.row&&review.dimension!=='off'
  const bore=marks&&showHoles?review.bore:null
  const pickBore=i=>edit({bore:i===bore?null:i,dimension:'bores'})
  const setInspector=({fold})=>edit({inspectorClosed:fold})
  const count=(filtered?parts.length+' / ':'')+structured.length
  return <>
    <div className="pwLeft" ref={teamData.panel}>
      <WorkbenchBack label={backLabel} caption={ctx.s.en&&backLabel==='Back to Process & Tooling'?'Back to Process':backLabel}
        esc={!review.treeOpen&&!ctx.s.info} onClick={backPanel}/>
      <button className="openBom" aria-expanded={!!review.treeOpen} onClick={()=>edit({treeOpen:!review.treeOpen})}>
        <IconHierarchy2/>{tr('工艺零件清单|Process parts')}<IconChevronDown/>
      </button>
      <aside className={'rigTree designTree pwTree'+(review.treeOpen?' showTree':'')} aria-label={tr('工艺零件清单|Process parts')}>
        <div className="bomTitle"><strong>{tr('工艺零件清单|Process parts')}</strong>
          <button onClick={locate} aria-label={tr('定位当前零件|Locate current part')}
            title={tr('清除筛选并定位当前零件|Clear filters and locate current part')}><IconCurrentLocation/></button>
        </div>
        <label className="bomFind"><IconSearch/><input type="search" aria-label={tr('搜索工艺零件|Search process parts')}
          value={review.filter||''} onChange={e=>filterBy({filter:e.target.value})}
          placeholder={tr('总成、零件名、图号、材料|Assembly, part, ID, material')}/></label>
        <label className="pwModel" title={tr('切换产品系列|Switch product')}>
          <IconBox/><select aria-label={tr('切换产品系列|Switch product')} value={model} onChange={e=>choose(+e.target.value)}>
            {models.map((name,i)=><option key={i} value={i}>{tr(name)}</option>)}
          </select><IconChevronDown/><small>{count} {tr('种|types')}</small>
        </label>
        <div className="mpGates mpTree">{['制造清单|Manufacturing','设计清单|Design BOM'].map((label,i)=>
          <button key={label} aria-pressed={!!review.designTree===!!i} onClick={()=>filterBy({designTree:!!i})}>{tr(label)}</button>)}</div>
        <DrawingTree key={[model,query,review.tasksOnly].join(':')} {...{branches,filtered,review,edit,part,tr,locate}} select={item=>choose(model,item)}/>
        <div className="bomTools">
          <button className="bomModified" aria-pressed={!!review.tasksOnly} onClick={()=>filterBy({tasksOnly:!review.tasksOnly})}
            title={tr('只显示关联工程任务的图纸，含演示任务|Show drawings with tasks, including samples')}>
            <IconListCheck/>{tr('仅看任务|Tasks only')} <code>{linked.length}</code>{review.tasksOnly&&<IconCheck/>}
          </button>
        </div>
      </aside>
    </div>
    <div className="pwCenter">
      <div className="rigTrail">
        <button onClick={()=>page(-1)} disabled={pageDisabled} aria-label={tr('上一张图纸|Previous drawing')}><IconChevronLeft/></button>
        <span>{tr(models[model])}</span><i>／</i>{assembly&&<><span>{tr(assembly)}</span><i>／</i></>}
        <b>{tr(part.label)}</b><code>{part.id}</code>
        <button onClick={()=>page(1)} disabled={pageDisabled} aria-label={tr('下一张图纸|Next drawing')}><IconChevronRight/></button>
        <span className="focusHint">{jobIndex<0?parts.length+tr(' 项匹配| matches'):(jobIndex+1)+' / '+parts.length}</span>
      </div>
      <div className="pwMarks">
        {['profile','rough','semi','finish','machine'].includes(op.id)&&<div className="pwRemoval"
          ref={el=>{playback.legend=el;if(el)el.hidden=playback.mix===1}}>
          {tr({profile:'去除边料|Outer stock removed',rough:'去除孔芯|Pilot bore material',semi:'半精加工去除量|Intermediate stock removed',finish:'去除孔壁余量|Finishing stock removed',machine:'毛坯外形对照|Blank envelope'}[op.id])}
        </div>}
        {marks&&<PlateAnnotations key={r.key+op.id+showHoles} project={drawing} bores={showHoles} tr={tr} anchor={anchor}
          selected={bore} onSelect={pickBore} finished={!['rough','semi'].includes(plan.stage)}/>}
        {r.source===3&&<svg className="pwWitness" ref={anchor} data-invalid={!!plan.activeIssue} data-stock={plan.currentSize>part.dims[0]}
          role="img" aria-label={tr('工序尺寸|Operation size')+' '+inspectionSize(r,plan)+' mm'}>
          <path/><circle r="4"/><g><rect x="-95" y="-16" width="190" height="32" rx="4"/>
            <text textAnchor="middle" y="5">{tr(stageNames[op.id])+'  '+inspectionSize(r,plan)+' mm'}</text></g>
        </svg>}
        {(plan.activeIssue||op.id==='fixture'||plan.sampling||review.tab==='verify'||['finish','size'].includes(op.id))&&
          <div className="pwSceneNote" data-alert={!!plan.activeIssue}>{tr(plan.activeIssue?
            op.id==='fixture'?(p.clamped?plan.activeIssue:'夹具未锁紧|Fixture open'):'加工余量不足|Insufficient stock':
            op.id==='fixture'?(p.paired?'双侧协同 · 两侧焊缝示意|Two sides · Both seams':'单侧施焊 · 单面焊缝示意|One side · Single seam'):
            plan.sampling?measureName(plan.method):review.tab==='verify'?'工序尺寸对照|Check operation size':finishNames(r,plan)[plan.settings.finishMethod])}
            {review.tab==='verify'&&!plan.activeIssue&&op.id!=='fixture'&&<b>{op.id==='stock'?drawing.L+' × '+drawing.W+' mm':
              op.id==='profile'||op.id==='contract'?r.L+' × '+r.W+' mm':inspectionSize(r,plan)+' mm'}</b>}</div>}
      </div>
      <div className="revealBar pwTools" role="group" aria-label={tr('工序与模型视图|Operation and view')}>
        <StageResult {...{plan,r,tr}}/>
        {r.row&&['profile','bores','off'].map((id,i)=>i===1&&!drawing.holes.length?null:
          <button key={id} className="xLevel" aria-pressed={i===2?!marks:!!marks&&showHoles===(i===1)}
            onClick={()=>edit({dimension:id,bore:null})}>
            {i===0&&<IconRulerMeasure/>}{tr(['外形|Profile','孔位|Bores','隐藏标注|Hide'][i])}
          </button>)}
        <button aria-pressed={!!review.topView} onClick={()=>edit({topView:!review.topView})}><IconLayersIntersect/>{tr(review.topView?'立体|3D':'俯视|Top')}</button>
        <button className="xReset" onClick={reset} title={tr('重置视角|Reset view')} aria-label={tr('重置视角|Reset view')}><IconFocus2/><span>{tr('重置视角|Reset view')}</span></button>
        <RouteSlider {...{plan,playback,seekProcess,tr}}/>
      </div>
    </div>
    {review.inspectorClosed&&<HudOpen tr={tr} set={setInspector}/>}
    <aside className="desk pieceDesk designInspector pwRight" hidden={!!review.inspectorClosed} aria-label={tr('工艺与工装参数|Process and tooling parameters')}>
      <HudTitle tr={tr} title={tr('工艺与工装参数|Process & tooling')} set={setInspector}/>
      <Modes {...{tr,review,edit,r,verify,seek}}/>
      <div className="scroll pwParams" key={r.key+(review.tab||'params')+(review.tab==='route'?'':op.id)}>
        <div className="changeTitle"><strong>{tr(part.label)}</strong><code>{part.id}</code></div>
        <div className="partContext"><span>{tr(assembly)}</span><span>{tr(part.section)}</span><span>{revisionTag(p)}</span></div>
        <div className="pwBlueprint">
          <button aria-expanded={!!review.blueprint} onClick={()=>edit({blueprint:!review.blueprint})}>
            <IconFileDescription/>{tr('成品图纸|Design drawing')}<small>{tr('只读|Read only')}</small><IconChevronDown/>
          </button>
          {review.blueprint&&<>
            {p.tech&&<p>{techText(r.base||part,p.tech,tr)}</p>}
            {r.row?<PlateView r={{...r,holes:r.row.holes}} tr={tr} bores/>:<PartComparison item={{current:part,preview:part}} tr={tr} readOnly/>}
            <div className="partMaterial"><span>{part.material}</span><span>{part.size} mm</span></div>
            {r.row&&<Row label={tr('成品孔径|Finished bores')}>{r.row.holes.map(h=>'Ø'+mm(2*h[2])).join(' · ')} mm</Row>}
          </>}
        </div>
        <DraftLink {...{ctx,r,review,edit}}/>
        {review.issue&&<div className="diContext">{review.issue} · {tr('现场暂停 · 修订并重新评审后回厂复验|Held · Revise and review before reinspection')}</div>}
        {r.p.processFeedback&&<div className="diContext">{tr(r.p.processFeedback)}</div>}
        {!['fixture','quality'].includes(review.tab)&&<TrialAction ctx={ctx} from={1} r={r} visit={visit}/>}
        <ProcessInspector {...{ctx,r,plan,teamData,review,edit,visit,seek,verify,checks,patch,Adjustment}}>
          <Settings {...{r,tr,plan,patch,bore,pickBore,seek}} lockStep={review.lockStep}/>
        </ProcessInspector>
      </div>
      <div className="deskFoot pwApproval">
        {review.reference?<><strong className="pwCyan">{tr('仅预览 · 未关联工程任务|Preview only · No linked task')}</strong>
          <p>{tr('本次会话内暂存，关联正式任务后需重新核对。|Session draft only. Recheck when assigned.')}</p>
          {review.tab!=='verify'&&r.block[1]&&<p role="status" className="prAlert">{tr(r.block[1])}</p>}
          {review.draft&&<button className="pwRestore" onClick={()=>edit({draft:null})}>{tr('恢复原设置|Reset')}</button>}</>:children}
        {r.source===0&&review.tab==='verify'&&<BlankingRequirements {...{tr,plan,r}}/>}
        <small>{tr('工艺参数与工时均为模拟值|Illustrative parameters and times')}</small>
      </div>
    </aside>
  </>
}
