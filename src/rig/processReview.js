import {mm,processRoute} from './processPlan.js'

export function boreSizes(holes){
  return [...new Set(holes.map(h=>'Ø'+mm(2*h[2])))].join(' / ')
}
export const measureName=method=>method?'三坐标测量|CMM':'专用量具|Gauges'
export const finishNames=(r,plan)=>r.row?['精镗|Fine boring','圆插补铣孔|Circular milling']:
  plan.radial?['精车|Finish turning','外圆磨削|OD grinding']:['精铣|Finish milling','平面磨削|Surface grinding']

export function inspectionSize(r,plan){
  return r.row?boreSizes(plan.drawing.holes):(plan.radial?'Ø':'')+plan.currentSize
}

// Illustrative per-piece times only. Use the project estimates for cutting
// and welding. These extra allowances are not CNC feeds or a plant schedule.
export function processCard(r,plan,tr){
  const {settings:p,stockSize,semiSize,blankSize,pilot,semiHoles,radial}=plan
  const dim=n=>(radial?'Ø':'')+n+' mm'
  const pilotSize=r.row?boreSizes(pilot)+' mm':dim(stockSize)
  const intermediate=r.row?boreSizes(semiHoles)+' mm':dim(semiSize)
  const target=r.row?boreSizes(r.row.holes)+' mm':dim(r.part.dims[0])
  const blank=r.row?mm(r.L+2*p.margin)+' × '+mm(r.W+2*p.margin)+' mm':dim(blankSize)
  const gateTarget=p.gateAfter==='semi'?intermediate:['rough','machine'].includes(p.gateAfter)?pilotSize:target
  const finish=tr(finishNames(r,plan)[p.finishMethod])
  const test=tr(measureName(p.inspection))
  const setup=tr(p.edgeDatum?'底面与两边|Face & edges':r.row?.holes.length>1?'底面与两孔|Face & bores':'单孔和侧边|Bore & edge')
  const weld=tr(p.paired?'双侧协同|Two sides':'单侧施焊|One side')
  const features=r.row?r.row.holes.length:1
  const measure=method=>(method?70:24)+features*(method?12:6)
  const load=features*(p.semi?plan.intermediate:p.allowance)
  const factor=[1,.78,1.15][p.device]||1
  const subtotal={
    stock:[blank,22+p.margin],raw:[blank,30+p.margin],
    profile:[r.L+' × '+r.W+' mm · '+pilotSize+' ±'+p.roughTol,r.cut],
    machine:[pilotSize+' ±'+p.roughTol,Math.round(42+6*p.margin)],
    semi:[intermediate,Math.round(28+features*12+(p.allowance-plan.intermediate)*16)],
    gate:[gateTarget+' · '+tr(measureName(p.gateMethod)),measure(p.gateMethod)],
    finish:[finish+' · '+target,Math.round(25+features*(p.finishMethod?31:24)+load*14)],
    size:[finish+' · '+target,Math.round((p.finishMethod?108:66)+load*25)],
    fixture:[setup+' · '+weld,r.weld+(p.edgeDatum?32:24)],
    check:[test+' · '+target,measure(p.inspection)],
    contract:[tr('图纸、材料证明、尺寸报告|Drawing, material and inspection documents'),null],
    receive:[test,measure(p.inspection)]
  }
  const rows=processRoute(r).map(step=>{
    const [detail,seconds]=subtotal[step.id]
    const time=['finish','size'].includes(step.id)?Math.ceil(seconds*factor):seconds
    return {...step,detail,seconds:time,focus:step.id==='profile'?'rough':step.id}
  })
  return {rows,seconds:rows.reduce((n,a)=>n+(a.seconds||0),0),target,blank,
    intermediate:p.semi?intermediate:null,pilotSize,gateTarget:p.gateAfter?gateTarget:null,setup,finish,test,weld,
    allowance:p.allowance+' mm',tolerance:'±'+p.roughTol+' mm',gate:p.gateAfter?tr(measureName(p.gateMethod)):null}
}

export function processAudit(r,plan){
  const p=plan.settings
  if(r.source===1)return [{id:'receive',title:'验收要求|Receipt inspection',value:measureName(p.inspection)}]
  const remaining=mm(p.allowance-p.roughTol/2-(p.semi?plan.intermediate:0))
  const checks=[
    {id:r.row?'stock':'raw',title:'毛坯单边留量|Blank margin',value:p.margin+' mm'},
    {id:r.row?'rough':'machine',title:p.semi?'半精加工最小余量|Min. semi-finish stock':'精加工最小余量|Min. finish stock',
      value:remaining+' mm',issue:plan.stockIssue}
  ]
  if(p.semi)checks.push({id:'semi',title:'精加工单边留量|Finish stock',value:plan.intermediate+' mm'})
  if(r.row)checks.push({id:'fixture',title:'装夹状态|Fixture',value:p.clamped?'四点已锁紧|Locked':'未锁紧|Open',
    issue:plan.clampIssue})
  if(p.gateAfter)checks.push({id:'gate',title:'中间检验|In-process check',value:measureName(p.gateMethod)})
  checks.push({id:'check',title:'成品检验|Final inspection',value:measureName(p.inspection)})
  return checks
}
