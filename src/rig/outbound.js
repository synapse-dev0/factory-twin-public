import {box,group,shaft,batch,tube,vec} from '../workshop'
import {asset} from './cells'
import {pathsOnSite,rounded,towards,length} from './sitePlan'

// Distances are in the illustrative campus grid. Use the front coupling as
// the reference and solve for the trailer axle on the same path. Seeking in
// either direction gives the same pose, including through the two turns.
const road=rounded(pathsOnSite.dispatch,13)
const chain=[0]
for(let n=1;n<road.length;n++)chain.push(chain[n-1]+length(road[n-1],road[n]))
function at(d){
  let n=1
  while(chain[n]<d&&n<road.length-1)n++
  return towards(road[n-1],road[n],d-chain[n-1])
}
export function transportPose(u){
  const d=12+97*(u*u*(3-2*u))
  const a=at(d),b=at(d+4.2)
  let lo=d-18,hi=d
  for(let j=0;j<16;j++){
    const m=(lo+hi)*.5
    if(length(a,at(m))>10.6)lo=m
    else hi=m
  }
  const c=at(hi)
  const dx=(a[0]-c[0])/10.6,dz=(a[1]-c[1])/10.6
  return {a,c,tractor:Math.atan2(b[0]-a[0],b[1]-a[1]),trailer:Math.atan2(dx,dz),
    pivot:vec(a[0]-3.74*dx,2.18,a[1]-3.74*dz)}
}

// The undercarriage and revolving house use the assembly model. The mast
// and attachments travel separately in this demonstration.
export function transportCell(root,m,source){
  root.name="Dispatch convoy"
  const cab=group(root),deck=group(root),chassis=group(cab),rails=group(deck)
  const tires=[]
  function axle(base,z,r,w){
    for(const side of [-1,1]){
      const wheel=group(base,side*w,r,z)
      shaft(wheel,m.rubber,0,0,0,r,.382,'x')
      shaft(wheel,m.lathe,side*.188,0,0,r*.62,.051,'x')
      shaft(wheel,m.graphite,side*.214,0,0,r*.36,.065,'x')
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4
        shaft(wheel,m.iron,side*.222,Math.sin(a)*r*.486,Math.cos(a)*r*.486,.027,.04,'x',true)
      }
      batch(wheel);tires.push({wheel,r})
    }
  }
  box(chassis,m.graphite,0,.82,1.9,2.22,.38,7.12,.042)
  box(chassis,m.alloy,0,2.43,4.23,2.49,2.64,2.54,.167)
  box(chassis,m.graphite,0,2.91,4.38,2.51,1.01,2.32,.115)
  box(chassis,m.iron,0,1.29,5.47,2.56,.52,.28,.08)
  box(chassis,m.base,0,1.95,5.505,1.75,.65,.13,.047)
  for(let j=0;j<5;j++)box(chassis,m.lathe,0,1.72+j*.11,5.583,1.54,.031,.024)
  for(const s of [-1,1]){
    box(chassis,m.glow,s*.99,1.39,5.61,.414,.176,.037)
    box(chassis,m.alloy,s*1.227,2.911,4.14,.078,1,.135)
    box(chassis,m.iron,s*1.44,2.81,5.18,.22,.58,.193,.049)
    box(chassis,m.graphite,s*1.32,3.11,5.18,.33,.062,.075)
    box(chassis,m.caution,s*.967,3.78,4.08,.23,.15,.332,.059)
    shaft(chassis,m.lathe,s*.924,.92,1.95,.31,1.41,'z')
    box(rails,m.iron,s*1.877,.567,-5.86,.23,.34,9)
    for(let j=0;j<22;j++)box(rails,j%2?m.caution:m.alloy,s*1.997,.541,-1.7-j*.4,.026,.142,.293)
    for(const sign of [-1,1])tube(rails,m.iron,[[s*1.938,.71,-5.96+sign*4],[s*1.47,1.43,-5.96+sign*2.49]],.036)
    box(rails,m.led,s*1.344,.867,-12.745,.42,.16,.051)
  }
  for(const z of [-.78,.59,4.25])axle(cab,z,.539,1.069)
  for(const z of [-9.46,-10.74,-12])axle(deck,z,.427,1.391)
  box(rails,m.graphite,0,.61,-5.55,3.676,.28,9.46,.08)
  box(rails,m.iron,0,1.218,-.825,2.31,.29,2.68,.079)
  box(rails,m.iron,0,.943,-1.84,2.54,.661,.726,.088)
  box(rails,m.iron,0,.918,-10.932,3.373,.161,3.59,.05)
  for(let j=0;j<27;j++)box(rails,m.iron,0,.754,-2.34-j*.24,3.72,.045,.227)
  batch(chassis);batch(rails)
  const load=group(deck,0,.8,-5.95)
  load.rotation.y=-Math.PI/2
  for(const id of ['Tracks','House'])load.add(asset(source,id))
  return {update(u){
    const {a,tractor,trailer}=transportPose(u)
    for(const part of [cab,deck])part.position.set(a[0],-.071,a[1])
    cab.rotation.y=tractor;deck.rotation.y=trailer
    for(const {wheel,r} of tires)wheel.rotation.x=97*(u*u*(3-2*u))/r
  }}
}
