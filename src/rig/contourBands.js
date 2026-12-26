// A band is a trial arrangement across the usable plate width. Each blank
// remains independent. The band only exists during the stock search.
// Each drawing has 4 copies. One base-5 digit counts copies of one drawing.
const count=(code,weight)=>Math.floor(code/weight)%5
const beamWidth=6,depthLimit=8
function* grow(views,height,gap,clearance){
  const best=new Map()
  const widest=Math.max(...views.map(v=>v.w))
  let layer=[{code:0,w:0,parts:[],gross:0}],work=0
  for(let depth=1;depth<=depthLimit;depth++){
    const next=new Map()
    for(const prior of layer){
      const {code,w,parts,gross}=prior
      for(const v of views){
        if(count(code,v.weight)===4)continue
        const target=code+v.weight,payload=gross+v.gross
        const last=height-v.h
        const anchors=new Set([0,last])
        for(const q of parts){
          if(q.x+q.v.w<w-widest-gap)continue
          const end=q.y+q.v.h
          if(end+gap<=last)anchors.add(end+gap)
          if(q.y>=gap+v.h)anchors.add(q.y-v.h-gap)
          if(end>=v.h)anchors.add(end-v.h)
          if(q.y<=last)anchors.add(q.y)
        }
        for(const y of anchors){
          if(depth===1&&y)continue
          let x=0
          for(const q of parts)x=Math.max(x,q.x+clearance(q.v.cross,v.cross,y-q.y))
          const right=Math.max(w,x+v.w)
          let row
          const existing=best.get(target)
          if(!existing||right<existing.w){
            row=[...parts,{x,y,v}]
            best.set(target,{code:target,w:right,parts:row,density:payload/((right+gap)*(height+gap))})
          }
          // Keep a few distinct fronts. Equivalent copies share a state.
          if(depth===depthLimit||right>payload/(height+gap)+120)continue
          let group=next.get(target)
          if(!group){group=[];next.set(target,group)}
          if(group.length>=beamWidth&&group.at(-1).w<=right)continue
          if(group.some(r=>r.w===right&&r.id===v.cross.id&&r.y===y))continue
          group.push({code:target,w:right,parts:row||[...parts,{x,y,v}],gross:payload,id:v.cross.id,y})
          group.sort((a,b)=>a.w-b.w)
          if(group.length>beamWidth)group.pop()
        }
        work+=anchors.size
      }
      if(work>=16000){yield null;work=0}
    }
    layer=[...next.values()].flat()
  }
  return [...best.values()].filter(c=>best.size<100||c.parts.length===1||c.density>.81)
}
// Turn a candidate through 180 degrees, never mirror a drawing. Some
// drawings have two equivalent poses, so use their canonical orientation.
function reverse(parts,height,views){
  const w=Math.max(...parts.map(p=>p.x+p.v.w))
  return parts.map(({x,y,v})=>({
    x:w-x-v.w,y:height-y-v.h,
    v:views.find(t=>t.j===v.j&&t.angle===(v.angle+180)%360)||v
  })).reverse()
}
function join(left,right,clearance,limit){
  const parts=[...left]
  let w=Math.max(...parts.map(p=>p.x+p.v.w))
  for(const {y,v} of right){
    let x=0
    for(const q of parts)x=Math.max(x,q.x+clearance(q.v.cross,v.cross,y-q.y))
    w=Math.max(w,x+v.w)
    if(w>=limit)return null
    parts.push({x,y,v})
  }
  return {w,parts}
}
export function* contourBands(views,height,gap,clearance,weightList){
  const groups=yield* grow(views,height,gap,clearance)
  const all=weightList.reduce((sum,v)=>sum+v*4,0)
  const map=new Map()
  for(const a of groups){
    a.digits=weightList.map(s=>count(a.code,s))
    a.reversed=reverse(a.parts,height,views)
    map.set(a.code,a)
  }
  let work=0
  // Record the shortest straight concatenation for each drawing count.
  for(const a of groups){
    for(const b of groups){
      if(a.digits.some((v,j)=>v+b.digits[j]>4))continue
      const code=a.code+b.code,w=a.w+b.w+gap
      if(w<(map.get(code)?.w??Infinity))map.set(code,{w,first:a,last:b})
    }
    if((work+=groups.length)>=80000){yield null;work=0}
  }
  let shortest=Infinity
  for(const [code,r] of map){
    const other=map.get(all-code)
    if(other)shortest=Math.min(shortest,r.w+other.w)
    if(!r.parts){
      r.parts=[...r.first.parts,...r.last.parts.map(p=>({...p,x:p.x+r.first.w+gap}))]
      if(++work>=1800){yield null;work=0}
    }
  }
  // Re-open the joins in promising partitions and slide each part into
  // the actual neighbouring contour from both directions.
  work=0
  for(const a of groups){
    for(const b of groups){
      if(a.digits.some((v,j)=>v+b.digits[j]>4))continue
      const code=a.code+b.code,other=map.get(all-code)
      if(!other||a.w+b.w+gap+other.w>shortest*1.03)continue
      for(const left of [a.parts,a.reversed])for(const right of [b.parts,b.reversed]){
        const packed=join(left,right,clearance,map.get(code).w)
        if(packed)map.set(code,packed)
      }
      work+=140
    }
    if((work+=groups.length)>=80000){yield null;work=0}
  }
  map.set(0,{w:0,parts:[]})
  return map
}
