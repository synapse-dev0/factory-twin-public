// Scenario assumptions in CNY, not price quotes. Each participating unit has
// one indivisible reservation. No order is pulled forward past production.
export const limits={budget:68000,slots:10,teamFee:28000,freight:2000,available:1}

export function reserve(rows,due,policy,teams){
  const counts=Array(due).fill(0),units=[]
  if(!policy)return {units,counts,spend:0}
  const {budget,slots,freight,teamFee,baseline,allowRush}=policy
  const fixed=Math.max(0,teams-baseline)*teamFee
  let spend=fixed
  // With one common deadline and equal per-rig charges, take only rigs
  // whose promised status can actually change. Earliest release wins ties.
  const candidates=rows.filter(r=>!r.onTime&&r.finish!=null&&r.finish<due)
    .sort((a,b)=>a.finish-b.finish||a.unit-b.unit)
  const capped=new Set()
  if(allowRush)for(const r of candidates){
    const j=r.finish-1
    if(counts[j]>=slots){capped.add('slots');continue}
    if(spend+freight>budget){capped.add('budget');continue}
    r.standard={ship:r.ship,receipt:r.receipt}
    r.ship=r.finish;r.receipt=r.ship+1;r.onTime=true;r.express=true
    spend+=freight;counts[j]++;units.push(r.unit)
  }
  return {units,counts,spend,fixed,candidates:candidates.length,capped:[...capped],budget,freight}
}

export function serialRanges(units){
  const ids=[...units].sort((a,b)=>a-b)
  const name=n=>'RD-'+String(n).padStart(3,'0')
  const parts=[]
  for(let a=0;a<ids.length;a++){
    let b=a
    while(ids[b+1]===ids[b]+1)b++
    parts.push(name(ids[a])+(b>a?' – '+name(ids[b]):''))
    a=b
  }
  return parts.join('、')||'—'
}
