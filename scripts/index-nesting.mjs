// node scripts/index-nesting.mjs audits the compact pool without changing it.
// The offline rebuild is CPU/memory intensive. Run one beam policy at a time:
// node --max-old-space-size=8192 scripts/index-nesting.mjs --rebuild
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sheetInputs,shortStock,solve,netM2,unit,stockHeight} from '../src/rig/plateNesting.js'
import {createBeam,anneal,prices,policies,value} from '../src/rig/sheetSearch.js'
import pool from '../src/rig/sheetPool.json' with {type:'json'}
const width=600,stock=[...shortStock,width],input=sheetInputs(width)
const {height,limit,gap,edge}=input
const {types,empty,grow}=createBeam(input)
const weights=prices.map((_,i)=>5**i)
const size=128
const compare=(a,b)=>b.price-a.price||a.key-b.key

// Expand only multisets with a surviving predecessor, releasing older levels.
// The winning beam per multiset is the narrowest before annealing, with ties
// going to the cheaper policy. No cross-sheet information is saved.
function rebuild(){
  const candidates=new Map()
  for(const [policy,[,,waste]] of policies.entries()){
    let prior=new Map([[0,[empty]]])
    for(let depth=1;prior.size;depth++){
      const todo=new Set(),next=new Map()
      for(const key of prior.keys()){
        for(const [j,w] of weights.entries()){
          const cap=j===0?2:4
          if(Math.floor(key/w)%5<cap)todo.add(key+w)
        }
      }
      for(const key of todo){
        let payload=0
        for(let j=0;j<weights.length;j++)payload+=types[j][0].mass*(Math.floor(key/weights[j])%5)
        if(payload>limit*height)continue
        const {best,beam}=grow(key,policy,prior)
        if(beam.length)next.set(key,beam)
        if(!best||best.span*height-payload>=waste*height)continue
        const last=candidates.get(key)
        if(!last||best.span<last.span)candidates.set(key,{key,policy,span:best.span,price:Math.round(value(key)*1e6)})
      }
      console.log({policy,depth,fronts:next.size})
      prior=next
    }
  }
  const ranked=[...candidates.values()].sort(compare)
  const result={}
  for(const w of stock){
    const max=w-2*edge+gap,columns=[]
    for(const {key,span,policy} of ranked){
      if(span>max+6)continue
      if(span>max){
        const memo=new Map([[0,[empty]]])
        function reconstruct(k){
          for(const step of weights)if(Math.floor(k/step)%5&&!memo.has(k-step))reconstruct(k-step)
          const {beam,best}=grow(k,policy,memo)
          memo.set(k,beam)
          return best
        }
        if(!anneal(reconstruct(key),key,max,types,input))continue
      }
      columns.push(key*8+policy)
      if(columns.length===size)break
    }
    result[w]=columns
  }
  writeFileSync(new URL('../src/rig/sheetPool.json',import.meta.url),JSON.stringify(result)+'\n')
}
function audit(){
  const capacities={}
  for(const w of stock){
    const columns=pool[w]
    assert.equal(new Set(columns.map(code=>code>>3)).size,size)
    assert(columns.every(code=>Number.isInteger(code)&&code>0&&(code>>3)<5**12&&(code&7)<policies.length))
    capacities[w]=Math.max(...columns.map(code=>value(code>>3)))
  }
  // This bound applies only to indexed multisets, not all possible geometry.
  // Even using the highest-priced column on every sheet must cover demand.
  const net=netM2(solve(width,0,false,7).base)
  const min=net*1e6/(stockHeight*unit**2)
  const required=value(5**12-1)
  let examined=0,surviving=0
  function visit(start,total,weighted){
    if(total>min/.8)return
    if(total>=min){
      examined++
      if(weighted>=required-1e-6)surviving++
    }
    for(let i=start;i<stock.length;i++){
      const w=stock[i]
      visit(w===width?i:i+1,total+w,weighted+capacities[w])
    }
  }
  visit(0,0,0)
  console.log({net,target:net/.8,examined,surviving})
}
if(process.argv.includes('--rebuild'))rebuild()
else audit()
