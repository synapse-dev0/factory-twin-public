import {mixedLayout} from './mixedCut.js'

// Only compare the same demand and stock. A blank becomes available after
// its sheet is reported. The kit here covers this batch's lines by product.
export function productionScore(plan,window=20){
  let seconds=0
  const done=new Map(),kits=new Map(),lines=plan.batch.lines
  const firstDue=Math.min(...lines.map(l=>l.due))
  const rush=lines.filter(l=>l.due===firstDue||l.repair||l.unit===4)
  for(const board of plan.boards){
    // Illustrative inter-sheet exchange, separate from torch-on program time.
    seconds+=board.seconds+(board.n?90:0)
    for(const a of board.items){
      done.set(a.line.unit,seconds)
      kits.set(a.line.file.model,seconds)
    }
  }
  const ready=values=>values.filter(t=>t<=window*60).length
  const urgent=rush.map(l=>done.get(l.unit))
  return {seconds,ready:ready(urgent),rush:rush.length,kits:ready([...kits.values()]),families:kits.size,
    dueTime:Math.max(...urgent),firstKit:Math.min(...kits.values()),minutes:Math.ceil(seconds/60),
    area:plan.w*plan.h*plan.boards.length/1e6}
}
export const goals=['节材优先|Yield','交付优先|Due date','优先备齐|Kits','效率优先|Speed']
export function rankProduction(layout,comparison,goal=0,window=20){
  const choices=comparison.choices?.map(v=>{
    // Respect the original placement solver. Only choose the traversal and
    // rank complete checked layouts. Never reorder a manual first part silently.
    const cfg={...v.settings}
    if(goal===1||goal===2){
      cfg.priority=goal===1?'due':'kit'
      cfg.order=0
    }else if(goal===3){cfg.priority=null;cfg.order=2}
    const plan=mixedLayout(layout.batch,cfg)
    if(!plan.valid)return null
    const stats=productionScore(plan,window)
    return {...v,settings:cfg,stats,travel:plan.travel}
  }).filter(Boolean)||[]
  const rank=v=>{
    const s=v.stats
    return [[s.area,-v.strip,v.travel],[-s.ready,s.dueTime,s.area],[-s.kits,s.firstKit,s.area],[s.seconds,v.travel,s.area]][goal]
  }
  const best=choices.slice().sort((a,b)=>{
    const x=rank(a),y=rank(b)
    for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i]
    return 0
  })[0]
  return {...comparison,choices,winner:best?.mode,error:comparison.error||(!best?'请调整排版条件|Adjust layout constraints':null)}
}
