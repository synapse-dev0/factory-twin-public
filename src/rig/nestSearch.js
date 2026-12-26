import {findSpace,problem,place,profileStats} from './blankPlan.js'
import {mixedLayout} from './mixedCut.js'
import {ncLayout} from './ncPlan.js'

// Rank feasible proposals on the same stock and demand. Keep stock, grain,
// order splitting, NC settings and hard clearances unchanged.
const stripArea=l=>l.boards.reduce((v,b)=>v+b.remnant[0]*b.remnant[1],0)
const compare=(a,b)=>a.boards.length-b.boards.length||stripArea(b)-stripArea(a)||a.travel-b.travel
const positions=l=>JSON.stringify(l.boards.map(b=>b.items.map(a=>[a.i,a.x,a.y,a.angle])))
export function compareNests(layout,r){
  const {batch,cfg}=layout
  // Capture only distinct, complete placements that the actual solver visits.
  // Run this observer only during an explicit automatic search.
  const candidates=new Map()
  function recordLayout(pages){
    if(pages.length>layout.stock.qty)return
    const key=JSON.stringify(pages.map(items=>items.map(a=>[a.i,a.x,a.y,a.angle])))
    if(candidates.has(key))return
    const net=pages.flat().reduce((sum,a)=>sum+profileStats(a.row).net,0)
    candidates.set(key,{pages,qty:pages.length,yield:net*100/(layout.w*layout.h*pages.length)})
  }
  const options=[false,true].map(compact=>{
    const settings={...cfg,compact,moves:{}}
    return batch?mixedLayout(batch,settings,compact?recordLayout:null):ncLayout({...r,p:{...r.p,nc:settings}})
  })
  const runs=[...options,layout]
  const feasible=runs.filter(l=>l.valid)
  const best=feasible.sort(compare)[0]
  if(!best)return {error:options[1].issues[0]?.error||layout.issues[0]?.error}
  const winner=runs.indexOf(best)
  const history=runs.map((l,i)=>({
    pages:l.boards.map(b=>b.items),
    settings:l.cfg,mode:i,qty:l.boards.length,yield:l.yield,strip:stripArea(l),travel:l.travel,valid:l.valid
  }))
  const keys=runs.map(positions)
  const same=layout.valid&&keys[2]===keys[winner]
  // Keep all three history entries for single-drawing playback. For an order
  // comparison, rank each distinct checked layout once and mark the current one.
  const choices=[]
  for(const item of history){
    if(!item.valid)continue
    const twin=choices.find(other=>keys[other.mode]===keys[item.mode])
    if(twin)continue
    choices.push({...item,current:layout.valid&&keys[item.mode]===keys[2]})
  }
  const trials=candidates.size>1?[...candidates.values()]:[]
  return {history,winner,trials,choices,settings:best.cfg,same,best}
}
export function searchNest(layout,r){
  const result=compareNests(layout,r)
  if(result.error)return result
  const {history,winner,trials,same,best}=result
  // Replay the solver on each prefix of the winning permutation. Collect the
  // actual candidate poses (including rejected ones), not random coordinates.
  const {w,h,edge,gap}=best
  const frames=[]
  let checked=0,count=0
  for(const b of best.boards){
    const fixed=[]
    let net=0
    for(const a of b.items){
      const alternatives=[]
      const record=(pose,error)=>{
        checked++
        if(pose.x+pose.w>w||pose.y+pose.h>h)return
        if(pose.x===a.x&&pose.y===a.y&&pose.angle===a.angle)return
        alternatives.push({pose,error})
      }
      findSpace(a.row,a.i,fixed,w,h,edge,gap,best.cfg,record)
      // The far stock corner is another feasible datum for an isolated
      // piece. Check its fit rather than implying a rotation is always legal.
      const opposite=place(a.row,a.i,w-edge-a.w,h-edge-a.h,(a.angle+180)%360)
      record(opposite,problem(opposite,fixed,w,h,edge,gap))
      const checks=alternatives.filter(v=>v.error)
      const swaps=alternatives.filter(v=>!v.error)
      const trial=[swaps.at(-1),checks.at(-1),swaps.length>1&&swaps[0]].filter(Boolean)
      const step=(pose,error,settled)=>{
        frames.push({board:b.n,fixed:fixed.slice(),part:a,pose,error,settled,checked,count,net})
      }
      for(const v of trial)step(v.pose,v.error,false)
      count++
      net+=profileStats(a.row).net
      step(a,'',true)
      fixed.push(a)
    }
  }
  return {history,winner,trials,frames,count,settings:best.cfg,same,w,h,edge,gap,
    duration:Math.min(14000,Math.max(3200,frames.length*360))}
}
// Each SVG moves a rigid local profile; holes rotate around the same centre.
export function nestMoment(search,u){
  const {frames}=search
  const position=Math.max(0,Math.min(u,1))*frames.length
  const index=Math.min(frames.length-1,Math.floor(position))
  const current=frames[index],prev=frames[index-1]
  const t=Math.min(1,(position-index)/.68)
  const v=t*t*(3-2*t)
  const a=current.pose
  const before=prev?.part===current.part?prev.pose:a
  const mix=(m,n)=>m+(n-m)*v
  const angle=before.angle+(((a.angle-before.angle+540)%360)-180)*v
  return {...current,index,x:mix(before.x+before.w/2,a.x+a.w/2),y:mix(before.y+before.h/2,a.y+a.h/2),angle,
    arrived:t>=1||before===a,fade:before===a?.45+.55*v:1}
}
