import {IconX,IconDownload,IconCheck,IconArrowRight} from '@tabler/icons-react'
import {useLanguage} from './language'
import {stock,netArea,netYield,solve,csv,reserve,pathLengths} from './nesting'
import {bores} from './profiles'
import {components,systems} from './product'

export function rationale(plan,step,zh,straightFits){
  if(step===2&&!straightFits)return zh?'顺排超出板边，改用轮廓套排以容纳全部 6 件。':'Straight rows overflow. Contour fitting keeps all six parts on the sheet.'
  if(step===3&&!straightFits)return zh?'将 B 侧板转向后放入 A 的凹口，缩短每行占用长度。':'Turn B into the recess in A to shorten each row.'
  const {gap,margin,strip,turns}=plan
  const gain=plan.row.reduce((s,p)=>s+p.gain,0)
  return (zh?[
    'Q690 · 7400 × 3640 × 16 mm　加强板、侧板、连接板各 2 件',
    '四边留 '+margin+' mm，轮廓间留 '+gap+' mm，预留切缝与工艺间隔。',
    '按外包框顺排两行，比较 48 种顺序与朝向组合。',
    turns?'B 侧板转 180° 嵌入 A 的缺口，C 左移 '+gain+' mm。':'保持原方向，按外包框排列，避免零件转向。',
    '右侧整幅余料 '+strip+' × 3640 mm　·　净利用率 '+netYield.toFixed(1)+'%'
  ]:[
    'Q690 · 7400 × 3640 × 16 mm · Two each of A, B and C',
    'Reserve '+margin+' mm at the edges and '+gap+' mm between profiles, including kerf.',
    'Start with two straight rows, then compare 48 orders and orientations.',
    turns?'Turn B 180° into the notch of A. Shift C left by '+gain+' mm.':'Keep the original orientation and separate bounding boxes.',
    'Full-width strip '+strip+' × 3640 mm · Net yield '+netYield.toFixed(1)+'%'
  ])[step]
}

function diagramPath(p){
  const sign=p.angle?-1000:1000
  return 'M'+p.points.join('L')+'Z'+bores[p.type].map(([x,y,r])=>{
    const a=r*1000
    return 'M'+(p.ox+x*sign-a)+' '+(p.oy+y*sign)+'a'+a+' '+a+' 0 1 0 '+(2*a)+' 0a'+a+' '+a+' 0 1 0 '+(-2*a)+' 0Z'
  }).join('')
}
function download(plan,zh,need){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv(plan,zh,need)],{type:'text/csv;charset=utf-8'}))
  a.download='Q690-'+plan.kind+'-'+plan.gap+'-'+plan.margin+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export function NestStudy({line,trial,change,close,apply,select:choose,idx}){
  const {zh,t}=useLanguage()
  const {options,kind,need=''}=trial,plan=options[kind],{straight,compact}=options
  const {gap,margin,valid,strip,overflowX,overflowY}=plan
  const gain=compact.strip-straight.strip
  const active=plan.parts[idx],component=components[active.type]
  const adjust=(g,m)=>change({...trial,options:solve(g,m)})
  const invalid=need!==''&&reserve({valid:true,strip:0},need)==null
  function result(p){
    const d=reserve(p,need)
    if(d===null)return zh?'整幅余料':'Full-width strip'
    return <span className={d>=0?'enough':'short'}>{d>=0?(zh?'可用，多出 ':'Spare '):(zh?'还差 ':'Short by ')}{Math.abs(d)} mm</span>
  }
  const fits=valid?(zh?'间距与板边校核通过':'Clearances verified'):
    [(overflowX?(zh?'超长 ':'Over length by ')+overflowX+' mm':''),(overflowY?(zh?'超宽 ':'Over width by ')+overflowY+' mm':'')].filter(Boolean).join(' · ')
  return <section className="nestStudy glass" aria-label={zh?'套料试算':'Nesting study'}>
    <h2>{zh?'套料试算':'Nesting study'}<small>Q690　7400 × 3640 × 16 mm</small>
      <button aria-label={zh?'取消试算':'Discard preview'} onClick={close}><IconX/></button></h2>
    <div className="scroll nestBody">
      <div className="nestInputs">{[[zh?'轮廓间距':'Part gap',gap,[10,15,20,25,30,40,50,75,100,150,200,300],g=>adjust(g,margin)],
      [zh?'板边余量':'Edge margin',margin,[15,20,30,40,50,60,80,100,150,200,300,360],m=>adjust(gap,m)]].map(([title,value,choices,set])=>
        <label key={title}>{title}<select value={value} onChange={e=>set(+e.target.value)}>{choices.map(v=><option key={v} value={v}>{v} mm</option>)}</select></label>)}</div>
      <label className="nestNeed">{zh?'下道工单所需整幅余料宽度':'Next order · required strip width'}
        <input type="number" min="1" max="7400" inputMode="numeric" value={need} placeholder={zh?'选填':'Optional'} aria-invalid={invalid}
        onChange={e=>change({...trial,need:e.target.value})}/> mm</label>
      {invalid&&<small className="nestError">{zh?'请填写 1 至 7400 的整数。':'Enter a whole number from 1 to 7400.'}</small>}
      <div className="nestChoices">{[straight,compact].map((p,i)=><button key={i} className={kind===p.kind?'on':''} aria-pressed={kind===p.kind} onClick={()=>change({...trial,kind:p.kind})}>
        <span>{(zh?['同向顺排','轮廓套排']:['Straight rows','Contour fit'])[i]}</span>
        <b>{p.valid?p.strip+' mm':zh?'越界':'Out of bounds'}</b>
        <small>{result(p)}</small>
      </button>)}</div>
      <p className={valid?'nestOK':'nestError'} role="status">{valid?<><IconCheck/>{fits}<span>{zh?'净利用率 ':'Net yield '}{netYield.toFixed(2)}%</span></>:fits+(zh?'，请减小间距或边距。':' · Reduce gap or margin.')}</p>
      {line}
      <svg className="nestDrawing" viewBox={[-50,-50,7500+overflowX,3740+overflowY].join(' ')} aria-label={zh?'套料平面图':'Sheet layout'}>
        <rect width={stock.length} height={stock.width} fill="#142331" stroke="#95a6b6" strokeWidth="14"/>
        <rect x={margin} y={margin} width={7400-2*margin} height={3640-2*margin} fill="none" stroke="#a5bdcc" strokeWidth="9" strokeDasharray="55 37"/>
        {valid&&strip>0&&<g><rect x={7400-strip} width={strip} height="3640" fill="#32786f" fillOpacity=".64"/>
        {strip>=320&&<text transform={'translate('+(7400-strip/2)+' 1820) rotate(-90)'} fill="#a5f7dc">{strip} mm</text>}</g>}
        {need&&!invalid&&valid&&<line x1={7400-Number(need)} x2={7400-Number(need)} y2="3640" stroke="#aaf9eb" strokeWidth="16" strokeDasharray="38 32"/>}
        {plan.parts.map(p=><g key={p.id} transform={'translate('+p.left+' '+p.top+')'} role="button" tabIndex="0" aria-label={p.id} aria-pressed={p.i===idx} onClick={()=>choose(p.i)} onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(p.i)}}}>
          <path d={diagramPath(p)} fillRule="evenodd" strokeWidth="14"/>
          <text x={p.width/2+(p.type===2?0:p.angle?75:-75)} y={p.height/2+(p.type===2?0:p.angle?287:-287)}>{p.id}</text>
        </g>)}
      </svg>
      <div className="nestPart"><b>{active.id}　{t(component.name)}</b><IconArrowRight/>{t(systems[component.system])}
        <code>X {active.left}　Y {active.top}　{active.angle}°</code></div>
      <small>{zh?'板左上角起算，外包框坐标 (mm)。含孔轮廓长 ':'Box from sheet top left (mm). Contours incl. holes '}{pathLengths[active.type].toFixed(2)} m</small>
      <p className="nestReason">{!compact.valid?(zh?'当前两行排布放不下 6 件，不能应用。':'Six parts do not fit in two rows with these settings.'):
      !compact.turns?(zh?'在当前间距下，旋转零件不能缩短占用长度，保留原方向。':'Rotation saves no length at this gap. Keep the original orientation.'):
      (zh?'每行 A、B、C 各一件。比较 6 种次序和 8 种朝向后，B 旋转 180° 可与 A 的缺口咬合，C 随之左移。':'Each row contains A, B and C. Of 6 orders × 8 orientations, turning B 180° fits the recess in A and brings C to the left.')+
      (straight.valid?(zh?'套排多留 '+gain+' mm 整幅余料，约 '+(gain*stock.width/1e6).toFixed(2)+' m²。':' This preserves an extra '+gain+' mm of full-width stock ('+(gain*stock.width/1e6).toFixed(2)+' m²).'):(zh?'顺排超出板边，套排可容纳全部零件。':' Straight rows overflow. Contour fit holds the order.'))}</p>
      <small>{zh?'净面积扣除 12 个孔后为 '+netArea.toFixed(2)+' m²，换排法不会改变净利用率。右侧余料扣除一道设定间距。只允许 0° / 180°，未校核热变形、引线和夹具。':'After 12 bores the net area is '+netArea.toFixed(2)+' m² in either layout. Strip excludes one gap. Only 0° / 180° allowed. Heat, lead-ins and fixtures are unchecked.'}</small>
    </div>
    <footer><button disabled={!valid||invalid} onClick={()=>download(plan,zh,need)}><IconDownload/>{zh?'清单 CSV':'CSV'}</button>
    <button disabled={!valid||invalid} onClick={()=>apply(false)}>{zh?'应用排版':'Apply'}</button>
    <button disabled={!valid||invalid} onClick={()=>apply(true)}>{zh?'模拟切割':'Simulate cut'} {active.id}<IconArrowRight/></button></footer>
  </section>
}
