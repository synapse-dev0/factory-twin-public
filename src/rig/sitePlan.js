// Local engineering grid in metres. North = -Z. No survey or geodetic origin.
// Buildings and traffic share coordinates with the existing manufacturing model.
export const office=[-81,74]
export const stores=[[-66,-82,58,15],[9,-82,34,15]]
export const gates={inbound:[-148,-104],staff:[-80,120],dispatch:[128,119]}
export const boundary=[
  [-148,-114],[-134,-126],[47,-126],[110,-122],[149,-92],[151,47],
  [144,107],[134,119],[-98,120],[-138,113],[-153,90],[-153,37],[-148,-63]
]
// The through roads follow the industrial parcels rather than the workshop grid.
export const avenues=[
  [[-480,114],[-302,114],[-124,148],[148,148],[256,126],[420,53]],
  [[-155,-365],[-169,-137],[-179,75],[-180,137],[-201,375]],
  [[-169,-149],[64,-149],[123,-145],[170,-109],[175,38],[160,146],[194,360]],
  [[-410,-186],[-280,-186],[-169,-149]],
  [[169,-91],[307,-105],[424,-145]]
]
export const ring=[[-121,-104],[128,-104],[128,99],[-121,99]]
// These paths describe planned vehicle access, not a live GPS track.
export const pathsOnSite={
  inbound:[[-171,-135],[-171,-101.1],[-78,-101.1],[-78,-90]],
  dispatch:[[86,64],[86,101.8],[125.1,101.8],[125.1,151.4],[204,137]],
  transfer:[[12,-38],[12,-69],[4,-69],[4,-77]],
  return:[[4,-77],[4,-69],[-42,-69],[-42,-6],[-74,-6]]
}
export const places=[
  ['钢板库|Plate store',-66,10,-82],['校形 · 打磨清渣|Straighten & grind',9,10,-82],
  ['原料入口|Goods in',...at(gates.inbound)],['整机发运|Dispatch',...at(gates.dispatch)],
  ['制造办公室|Plant office',office[0],13,office[1]],['试车坪|Test apron',105,1,81],
  ['办公区入口|Office entry',...at(gates.staff)]
]
function at([x,z]){return [x,4,z]}
export const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1])
export function towards(a,b,d){
  const f=d/(length(a,b)||1)
  return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
}
// Keep the tangent length below half of either adjoining straight.
export function rounded(points,r,closed=false){
  const line=[],n=points.length
  points.forEach((p,i)=>{
    if(!closed&&(!i||i===n-1)){line.push(p);return}
    const prev=points[(i+n-1)%n],next=points[(i+1)%n]
    const reach=Math.min(r,.48*length(p,prev),.48*length(p,next))
    const a=towards(p,prev,reach),b=towards(p,next,reach)
    for(let j=0;j<=12;j++){
      const t=j/12,u=1-t
      line.push([0,1].map(k=>u*u*a[k]+2*t*u*p[k]+t*t*b[k]))
    }
  })
  if(closed)line.push(line[0])
  return line
}
export function offset(line,d){
  const ring=line[0]===line.at(-1)
  return line.map(([x,z],i)=>{
    const a=line[i-1]||(ring?line.at(-2):line[0]),b=line[i+1]||(ring?line[1]:line.at(-1))
    const f=d/(length(a,b)||1)
    return [x+(a[1]-b[1])*f,z+(b[0]-a[0])*f]
  })
}
export function intervals(points,pitch,fn,first=0){
  let next=first
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],l=length(a,b)
    for(;next<l;next+=pitch)fn(towards(a,b,next),Math.atan2(b[1]-a[1],b[0]-a[0]))
    next-=l
  }
}
