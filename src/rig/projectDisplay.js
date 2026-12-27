import {reviewOrders} from './orderMonitors'
import {programs,life,recordOf,schedule} from './projectPlan'

// Repaint the physical review-room display only when the selected project,
// language or its schedule changes. It shares its dates with the workbench.
export function projectDisplay(map){
  let previous
  return state=>{
    if(state.batch&&state.orderPlan&&state.section===4){
      if(previous?.order===state.orderPlan&&previous.model===state.model&&previous.rows===state.rows&&previous.en===state.en)return
      previous={order:state.orderPlan,model:state.model,rows:state.rows,en:state.en}
      return reviewOrders(map,state)
    }
    const i=state.pmModel??2,r=recordOf({programs:state.pmPrograms},i)
    if(previous?.i===i&&previous.r===r&&previous.en===state.en)return
    previous={i,r,en:state.en}
    const tr=t=>t.split('|')[state.en?1:0],p=schedule(i,r),info=programs[i]
    const g=map.image.getContext('2d')
    const text=(t,x,y,size,color='#d6e6ee',w=1000)=>{
      g.font='500 '+size+'px sans-serif';g.fillStyle=color;g.fillText(t,x,y,w)
    }
    g.fillStyle='#0a1824';g.fillRect(0,0,1280,576)
    g.fillStyle='#152f40';g.fillRect(0,0,1280,96)
    text(tr(info.name),40,64,43,'#e3f4ff',500)
    text(info.id+'   /   R'+r.revision,578,62,29,'#a7c9d9')
    const mint='#68e6cd',gold='#ffc178'
    text(tr(life[r.phase]),994,62,32,mint,260)
    text(tr(info.subject)+'   ·   '+info.doc,40,151,30,'#a3bfcd',586)
    text(tr('目标|Due')+'  D+'+p.due,714,151,29,mint)
    text(tr('预计|Forecast')+'  D+'+p.finish,991,151,31,p.late>0?gold:mint)
    const dx=840/Math.max(18,p.finish+1,p.due+1)
    for(let i=0;i<=840/dx;i++){
      g.fillStyle=i===p.due?mint:'#284353'
      g.fillRect(380+i*dx,182,i===p.due?3:1,309)
    }
    p.rows.forEach((row,j)=>{
      const y=182+(j+.5)*309/p.rows.length
      text(tr(row.dept),40,y+10,26,'#b5d0df',157)
      text(tr(row.label),218,y+10,26,'#eff8fe',143)
      g.fillStyle=r.evidence.includes(row.id)?mint:row.critical?gold:'#569fae'
      g.fillRect(380+row.start*dx,y-11,dx*row.duration,22)
    })
    const next=p.rows.find(row=>p.missing.includes(row.id)&&row.critical)||p.rows.find(row=>p.missing.includes(row.id))
    const issue=r.blocked||r.phase==='failed'||r.cycleRisk
    text(tr(r.problem||(issue?'试制风险 · 复核验收条件|Pilot risk · Review criteria':next?.label||life[r.phase])),40,548,27,issue?gold:mint,480)
    text(tr('工程验证|Checks')+'   '+r.evidence.length+' / '+p.required.length,561,548,25)
    text(tr('试制放行|Pilot release')+'   D+'+p.handoff,891,548,25)
    map.needsUpdate=true
  }
}
