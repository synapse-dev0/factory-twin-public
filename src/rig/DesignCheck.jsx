import {revisionTag,techText,technicalFields} from './designPolicy'
import React from 'react'
import {IconArrowRight,IconCheck,IconAlertTriangle} from '@tabler/icons-react'
import {parameters} from './partParameters'
import {done} from './engineeringProjects'
import {platePitch} from './plateAnnotations.js'
import {supplyMeasure} from './supplyMeasure'
import './designCheck.css'

// The engineering record owns the geometry. The drawing's local coordinates
// have opposite Y directions for rig sheets and excavator profiles.
export function PlateView({r,tr,bores}){
  const {L,W,holes,outline}=r
  const scale=Math.min(215/L,114/W),width=L*scale,height=W*scale
  const x=146-width/2,y=85-height/2
  const px=u=>x+u*scale,py=v=>y+(r.model?W-v:v)*scale
  const gold='#ffd08a',ice='#8ce8ee',dim=bores?'#829fae':gold
  const label=tr(r.row.label)+' · '+r.row.id+' · '+[L,W,r.thick].join(' × ')+' mm'
  return <svg className="rdDrawing" viewBox="0 0 424 168" role="img" aria-label={label}>
    <defs>
      <pattern id="rdPaper" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" fill="none" stroke="#8fd9ec" opacity=".11"/></pattern>
    </defs>
    <rect width="424" height="168" fill="url(#rdPaper)"/>
    <polygon points={outline.map(([u,v])=>px(u)+','+py(v)).join(' ')} fill="#255267" stroke={ice} strokeWidth="1.4"/>
    <g stroke={dim} fill="none" strokeWidth=".85">
      <path d={`M${x} ${y-4}V13 M${x+width} ${y-4}V13 M${x} 18h${width} M${x-3} ${y}h-17 M${x-3} ${y+height}h-17 M${x-15} ${y}v${height}`}/>
      <path fill={dim} d={`M${x} 18l6 -2v4z M${x+width} 18l-6 -2v4z M${x-15} ${y}l-2 6h4z M${x-15} ${y+height}l-2 -6h4z`}/>
    </g>
    <g textAnchor="middle" fill={dim} fontSize="12">
      <text x="146" y="21.5" stroke="#0a202b" strokeWidth="6" paintOrder="stroke">{L}</text>
      <text transform={`translate(${x-11} 85) rotate(-90)`} stroke="#0a202b" strokeWidth="6" paintOrder="stroke">{W}</text>
    </g>
    {holes.map(([u,v,rad],i)=>{
      const a=px(u),b=py(v),size=rad*scale,color=bores?gold:ice
      return <g key={i}>
        <circle cx={a} cy={b} r={size} fill="#071922" stroke={color} strokeWidth={bores?2:1.3}/>
        <path d={`M${a-size-4} ${b}h${size*2+8} M${a} ${b-size-4}v${size*2+8}`} stroke={color} strokeWidth=".75" strokeDasharray="4 2"/>
        {bores&&<text x={a+size+2} y={b-size-2} fontSize="11" stroke="#0c2630" strokeWidth="3" paintOrder="stroke" fill={gold}>{i+1}</text>}
      </g>
    })}
    <path d="M274 12V156" stroke="#6a9eae" strokeOpacity=".42" strokeDasharray="4 3"/>
    <g fontSize="12" fill="#b9d4df">
      <text x="291" y="29">{tr(bores?'孔径与孔位|Bores & centers':'板厚与材质|Stock')}</text>
      {bores?holes.slice(0,3).map(([u,v,rad],i)=><g key={i}>
        <text x="291" y={51+i*38} fill={gold}>{i+1}　Ø{rad*2}</text>
        <text x="291" y={67+i*38} fill="#e1f2f5" fontSize="11">X {u}　Y {v}</text>
      </g>):<>
        <text x="291" y="52" fill={gold} fontSize="16">{r.thick} mm</text>
        <text x="291" y="73" fill="#f0fafb">{r.row.material}</text>
        <text x="291" y="105">{tr('单件理论质量|Unit mass')}</text>
        <text x="291" y="128" fill="#f0fafb" fontSize="15">{r.weight.toFixed(1)} kg</text>
      </>}
    </g>
    <text x="13" y="158" fill="#96b6c7" fontSize="10">mm</text>
  </svg>
}

function Choices({labels,selected,setChoice,tr}){
  return <div className="rdInspectOptions">{labels.map((name,i)=>
    <button key={name} aria-pressed={i===selected} onClick={()=>setChoice(i)}>{tr(name)}</button>)}</div>
}
function DrawingCheck({r,tr,option,pick}){
  const {part,row,holes}=r
  const spec=parameters(part)
  const diameters=holes.map(h=>h[2]*2)
  const size=diameters.length>1&&new Set(diameters).size===1?
    diameters.length+' × Ø'+diameters[0]:diameters.map(d=>'Ø'+d).join(' / ')
  const pitch=platePitch(holes)
  return <>
    {row?<>
      <Choices labels={['外形与板厚|Profile & stock','孔径与孔位|Bores & centers']} selected={option} setChoice={pick} tr={tr}/>
      <PlateView {...{r,tr}} bores={option===1}/>
      <div className="rdCheckNote">{option===1?
        tr(r.model?'坐标原点在图纸左下角，向右、向上为正。|Origin at lower left. Positive right and up.':'坐标原点在图纸左上角，向右、向下为正。|Origin at upper left. Positive right and down.'):
        tr('孔径|Bores')+' '+size+' mm'+(pitch?'　·　'+tr('孔中心距|Center distance')+' '+pitch+' mm':'')}</div>
      {option===1&&holes.length>3&&holes.slice(3).map(([u,v,rad],i)=><div key={i} className="rdCheckNote">{i+4}　Ø{rad*2}　X {u}　Y {v}</div>)}
    </>:<div className="rdMachined">
      <div>{tr(spec.kind)} <strong>{part.material}</strong></div>
      {spec.fields.map(({name,unit},i)=><div key={i}>{tr(name)} <strong>{spec.original[i]} {unit}</strong></div>)}
    </div>}
  </>
}

// The comparison is illustrative. Both offers use the current BOM. A single
// differing interface or performance parameter makes the discrepancy legible.
export function purchasingRows(r,tr,engineering){
  const {part}=r
  const {book,label,design,other}=supplyMeasure(r,engineering)
  const byId=id=>book.find(row=>row.id===id)
  const dimension=[tr(label),design,other]
  const report=[tr('随货资料|Documents'),tr('出厂试验报告|Test report')]
  if(!part&&r.index===7)return [
    dimension,
    [tr('液压马达|Motors'),byId('DH-08').qty+tr(' 台| units')],
    [tr('回转功能|Rotation'),tr('正反转调速|Variable, reversible')],report
  ]
  if(!part&&r.index===8)return [
    dimension,
    [tr('钻斗筒体外径|Bucket OD'),'Ø'+byId('KB-07').dims[0]+' mm'],
    [tr('截齿数量|Picks'),byId('KB-11').qty+tr(' 件| pcs')],
    [tr('随货资料|Documents'),tr('接口尺寸检验单|Interface report')]
  ]
  const spec=parameters(part)
  const rows=spec.fields.map(({name,unit},i)=>{
    if(!i)return dimension
    const value=spec.original[i],suffix=unit?' '+unit:''
    return [tr(name),value+suffix]
  })
  if(/马达/.test(part.label))for(const [i,[label,options]] of technicalFields(part).entries()){
    rows.push([tr(label),tr(options[r.p.tech?.[i]||0])])
  }
  if(part.id==='EX-S-UP07')rows.push([tr('回转功能|Rotation'),tr('双向回转|Reversible')])
  if(part.id==='EX-M-TR16')rows.push([tr('行走功能|Travel'),tr('高低速切换|Two speeds')])
  rows.push([tr('每台用量|Per machine'),part.qty+tr(' 件| pcs')])
  rows.push(/马达/.test(part.label)?report:[tr('随货资料|Documents'),tr('合格证与检验单|Certificate & report')])
  return rows
}

function OfferCheck({rows,tr,option,pick,match,sent}){
  return <>
    {sent?<span>{tr('已确认供货规格 A|Offer A approved')}</span>:
      <Choices labels={['供货规格 A|Offer A','供货规格 B|Offer B']} selected={option} setChoice={pick} tr={tr}/>}
    <table className="rdOffer">
      <thead><tr><th>{tr('核对项|Item')}</th><th>{tr('设计要求|Required')}</th><th>{tr('供货规格|Offered')}</th></tr></thead>
      <tbody>{rows.map(([label,target,other])=>{
        const actual=option&&other?other:target,ok=target===actual
        return <tr key={label} className={ok?'':'mismatch'}>
          <th>{label}</th><td>{target}</td><td>{actual}{ok?<IconCheck/>:<IconAlertTriangle/>}</td>
        </tr>
      })}</tbody>
    </table>
    <div role="status" className={'rdCheckNote'+(match?'':' conflict')}>{match?
      tr('供货规格符合设计要求，可提交项目管理部组织联合评审。|Offer meets the design requirements. Submit it to Project Management for joint review.'):
      rows.find(row=>row[2]&&row[2]!==row[1])[0]+tr('与设计要求不符，请切换供货规格。| differs from the requirement. Switch offers.')}</div>
  </>
}
export function DesignCheck({ctx,r,issue,goNext}){
  const {tr,s,set}=ctx
  const supply=r.source===2,option=s.lab.review?.option||0
  const pick=i=>set(d=>({lab:{...d.lab,review:{model:r.model,job:r.p.job,option:i}}}))
  const rows=supply?purchasingRows(r,tr,ctx.engineering):[]
  const match=!supply||rows.every(([,target,other])=>!option||!other||other===target)
  const sent=done(r.p,0)
  const before=r.base&&parameters(r.base),after=r.part&&parameters(r.part)
  const label=tr(supply?'确认外购要求并提交联合评审|Confirm specifications and submit for joint review':r.row?'确认图纸并签发至工艺工装部|Approve drawing and send to Process':'确认尺寸并签发至工艺工装部|Approve dimensions and send to Process')
  return <div className="rdInspect" id="rdActiveCheck">
    <div className="rdInspectMeta">
      <span>{tr(r.product)}　·　{tr(supply?'外购要求|Supply spec':'图纸版本|Drawing')} {revisionTag(r.p)}{r.part&&!supply&&'　·　'+tr('每台|Per machine ')+r.part.qty+tr(' 件| pcs')}</span>
      <small>{tr('模拟数据|Simulation')}</small>
    </div>
    {r.base&&r.p.tech&&!(supply&&/马达/.test(r.base.label))&&<div className="rdRequirement">{techText(r.base,r.p.tech,tr)}</div>}
    {supply?<OfferCheck {...{rows,tr,option,pick,match,sent}}/>:<DrawingCheck {...{r,tr,option,pick}}/>}
    {r.part&&r.base!==r.part&&<div className="rdDeltas">{after.fields.map(({name,unit},i)=>{
      const a=before.original[i],b=after.original[i]
      return a!==b&&<span key={name}>{tr(name)} {a} → {b} {unit}</span>
    })}</div>}
    {sent?<button className="rdIssue" onClick={goNext}>{tr('已签发 · 查看评审进度|Issued · Review progress')}<IconArrowRight/></button>:
      <button className="rdIssue" disabled={!match} onClick={()=>match&&issue()}>{label}<IconArrowRight/></button>}
  </div>
}
