import {fixtureRisk} from './manufacturing.js'
import {parameters,revisePart} from './partParameters.js'

// Illustrative routing rules, in mm. Keep the design drawing immutable.
// The prep size is a rectangular allowance envelope, not a nesting pitch.
export const processFields=['source','paired','clamped','margin','allowance','roughTol','edgeDatum','finishMethod','inspection','semi','semiPercent','gateAfter','gateMethod','afterWeld','device','first','jaws','diagonal','support','prepOp','coating','fitCheck','holdRef']
export const processDefaults={margin:6,allowance:1,roughTol:.3,edgeDatum:false,finishMethod:0,inspection:0,semi:false,semiPercent:50,gateAfter:"",gateMethod:0,afterWeld:false,device:0,first:false,diagonal:false,support:0,prepOp:0,coating:0,fitCheck:0}
export const mm=n=>Math.round(n*100)/100
const steps={
  stock:['毛坯备料|Stock preparation','矩形备料尺寸|Stock envelope'],
  profile:['外形下料|Profile blank','外形与余料|Profile & offcut'],
  rough:['预孔加工|Pilot bores','预孔工序尺寸|Pilot bore sizes'],
  finish:['孔系精加工|Bore finishing','精加工至图纸尺寸|Final bore sizes'],
  fixture:['组焊与工装试装|Weld & fixture fit','定位与夹紧|Location & clamping'],
  semi:['半精加工|Semi-finishing','分配精加工余量|Finishing stock split'],
  gate:['中间检验|In-process check','工序尺寸复核|Verify intermediate size'],
  check:['尺寸检验|Inspection','成品尺寸复核|Final dimensions'],
  raw:['毛坯备料|Stock preparation','机加工毛坯|Machining blank'],
  machine:['粗加工|Rough machining','预留精加工余量|Finishing stock'],
  size:['精加工|Finishing','加工至图纸尺寸|Finish to drawing'],
  contract:['外协技术要求|Subcontract spec','图纸与材料要求|Drawing & material'],
  receive:['到货检验|Incoming inspection','外协验收要求|Supplier acceptance']
}
// Inspection can follow a completed cut. It never changes material or
// splits the two views of blanking. Required machining dependencies stay fixed.
export function inspectionSlots(r){
  if(r.source===1)return []
  const stages=r.source===3?['machine','size']:['rough','finish']
  if(r.p?.semi)stages.splice(1,0,'semi')
  return stages
}
export function processSteps(r){
  const ids=r.source===1?['contract','receive']:r.source===3?['raw','machine','size','check']:
    ['stock','profile','rough','finish','fixture','check']
  if(!r.source&&r.p?.afterWeld){ids.splice(ids.indexOf('fixture'),1);ids.splice(3,0,'fixture')}
  const gate=r.p?.gateAfter
  if(r.source!==1&&r.p?.semi)ids.splice(ids.indexOf(r.source===3?'size':'finish'),0,'semi')
  if(gate&&inspectionSlots(r).includes(gate))ids.splice(ids.indexOf(gate)+1,0,'gate')
  let code=0
  return ids.map(id=>{
    if(id!=='rough')code+=10
    return {id,code,name:steps[id][0],caption:steps[id][1]}
  })
}
export function processRoute(r){
  const route=[]
  for(const step of processSteps(r)){
    const current=route.at(-1)
    if(current?.code===step.code){
      current.name='外形与预孔|Profile & pilot bores'
      current.views.push(step)
    }else route.push({...step,views:[step]})
  }
  return route
}
export function roughHoles(holes,p){
  const a=p.allowance??processDefaults.allowance
  return holes.map(([x,y,rad])=>[x,y,mm(rad-a)])
}
export function blankForNC(r){
  const holes=roughHoles(r.row.holes,r.p)
  return {...r,row:{...r.row,holes},holes:r.p.reverse?[...holes].reverse():holes,finishedHoles:r.row.holes}
}
const semiStock=p=>mm(p.allowance*p.semiPercent/100)
export function processCheck(row,p){
  if(p.source!==3&&(p.source||!row))return null
  if(!p.source&&fixtureRisk(p))return fixtureRisk(p)
  const settings={...processDefaults,...p}
  const {allowance,roughTol}=settings
  if(row?.holes.some(h=>2*(h[2]-allowance)<=roughTol))
    return '预孔尺寸不足，请减小单边余量。|Reduce the allowance to leave a valid pilot bore.'
  if(p.source===3){
    if(mm(allowance-roughTol/2)<=(settings.semi?semiStock(settings):0))
      return '粗加工尺寸下限未留足后续余量，请减小允许偏差或增加单边余量。|Rough size leaves too little stock. Reduce deviation or increase stock.'
    return null
  }
  if(roughTol>=2*allowance)return '预孔上限已达到成品孔径，请减小工序公差或增加余量。|Reduce pilot tolerance or increase allowance to retain finishing stock.'
  if(settings.semi&&mm(allowance-roughTol/2)<=semiStock(settings))
    return '预孔偏差占用了半精加工余量，请减小预孔偏差或降低精加工留量比例。|Pilot deviation consumes semi-finishing stock. Reduce the deviation or finishing share.'
  return null
}
export function processPlan(r,review={},tool='route'){
  const settings={...processDefaults,...r.p},steps=processSteps(r)
  const op=steps.find(a=>a.id===(tool==='fixture'?'fixture':review?.op))||steps[0]
  const {margin,allowance}=settings
  const pilot=r.row?roughHoles(r.row.holes,r.p):[]
  const intermediate=semiStock(settings)
  const stage=op.id==='gate'?settings.gateAfter:op.id
  // A routing error blocks submission of the whole plan, but only the
  // affected operation and its own inspection should show a red witness.
  const stockIssue=processCheck(r.row,{...settings,jaws:null,afterWeld:false})
  const clampIssue=r.source===0&&!settings.clamped?'请先锁紧定位夹具|Lock the fixture first':r.source===0?fixtureRisk(settings):null
  const activeIssue=stage==='fixture'?clampIssue:['rough','machine','semi'].includes(stage)?stockIssue:null
  const sampling=op.id==='gate'||op.id==='check'||op.id==='receive'
  const method=op.id==='gate'?settings.gateMethod:settings.inspection
  const semiHoles=r.row?roughHoles(r.row.holes,{allowance:intermediate}):[]
  const beforeHoles=stage==='finish'&&settings.semi?semiHoles:pilot
  const blank=op.id==='stock'
  let drawing=r
  if(blank){
    const L=mm(r.L+2*margin),W=mm(r.W+2*margin)
    drawing={...r,L,W,outline:[[0,0],[L,0],[L,W],[0,W]],holes:[],row:{...r.row,holes:[]}}
  }else if(op.id==='profile'){
    drawing={...r,holes:[],row:{...r.row,holes:[]}}
  }else if((stage==='rough'||stage==='semi')&&pilot.every(h=>h[2]>0)){
    const holes=stage==='rough'?pilot:semiHoles
    drawing={...r,holes,row:{...r.row,holes}}
  }else if(stage==='fixture'&&settings.afterWeld&&!stockIssue){drawing={...r,holes:pilot,row:{...r.row,holes:pilot}}}
  else if(r.row) drawing={...r,holes:r.row.holes}
  const showHoles=!!drawing.holes.length&&(review?.dimension?review.dimension==='bores':['rough','semi','finish','gate'].includes(op.id))
  const radial=r.source===3&&!['box','hex','profile'].includes(r.part.shape)
  const stockSize=r.source===3?mm(r.part.dims[0]+allowance*2):null
  const blankSize=stockSize==null?null:mm(stockSize+2*margin)
  const semiSize=stockSize==null?null:mm(r.part.dims[0]+intermediate*2)
  const currentSize=stage==='raw'?blankSize:stage==='machine'?stockSize:stage==='semi'?semiSize:r.part.dims[0]
  let machined
  if(r.source===3&&['machine','raw','semi'].includes(stage)){
    const values=parameters(r.part).original.slice()
    values[0]=stage==='semi'?semiSize:stockSize
    machined=revisePart(r.part,values)
  }
  return {op,stage,steps,settings,drawing,pilot,stockSize,blankSize,radial,showHoles,machined,
    stockIssue,clampIssue,activeIssue,sampling,method,intermediate,semiHoles,beforeHoles,semiSize,currentSize,
    mode:op.id==='fixture'?'fixture':r.row?'process':'supply'}
}
