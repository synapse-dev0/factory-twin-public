// Read-only views of the existing solver. Only fully validated mixed layouts
// are eligible for adoption. A different demand set gets its own comparison.
import {edge,compareYield,solve,validate,netM2,areaM2,form,serial,gap,commonEdge,toolOrder,extraStock,shortStock,stockOf,heightOf,stockHeight} from './plateNesting.js'

// Use one actual drawing on a virtual coupon. These coordinates never enter
// the batch's stock ledger, yield calculation, layout or release.
export function trialCoupon(model,variant){
  const i=model,k=i<3?variant:0,side=i<3?0:variant
  const part={i,k,side,angle:0}
  const {w,h}=form(part)
  const stockH=Math.max(42,h+edge*2),stock=Math.max(1.5*stockH,w+edge*2)
  return [{...part,x:(stock-w)/2,y:(stockH-h)/2,stock,stockH}]
}

export function studyGroups(plan,dedicated){
  const groups=compareYield(plan,dedicated)
  for(const group of groups){
    const {fill}=group
    const mixed=r=>group.items.find(v=>!v.separate&&!v.baseline&&v.rules===r)
    for(let rules=0;rules<(fill&toolOrder?8:4);rules++){
      const active=fill===plan.fill&&rules===(plan.rules||0)
      const result=active?plan:solve(plan.width,dedicated,false,fill,rules)
      let item=mixed(rules)
      if(!item){
        const rows=result.best,area=areaM2(rows,plan.width)
        if(!validate(rows,{width:plan.width,fill,rules,dedicated}).ok)continue
        item={rules,rows,area,rate:100*netM2(rows)/area,separate:false,baseline:false}
        group.items.push(item)
      }
      item.base=result.base
      item.alternatives=result.alternatives
    }
  }
  return groups
}
export const mixedOnly=s=>!s.separate&&!s.baseline
export function suggested(data){
  // Prefer fewer process changes for equal material use.
  const bits=s=>s.rules.toString(2).replaceAll('0','').length
  return data.items.filter(mixedOnly).sort((a,b)=>a.area-b.area||bits(a)-bits(b)||a.rules-b.rules)[0]
}
export function inventory(rows,width,fill){
  const stock=[{id:'M',w:width,h:stockHeight,qty:Infinity}]
  if(fill)for(const w of shortStock)if(w<width)stock.push({id:'L'+w,w,h:stockHeight,qty:1})
  stock.push(...extraStock(width).map(s=>({...s,extra:true})))
  return stock.map(s=>({...s,used:rows.filter(r=>stockOf(r,width)===s.w&&heightOf(r)===s.h).length}))
}
export function processExamples(rows,bit){
  return rows.flatMap((row,n)=>row.flatMap(p=>{
    const link=bit===commonEdge?(!p.side?p.share:null):p.host
    if(link==null)return []
    const q=row.find(a=>serial(a)===link)
    return q?[{n,part:p,mate:q,actual:true}]:[]
  }))
}
// If the chosen layout contains no such operation, show an isolated fit
// check on real drawings. Never count this illustration as a cut.
export function fitCheck(rows,bit){
  const all=rows.flat()
  if(bit===commonEdge){
    const part=all.find(p=>p.i<3&&p.k>=2&&!p.side)
    const mate=part&&all.find(p=>p.i===part.i&&p.k===part.k&&p.side)
    return mate?{part,mate}:null
  }
  const mate=all.find(p=>p.i===5&&p.side===1)||all.find(p=>p.i===3&&p.side===0)
  if(!mate)return null
  const part=all.find(p=>p.i===6&&form(p).radius+gap<=form(mate).holes[0][2])
  return {mate,part}
}
export function addRecord(run,value){
  const point=[value.alternatives,+value.rate(value.rows),+value.rate(value.best)]
  const trace=run.trace||[]
  return {...run,value,trace:[...(trace.at(-1)?.[0]===point[0]?trace.slice(0,-1):trace),point]}
}
