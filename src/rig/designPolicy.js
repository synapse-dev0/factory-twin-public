// Illustrative engineering decisions. No machine tolerances or supplier catalogues.
import {flatStock,teethOf} from './partParameters.js'

export const motives=['结构性能优化|Structural improvement','制造可行性|Manufacturability','材料利用优化|Material efficiency','外购件替代|Alternative supply','现场质量问题|Shop issue','项目需求调整|Project request']
const samples=[
  [
    ['滑轮架结构加强|Reinforce sheave frame','项目管理部|Project Management','比较支撑筋板厚度，复核定位和焊接耗时。|Compare web thickness and review locating and welding cycle.',0],
    ['下桅杆法兰孔位复核|Check lower flange holes','工艺工装部|Tooling','核对基准边至近端孔的距离，确认装夹空间。|Check datum to bore offset and fixture access.',1],
    ['中桅杆加强板节材评估|Reduce mast plate waste','套料编程部|Nesting','对比外形调整前后的同板排样，保留安装孔要求。|Compare layouts on identical stock without moving bores.',2],
    ['上桅杆连接板接口复核|Check mast interface','装调反馈|Assembly feedback','复核销孔和连接尺寸，确认装配间隙。|Review pin seats and assembly clearance.',4],
    ['动力头供货接口偏差|Drive interface mismatch','供应商资料|Supplier data','对照输出套筒内径，选择匹配的供货规格。|Compare output sleeve bores and select a compatible offer.',3],
    ['钻杆与钻具配套复核|Check auger fit','采购技术资料|Sourcing','核对外节钻杆外径和随附检验资料。|Check tube diameter and inspection records.',3]
  ],[
    ['动臂耳板孔系定位|Locate boom lug bores','工艺工装部|Tooling','对照销轴与耳板图，确认加工基准。|Review the bore, pin and machining datum.',1],
    ['铲斗侧板轮廓优化|Refine bucket profile','套料编程部|Nesting','评估侧板轮廓与板料利用率。|Compare outline and sheet yield.',2],
    ['回转马达替代选型|Replace swing motor','项目管理部|Project Management','核对替代件壳体、安装接口及试装要求。|Check the replacement envelope, interface and trial fit.',3]
  ],[
    ['斗杆连接板装配复核|Check stick connection','装调反馈|Assembly feedback','检查连接孔位置和相邻结构。|Check hole locations and surrounding parts.',4],
    ['动臂加强板增厚|Reinforce boom plate','项目管理部|Project Management','评估增厚对整机质量、工装、焊枪避让及试制节点的影响。|Assess weight, fixtures, torch clearance and pilot timing.',5],
    ['行走马达供货复核|Check travel motor','供应商资料|Supplier data','核对安装尺寸与高低速切换要求。|Check mounting dimensions and speed selection.',3]
  ]
]
export function designBrief(p){
  const data=!p.extraDrawing&&samples[p.model]?.[p.job]
  const [name,origin,prompt,reason]=data||[p.extraDrawing?.label,'自主设计|R&D','核对同号件与装配接口，确认影响范围。|Check all copies and mating parts.',p.source===2?3:0]
  return {name,origin:p.issueId?'工厂反馈|Shop issue':p.pilot?'项目管理部|Project Management':origin,prompt,reason:p.reason??reason}
}
export const revisionTag=p=>'R'+String(p?.version||1).padStart(2,'0')+(p?.iteration?' · D'+String(p.iteration).padStart(2,'0'):'')
export const draftKey=(model,id)=>model+'/'+id
export const relatedParts=(row,group)=>{
  // Explicit review pairs for the three examples, otherwise siblings only.
  const pairs={'SF-SG':['SF-SC','SF-SB','SF-ST','SF-10'],'EX-S-UP07':['EX-S-UP08','EX-S-UP09','EX-S-UP10'],'EX-M-BM07':['EX-M-BM01','EX-M-BM02','EX-M-BM03','EX-M-BM08'],'DH-03':['DH-04','DH-05','DH-06']}
  const ids=pairs[row.id]
  return group.filter(r=>r.id!==row.id&&(ids?ids.includes(r.id):r.section===row.section)).slice(0,5)
}
export function technicalFields(row){
  if(flatStock(row))return [
    ['材料牌号|Grade',[...new Set([row.material,'Q355B','Q460D'])]],
    ['孔径公差|Bore tolerance',['±0.20 mm','±0.10 mm','±0.05 mm']]
  ]
  if(/马达/.test(row.label))return [['额定压力|Rated pressure',['25 MPa','28 MPa','32 MPa']],['排量|Displacement',['80 cm³/rev','100 cm³/rev','125 cm³/rev']],['安装接口|Interface',['A','B']]]
  if(/缸筒|油缸/.test(row.label))return [['行程|Stroke',['600 mm','800 mm','1000 mm']],['安装接口|Mount',['A','B']]]
  if(teethOf(row))return [['齿面处理|Tooth treatment',['调质|Tempering','渗碳淬火|Carburizing']],['精度等级|Gear grade',['8','7','6']]]
  if(/螺栓|螺钉|螺母/.test(row.label))return [['性能等级|Strength class',/螺母/.test(row.label)?['8','10','12']:['8.8','10.9','12.9']],['表面要求|Finish',['发黑|Black oxide','镀锌|Zinc']]]
  if(/轴|销/.test(row.label))return [['配合要求|Fit',['H7/g6','H7/h6','H7/k6']],['热处理|Treatment',['调质|Tempering','表面淬火|Surface hardening']]]
  if(/软管/.test(row.label))return [['额定压力|Rated pressure',['25 MPa','32 MPa','35 MPa']]]
  return [['验收依据|Acceptance',['按图检验|Drawing','首件检验报告|First article report','配套尺寸报告|Interface report']]]
}
export const techText=(base,tech,tr)=>technicalFields(base).map(([label,options],i)=>tr(label)+' '+tr(options[tech?.[i]||0])).join(' · ')
// Require a cell study for welded interfaces and material changes. An isolated
// hole edit outside a weld fixture does not itself change robot motion.
export function cellReview(base,values,original,tech,priorTech=[],prior=original){
  if(!flatStock(base))return false
  const changed=values.map((v,i)=>v!==prior[i])
  if((tech[0]||0)!==(priorTech[0]||0)||changed.slice(0,3).some(Boolean))return true
  if(!changed.some(Boolean)&&tech.every((v,i)=>v===(priorTech[i]||0)))return true
  return ['SF-SG','EX-M-BM07'].includes(base.id)
}
export const hasCell=p=>p.source===0&&(!!p.pilot||p.cellReview!==false)
export const assignedChecks=p=>p.source===0?(hasCell(p)?[2,3]:[2]):[4]

export const adviceTypes=[null,
  ['定位基准待复核|Review fixture datums','核对成品孔位与装夹基准，确认是否需要修改图纸。|Check the drawing against fixture datums.'],
  ['板件轮廓待优化|Review blank profile','对比同一板幅的利用率，复核边距与切割空间。|Compare utilization and clearance on the same sheet.'],
  ['焊枪可达性待复核|Check torch access','结合工装和相邻结构复核焊枪空间。|Review clearance at the fixture and mating parts.']
]
export function adviceFor(e,p){
  const a=e.designNotes?.find(a=>a.model===p.model&&a.job===p.job&&a.pilot===p.pilot&&a.tag===revisionTag(p))
  return a&&!a.resolved?a:null
}
export function flagDrawing(e,p,from){
  if(!adviceTypes[from]||!(p.checked&1)||p.checked&16||p.checked&(1<<from)||adviceFor(e,p))return e
  if(from>1&&(!(p.checked&2)||p.source!==0||from===3&&!hasCell(p)))return e
  const notes=e.designNotes||[]
  const note={from,model:p.model,job:p.job,pilot:p.pilot,checked:p.checked,tag:revisionTag(p),id:'DF-'+String(notes.length+1).padStart(3,'0')}
  return {...e,designNotes:[note,...notes]}
}
export function answerAdvice(e,id,answer){
  if(!id)return e
  return {...e,designNotes:e.designNotes.map(a=>a.id===id?{...a,resolved:answer}:a)}
}
