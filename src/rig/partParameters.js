// The selectable sizes are local simulation ranges, not supplier tolerances.
import {sourced,standard} from './partBook.js'
const OD='外径|Outside diameter',ID='内径|Bore',L='长度|Length',W='宽度|Width',H='高度|Height',T='厚度|Thickness'
export const teethOf=row=>row.teeth??({'TR-04':72,'TR-07':14,'DH-04':48}[row.id]||0)
const purchased=row=>row.process===sourced||row.process===standard
export const flatStock=row=>row.shape==='sheet'||(row.shape==='profile'&&row.bores?.length>0)
export const drawingSource=row=>flatStock(row)?0:purchased(row)?2:3
function family(row){
  const {shape,label:name,dims}=row
  if(flatStock(row))return ['异形板件|Plate','板长|Plate length','板宽|Plate width','板厚|Thickness']
  if(shape==='profile'){
    if(name.includes('斗齿'))return ['斗齿|Tooth','齿长|Tooth length','齿高|Tooth height','齿宽|Tooth width']
    return ['曲面结构件|Formed part','截面深度|Depth','截面高度|Height','作业宽度|Working width']
  }
  if(shape==='hose')return ['软管总成|Hose','软管外径|Hose OD','水平跨度|Horizontal span','垂直跨度|Vertical span']
  if(shape==='rope')return ['钢丝绳|Rope','绳径|Rope diameter','绳长|Rope length']
  if(shape==='box'){
    if(name.includes('风挡'))return ['风挡玻璃|Windscreen','玻璃厚度|Glazing thickness',H,W]
    if(name.includes('玻璃'))return ['车门玻璃|Door glass',W,H,'玻璃厚度|Glazing thickness']
    if(/滑条|键条|纵梁|导轨/.test(name))return ['导向件|Guide',T,'有效长度|Guide length',W]
    if(/切削刃|铲刃/.test(name))return ['刃板|Edge','刃深|Depth','刃厚|Thickness','刃宽|Width']
    if(/板|踏板|检修盖|顶棚/.test(name)&&dims[1]===Math.min(...dims))return ['板状件|Panel',L,T,W]
    if(/配重/.test(name))return ['配重块|Counterweight','纵深|Depth',H,W]
    if(/立柱/.test(name))return ['立柱|Pillar','截面长度|Section length','柱高|Post height','截面宽度|Section width']
    if(/灯|格栅|机罩/.test(name))return ['外覆盖件|Enclosure','外形长度|Overall length',H,'外形宽度|Overall width']
    return ['结构件|Structure',L,H,W]
  }
  if(shape==='hex'||row.sides===6){
    return dims[2]?['螺母|Nut','对角尺寸|Across corners','螺母高度|Nut height','孔径|Bore']:
      ['紧固件|Fastener',shape==='hex'?'头部对角|Head across corners':'外接直径|Envelope diameter','总长|Overall length']
  }
  if(/马达/.test(name))return ['马达|Motor','壳体外径|Housing OD','安装长度|Mount length']
  if(/齿圈/.test(name))return ['齿圈|Gear ring','齿顶圆直径|Tip diameter','齿宽|Face width',ID]
  if(/轮/.test(name)&&dims[2])return ['轮系|Wheel','轮缘外径|Rim diameter','轮宽|Wheel width','轴孔直径|Axle bore']
  if(/缸筒/.test(name))return ['液压缸筒|Barrel','筒体外径|Barrel OD','筒长|Barrel length','缸径|Cylinder bore']
  if(/管|钻杆|接头/.test(name))return ['管件|Tube',OD,L,ID]
  if(/轴承|回转[内外]圈/.test(name))return ['轴承件|Bearing',OD,'轴向宽度|Axial width',ID]
  if(/套|耳环/.test(name))return ['轴套|Bushing',OD,'套长|Sleeve length',ID]
  if(/密封|防尘|垫|挡圈|箍|环/.test(name))return ['环形件|Annulus',OD,'轴向厚度|Axial thickness',ID]
  if(/盖|挡板|底板/.test(name))return ['端板|End plate',OD,T,'中心孔径|Central bore']
  if(/销/.test(name))return ['销轴|Pin','销径|Pin diameter','销长|Pin length']
  if(/轴/.test(name))return ['轴类|Shaft','轴径|Shaft diameter','轴长|Shaft length']
  if(dims[2])return ['筒体|Shell',OD,'轴向长度|Axial length',ID]
  return ['杆件|Rod','杆径|Rod diameter','杆长|Rod length']
}
export function parameters(row){
  const [kind,...names]=family(row)
  const holes=row.bores||row.holes||[]
  const original=[...row.dims,...holes.map(p=>2*p[2])]
  const fields=original.map((n,i)=>{
    const j=i-row.dims.length+1
    const name=j>0?'孔径 '+j+'|Bore '+j:names[i]
    const step=n>=2000?50:n>=500?10:n>=100?5:1
    const range=Math.max(2,Math.floor(n*.2))
    return {name,step,min:Math.max(1,n-range),max:n+range,unit:'mm'}
  })
  const teeth=teethOf(row)
  if(teeth){
    original.push(teeth)
    const delta=Math.round(teeth*.2)
    fields.push({name:'齿数|Teeth',min:teeth-delta,max:teeth+delta,step:1,unit:''})
  }
  if(row.shape==='sheet'){
    const offset=row.holes[0][0]
    original.push(offset)
    fields.push({name:'近端孔心距|Near hole offset',min:Math.max(1,Math.floor(offset*.7)),max:Math.ceil(offset*1.3),step:5,unit:'mm'})
  }
  return {kind,original,fields,stock:flatStock(row),selection:purchased(row)&&!flatStock(row)}
}
const round=n=>Math.round(n*100)/100
export function sizeText(row){
  const {shape,dims}=row,[a,b,c]=dims
  if(['sheet','box','profile'].includes(shape))return dims.join(' × ')
  if(shape==='hose')return 'Ø'+a+' · '+b+' × '+c
  if(shape==='hex')return '⬡ '+a+' × '+b+(c?' / Ø'+c:'')
  return 'Ø'+a+(c?' / Ø'+c:'')+' × '+b
}
export function revisePart(base,values){
  const dims=values.slice(0,base.dims.length)
  const result={...base,dims}
  if(teethOf(base))result.teeth=values[3]
  result.size=sizeText(result)
  if(base.outline||base.points){
    const xy=([x,y])=>[round(x*dims[0]/base.dims[0]),round(y*dims[1]/base.dims[1])]
    const poly=base.outline?'outline':'points',holes=base.outline?'holes':'bores'
    result[poly]=base[poly].map(xy)
    result[holes]=base[holes].map((h,j)=>[...xy(h),values[3+j]/2])
    if(base.shape==='sheet')result.holes[0][0]=values.at(-1)
  }
  if(base.path)result.path=base.path.map(([x,y,z])=>[x*dims[1]/base.dims[1],y*dims[2]/base.dims[2],z])
  return result
}
function edgeDistance([x,y],[a,b],[c,d]){
  const dx=c-a,dy=d-b
  const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)))
  return Math.hypot(x-a-t*dx,y-b-t*dy)
}
export function validateSpec(row,fields,values){
  if(values.length!==fields.length)return '请补全参数|Enter all dimensions'
  for(const [i,{min,max,name,unit}] of fields.entries()){
    const n=values[i]
    if(!Number.isInteger(n)||n<min||n>max){
      const [cn,en]=name.split('|')
      return cn+'需为 '+min+'–'+max+unit+' 的整数|'+en+' must be a whole number from '+min+' to '+max+' '+unit
    }
  }
  const [a,,c]=values
  if(c&&['shaft','ring','hex'].includes(row.shape)){
    const factor=row.shape==='hex'?Math.sqrt(3)/2:row.label.includes('齿圈')?.9:row.label.includes('驱动轮')?.86:1
    if(c>=a*factor)return factor===1?'内径必须小于外径|Bore must be smaller than OD':'内孔超出有效截面，请减小孔径|Reduce the bore to fit the cross section'
  }
  if(teethOf(row)){
    const root=a*(.5-Math.min(.07,1.7/values[3]))
    const wall={'TR-04':180,'TR-07':158,'DH-04':56}[row.id]
    if(root-c/2<wall)return '齿根与内孔之间空间不足，请调整直径或齿数|Allow more space between the root and bore'
  }
  if(flatStock(row)){
    const test=revisePart(row,values),points=test.outline||test.points,holes=test.holes||test.bores
    for(const [i,h] of holes.entries()){
      if(points.some((p,j)=>edgeDistance(h,p,points[(j+1)%points.length])<=h[2]))
        return '孔位超出板件边缘，请减小孔径或增大板面|Reduce bore size or enlarge the plate'
      if(holes.slice(0,i).some(([x,y,r])=>Math.hypot(h[0]-x,h[1]-y)<=r+h[2]))
        return '孔位重叠，请减小孔径|Overlapping bores. Reduce their diameter'
    }
  }
  return ''
}
