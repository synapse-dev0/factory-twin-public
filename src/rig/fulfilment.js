import {reserve} from './priority.js'
// A batch has one fixed customer due date. Preserve actual serial identity
// when a blocked unit is bypassed. null means no date within the fit horizon.
export function milestones(days,total,p,teams=p.teams){
  const lag=p.dispatch??1,transit=p.transit??2,due=days.length
  const rows=Array.from({length:total},(_,i)=>{
    const unit=i+1,finish=days.find(d=>d.fitted.includes(unit))?.d??null
    const ship=finish===null?null:finish+lag,receipt=ship===null?null:ship+transit
    return {unit,finish,ship,receipt,onTime:receipt!==null&&receipt<=due}
  })
  const allocation=reserve(rows,due,p.priority,teams)
  for(const day of days){
    const by=key=>rows.filter(r=>r[key]!==null&&r[key]<=day.d).length
    day.express=allocation.counts[day.d-1]
    day.shipped=by('ship')
    day.received=by('receipt')
  }
  const end=days.at(-1)
  const first=rows.find(r=>!r.onTime)
  return {lag,transit,due,rows,allocation,latest:due-lag-transit,first:first?.unit??null,
    shipped:end.shipped,received:end.received,gap:total-end.received,
    yard:end.assembled-end.shipped,road:end.shipped-end.received,shop:total-end.assembled,
    last:rows.every(r=>r.receipt!==null)?Math.max(...rows.map(r=>r.receipt)):null}
}

// Use the same confirmed trips in the shift and the weekly resource budget.
// A pending ticket remains a hold until explicitly acknowledged at line side.
export function withShiftResources(p,o){
  return {...p,fleet:Math.min(4,p.fleet+o.vehicle),teams:Math.min(4,p.teams+o.extra)}
}
