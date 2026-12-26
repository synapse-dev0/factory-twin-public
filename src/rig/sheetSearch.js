// Each column in the pricing index encodes a multiset of drawings (base 5)
// and a beam policy (low three bits). No placements, serials or batch plans.
// See scripts/index-nesting.mjs. Treat the index as hints only. All placements
// must be reconstructed on the live contours and pass the normal validator.
import pool from './sheetPool.json' with {type:'json'}

// Shadow prices from the fractional sheet-covering relaxation. They only
// prioritize scarce shapes. The final objective is actual issued stock area.
export const prices=[124.64076354,59.99861204,62.64696037,29.34104603,94.01381427,44.66982904,
  38.51586356,28.45316046,43.96564393,34.79082641,29.91766137,34.04581898]
export const policies=[[4,41,64],[8,17,57],[10,52,64],[14,28,63]]
const weights=prices.map((_,i)=>5**i)
const count=(key,t)=>Math.floor(key/weights[t])%5
export const value=key=>prices.reduce((a,p,t)=>a+p*count(key,t),0)
const target=5**prices.length-1

// For a fixed stock selection, solve the restricted integer master problem.
// No carries are allowed between drawing counts. Equal full sheets use
// nondecreasing column indices to avoid equivalent permutations.
function* covers(stocks){
  const lists=new Map()
  for(const w of new Set(stocks)){
    const list=pool[w].map(code=>{
      const key=code>>3
      return {key,policy:code&7,score:value(key),counts:weights.map((_,t)=>count(key,t))}
    }).sort((a,b)=>b.score-a.score)
    lists.set(w,list)
  }
  const last=stocks.length-1
  const lookup=new Map(lists.get(stocks[last]).map(p=>[p.key,p]))
  const suffix=[...stocks,0]
  for(let j=last;j>=0;j--)suffix[j]=suffix[j+1]+lists.get(stocks[j])[0].score
  const trail=[],left=weights.map(()=>4)
  let steps=0
  function* dfs(j,need,price,start){
    if(price>suffix[j]+1e-6)return
    if(j===last){
      const p=lookup.get(need)
      if(p&&p.score<=lists.get(stocks[j])[start].score+1e-6)yield [...trail,p]
      return
    }
    const list=lists.get(stocks[j])
    next:for(let i=start;i<list.length;i++){
      const p=list[i]
      if(p.score+suffix[j+1]<price-1e-6)break
      if(++steps%30000===0)yield null
      for(let t=0;t<left.length;t++)if(p.counts[t]>left[t])continue next
      for(let t=0;t<left.length;t++)left[t]-=p.counts[t]
      trail.push(p)
      yield* dfs(j+1,need-p.key,price-p.score,stocks[j]===stocks[j+1]?i:0)
      trail.pop()
      for(let t=0;t<left.length;t++)left[t]+=p.counts[t]
    }
  }
  yield* dfs(0,target,value(target),0)
}

// One sample for each transverse grid strip of the expanded contour.
// This skyline ranks partial arrangements only. Use polygon contacts for fit.
const round=x=>x%1===.5?2*Math.round((x-.5)/2):Math.round(x)
function support(poly,h,gap){
  const right=new Int16Array(h)
  for(let j=0;j<h;j++){
    let max=0
    for(let i=0;i<poly.length;i++){
      let [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length]
      if(y>v){[x,u]=[u,x];[y,v]=[v,y]}
      const lo=Math.max(y,j+.5-gap),hi=Math.min(v,j+.5)
      if(lo>hi)continue
      max=Math.max(max,y===v?Math.max(x,u):x+((x>u?lo:hi)-y)*(u-x)/(v-y))
    }
    right[j]=round(max)+gap
  }
  return right
}

export function createBeam({views,height,gap,clearance,limit}){
  const types=weights.map(()=>[])
  for(const [id,s] of views.entries()){
    const h=s.h+gap,w=s.w+gap
    const right=support(s.poly,h,gap)
    const cross={id:s.id+32,w:s.h,h:s.w,poly:s.poly.map(([x,y])=>[y,x])}
    types[s.type].push({id,angle:s.angle,type:s.type,h,w,right,cross,
      sum:right.reduce((a,b)=>a+b),mass:round(s.area+gap*(s.w+s.h+gap))})
  }
  const line=new Int16Array(height),sum=new Int32Array(height+1),hash=new Int32Array(height+1)
  const marks=new Uint8Array(height+1),active=[]
  function skyline(pre){
    active.length=0
    line.fill(0)
    for(let i=pre.parts.length-1;i>=0;i--){
      const p=pre.parts[i],{x,y,v}=p
      let exposed=false
      for(let j=0;j<v.h;j++){
        const end=x+v.right[j]
        if(end>line[y+j]){line[y+j]=end;exposed=true}
      }
      if(exposed||x+v.w>=pre.span-160)active.push(p)
    }
    for(let j=0;j<height;j++){
      sum[j+1]=sum[j]+line[j]
      hash[j+1]=hash[j]+Math.imul(Math.imul(0x7f4a7c15,(j+1)*(j+7))^(j*235171),line[j])
    }
  }
  const empty={parts:[],span:0}
  // Each subproblem reuses layouts of the same multiset minus one piece.
  // Preserve distinct contact fronts, including near-ties at different angles.
  function grow(key,policy,memo){
    const [breadth,penalty,waste]=policies[policy]
    const beam=[]
    let worst=Infinity,best=null,mass=0
    for(let t=0;t<types.length;t++)mass+=count(key,t)*types[t][0].mass
    for(let t=0;t<types.length;t++){
      if(!count(key,t))continue
      for(const pre of memo.get(key-weights[t])||[]){
        skyline(pre)
        for(const v of types[t]){
          const top=height-v.h
          marks.fill(0)
          marks[0]=marks[top]=1
          for(const q of active){
            const end=q.y+q.v.h
            marks[q.y]=marks[end]=1
            if(end>=v.h)marks[end-v.h]=1
            if(q.y>=v.h)marks[q.y-v.h]=1
          }
          for(let y=0;y<=top;y++){
            if(!marks[y])continue
            let x=0
            for(const q of active)x=Math.max(x,q.x+clearance(q.v.cross,v.cross,y-q.y))
            const span=Math.max(pre.span,x+v.w)
            if(span>limit)continue
            const area=sum[height]+v.h*x+v.sum-sum[y+v.h]+sum[y]
            const cost=Math.floor(area*(height-penalty)/height)+span*penalty
            if(!best||span<best.span)best={span,parts:[...pre.parts,{x,y,v}]}
            if(cost>=worst||area>mass+waste*height)continue
            const signature=(hash[height]-hash[y+v.h]+hash[y]+Math.imul(v.id*500+y,322419113313)+x)|0
            let slot=-1
            for(let i=0;i<beam.length;i++){
              const q=beam[i]
              if(q.signature===signature){slot=-2;break}
              if(q.v===v&&Math.abs(q.y-y)<7&&Math.abs(q.x-x)<5&&Math.abs(q.span-span)<6){
                slot=q.cost<=cost?-2:i
                break
              }
            }
            if(slot===-2)continue
            if(slot<0)slot=Math.min(beam.length,breadth-1)
            beam[slot]={span,cost,signature,x,y,v,parts:[...pre.parts,{x,y,v}]}
            if(beam.length===breadth){
              let k=0
              for(let i=1;i<breadth;i++)if(beam[i].cost>beam[k].cost)k=i
              worst=beam[k].cost
              const swap=beam[breadth-1]
              beam[breadth-1]=beam[k];beam[k]=swap
            }
          }
        }
      }
    }
    return {best,beam,mass}
  }
  return {grow,empty,types}
}

// Near a stock boundary, explore order, rotation and transverse displacement.
// Uphill moves stay private to the search. Recompact all x coordinates from
// contour contacts after every move. Return only an actual fit.
export function anneal(start,key,maxSpan,types,{height,clearance}){
  if(!start||start.span<=maxSpan)return start
  if(start.span>maxSpan+6)return null
  let seed=key
  const rand=()=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return (seed>>>0)/4294967296
  }
  const pick=n=>Math.floor(rand()*n)
  function measure(parts){
    let span=0
    for(let i=0;i<parts.length;i++){
      const p=parts[i]
      p.x=0
      for(let j=0;j<i;j++){
        const q=parts[j]
        p.x=Math.max(p.x,q.x+clearance(q.v.cross,p.v.cross,p.y-q.y))
      }
      span=Math.max(span,p.x+p.v.w)
    }
    // Favor a single protruding part over a wide front at the same span.
    let front=0
    for(const p of parts)front+=Math.exp(.12*(p.x+p.v.w-span))
    return {parts,span,cost:span+2*Math.log(front)}
  }
  let current=measure(start.parts.map(p=>({...p}))),temp=18
  const n=start.parts.length
  for(let move=0;move<2048;move++){
    temp*=.99991
    const parts=current.parts.map(p=>({...p}))
    const i=pick(n),j=pick(n),p=parts[i],q=parts[j],action=pick(14),top=height-p.v.h
    const clamp=y=>Math.max(0,Math.min(y,top))
    if(action<3){parts[i]=q;parts[j]=p}
    else if(action===3){parts.splice(i,1);parts.splice(j,0,p)}
    else if(action===4){[p.y,q.y]=[q.y,p.y]}
    else if(action<7){
      const poses=types[p.v.type]
      p.v=poses[pick(poses.length)]
      p.y=action===6?pick(height-p.v.h+1):Math.min(p.y,height-p.v.h)
    }else if(action<10)p.y=clamp(p.y+pick(2)*(pick(14)+1)-pick(8))
    else if(action===10)p.y=pick(top+1)
    else if(action===11)p.y=pick(2)*top
    else p.y=clamp(q.y+pick(2)*q.v.h-pick(2)*p.v.h)
    if(p.y+p.v.h>height||q.y+q.v.h>height)continue
    const trial=measure(parts)
    if(trial.span<=maxSpan)return trial
    if(trial.cost<=current.cost||Math.exp((current.cost-trial.cost)/temp)>rand())current=trial
  }
  return null
}

// Branch on real stock, one copy per remnant. The lower bound on sheet
// count uses gross blank area because nested bores are excluded here.
export function* sheetSearch(input,stock,maxLength){
  const {types,empty,grow}=createBeam(input)
  const {height,limit,gap,edge}=input
  const width=limit+2*edge-gap
  const minLength=types.reduce((total,v)=>total+4*v[0].mass,0)/height
  const minSheets=Math.ceil(minLength/limit)
  const choices=[]
  const capacity=new Map([...stock,width].filter(w=>pool[w]).map(w=>[w,Math.max(...pool[w].map(code=>value(code>>3)))]))
  const required=value(target)
  function stockSets(start,list,total){
    if(total>=maxLength)return
    if(list.length>=minSheets&&total-list.length*(2*edge-gap)>=minLength&&
      list.reduce((s,w)=>s+capacity.get(w),0)>=required-1e-6)choices.push({list,total})
    for(let i=start;i<=stock.length;i++){
      const w=stock[i]??width
      if(pool[w])stockSets(Math.min(stock.length,i+1),[...list,w],total+w)
    }
  }
  stockSets(0,[],0)
  choices.sort((a,b)=>a.total-b.total)
  const cache=new Map()
  function* place({key,policy}){
    if(cache.has(key))return cache.get(key)
    const todo=new Set()
    function collect(k){
      if(!k||todo.has(k))return
      for(let t=0;t<types.length;t++)if(count(k,t))collect(k-weights[t])
      todo.add(k)
    }
    collect(key)
    const memo=new Map([[0,[empty]]])
    let result,work=0,deadline=performance.now()+6
    for(const k of todo){
      result=grow(k,policy,memo)
      memo.set(k,result.beam)
      if(++work%24===0||performance.now()>=deadline){
        yield null
        work=0;deadline=performance.now()+6
      }
    }
    cache.set(key,result.best)
    return result.best
  }
  let accepted=0
  for(const {list,total} of choices){
    if(total>maxLength)break
    for(const columns of covers(list)){
      if(!columns){yield null;continue}
      const rows=[],used=types.map(()=>0)
      for(const [index,col] of columns.entries()){
        const initial=yield* place(col)
        const b=anneal(initial,col.key,list[index]-edge*2+gap,types,input)
        if(!b||b.span+edge*2-gap>list[index])break
        rows.push(b.parts.map(({x,y,v})=>({
          ...input.drawings[v.type][used[v.type]++],angle:v.angle,x:x+edge,y:y+edge,stock:list[index]
        })))
      }
      if(rows.length===list.length&&input.accept(rows)){
        yield rows
        maxLength=total
        if(++accepted===3)return
      }
    }
  }
}
