// Both the comparison table and the scene read the same revision. Offer B
// varies only one dimension and leaves the design drawing unchanged.
import {supplyDrawings} from './engineeringProjects.js'
import {parameters} from './partParameters.js'

export function supplyMeasure(r,engineering,option=0){
  if(r.source!==2)return null
  const {part}=r
  const book=part?null:supplyDrawings(r,engineering)
  const drawing=part||book.find(p=>p.id===(r.index===7?'DH-03':'KB-01'))
  const field=part?parameters(part).fields[0]:null
  const bore=!part&&r.index===7
  const label=field?.name||(bore?'输出套筒内径|Sleeve bore':'外节钻杆外径|Outer tube OD')
  const nominal=drawing.dims[bore?2:0]
  const alternate=nominal+(!part?10:nominal<50?1:5)
  const actual=option===1?alternate:nominal
  const round=['shaft','rod','ring','hose','rope'].includes(drawing.shape)&&drawing.sides!==6
  const format=n=>(round?'Ø':'')+n+' mm'
  return {label,id:drawing.id,book,round,nominal,actual,delta:actual-nominal,
    design:format(nominal),offer:format(actual),other:format(alternate)}
}
