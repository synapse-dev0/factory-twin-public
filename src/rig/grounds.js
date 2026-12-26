import {exteriorFinish} from './finishes'
import * as T from 'three'
import {group,side} from '../workshop'
import {boundary,avenues,ring,gates,pathsOnSite,offset,intervals,rounded,length} from './sitePlan'
import {structures,surfacing,random} from './siteKit'

const chalk=0xa8abad,ochre=0xca9a47,curb=0x7d8281,steel=0x54585b
export function grounds(parent,m){
  const estate=group(parent),outskirts=group(estate),route=group(estate),survey=group(estate)
  estate.name='Industrial estate'
  route.name='Outdoor material routes'
  const {box,pipe,glow,beam,slab,pane,finish}=structures(estate,'Yards and streets')
  const r=random(38)
  const pavement=exteriorFinish(new T.MeshStandardMaterial({map:m.floor.map,roughness:.96,metalness:0}),'apron')
  const ground=surfacing(estate,pavement)
  const paint=surfacing(estate,exteriorFinish(new T.MeshStandardMaterial({roughness:.94}),'apron'))
  const shade=surfacing(estate,new T.MeshBasicMaterial({transparent:true,opacity:.42,depthWrite:false}))
  const {strip,rect,poly}=ground
  rect(0,0,1800,1800,-.53,0x262d2e)
  poly(boundary,-.28,0x505559)
  poly([[-129,-113],[110,-113],[138,-88],[138,100],[124,112],[-116,112],[-132,99],[-132,-88]],-.245,0x63686a)
  // Expansion joints and different pour ages in the dispatch and receiving yards.
  for(const [x,z,n,k] of [[-110,64,24,5],[-110,-112,22,7],[-124,-64,2,18],[108,-64,3,18]]){
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){
      const a=x+4.5+i*9,b=z+3.55+j*7.1
      rect(a,b,8.96,7.06,-.226,[0x969b9e,0x989d9e,0x979a9d,0x9ea2a1][Math.floor(r()*4)])
    }
  }
  // A second set of lots follows the bend of the arterial, away from the main plant.
  const lots=[
    [-266,33,117,81,-.19],[-241,-86,79,94,-.05],[-348,-56,92,52,.18],
    [-107,-215,103,71,0],[35,-215,132,66,0],[172,-213,90,50,.3],
    [245,-20,85,65,.09],[258,69,112,46,.2],[362,-59,55,120,.31],
    [-226,203,69,52,-.18],[-90,207,121,54,0],[69,212,105,71,0],[281,183,108,42,.37]]
  const outer=structures(outskirts,'Neighbouring industrial plots')
  for(const [x,z,w,d,a] of lots){
    const h=6+r()*9,ct=Math.cos(a),st=Math.sin(a)
    rect(x,z,w+20,d+24,-.46,0x42484b,-a)
    function mass(c,i,y,j,b,l,f){outer.box(c,x+ct*i+st*j,y,z-st*i+ct*j,b,l,f,a)}
    mass(0x272d34,0,h/2,0,w,h,d)
    const bays=Math.max(1,Math.round(d/20))
    for(let k=0;k<bays;k++){
      const b=d/bays,j=(k+.5)*b-d/2
      mass(k%2?0x3b4049:0x32373e,0,h,j,w+.65,.4,b-.22)
      mass(0x30373b,0,h+.72,j,w-5,1.1,3.2)
      mass(0x63696f,0,h+1.3,j,w-4,.19,3.8)
      for(let i=-w/2+3;i<w/2;i+=12)mass(0x697177,i,h+.22,j,.28,.12,b)
    }
    for(let i=-w/2+4;i<w/2;i+=8){
      mass(0x222b32,i,h*.67,d/2,7.4,h*.2,.1)
      if(i<w*.12)mass(0x212629,i,2.2,d/2,5,4.4,.2)
    }
    mass(0x3f474a,w*.24,h*.33,d/2+3,w*.34,h*.66,6)
  }
  // Curb cuts connect the secondary parcels to the nearest collector.
  for(const driveway of [
    [[-267,73],[-267,120]],[[-196,-89],[-172,-89]],[[-315,-80],[-292,-80],[-292,-183]],
    [[-90,-179],[-90,-148]],[[45,-183],[45,-149]],[[155,-185],[155,-123]],
    [[201,-33],[173,-33]],[[238,92],[238,129]],[[330,-7],[306,-7],[296,-103]],
    [[-190,197],[-184,197]],[[-100,181],[-100,148]],[[52,177],[52,148]],[[282,162],[282,115]]
  ]){
    const road=rounded(driveway,12)
    strip(road,9.4,-.235,0x575d5e)
    strip(road,8.8,-.22,0x41484e)
  }
  outer.finish()
  const nearLink=([x,z])=>Math.abs(z+104)<9&&x< -113||Math.abs(x-128)<11&&z>85||
    Math.abs(x+80)<7&&z>88||Math.abs(x+176)<14&&z>115&&z<153||Math.abs(x-160)<14&&Math.abs(z-146)<12
  function road(path,w,arterial=false,loop=false,layer=0){
    const line=rounded(path,arterial?36:16,loop)
    const roadBg=arterial?0x56626c:0x5a646e
    const markY=-.099+layer
    strip(line,w+1.2,-.19+layer,curb)
    strip(line,w,-.16+layer,roadBg)
    const continuous=(shift,c,wLine)=>{
      const pts=offset(line,shift)
      let run=[]
      const flush=()=>{if(run.length>1)paint.strip(run,wLine,markY,c);run=[]}
      for(const pt of pts){
        if(nearLink(pt))flush()
        else run.push(pt)
      }
      flush()
    }
    const dashed=(shift,c,step,len,b=.26)=>{
      intervals(offset(line,shift),step,([x,z],a)=>{
        if(!nearLink([x,z]))paint.rect(x,z,len,b,markY,c,a)
      })
    }
    if(arterial){
      continuous(0,ochre,.36)
      for(const s of side)dashed(w*s*.25,0x9aa0a3,7.5,3.2,.26)
    }else dashed(0,0xb5a474,6,3.0,.26)
    for(const s of side)continuous((w/2-.46)*s,0x949a9d,.28)
  }
  avenues.forEach((p,i)=>road(p,16,true,false,i*.006))
  road(ring,11.5,false,true)
  for(const [a,b,w] of [[[-173,-104],[-110,-104],12],[[128,88],[128,148],12],[[-80,99],[-80,148],8],
    [[-42,64],[-42,99],10],[[26,64],[26,99],10],[[86,64],[86,99],13],[[-78,-90],[-78,-104],11]]){
    strip([a,b],w,-.129,0x50545a)
    for(const k of side)paint.strip([a,b],.24,-.075,0x9aa09f,(w/2-.26)*k)
  }
  // A low-speed industrial lane between the shop and the two rear buildings.
  strip([[-115,-69],[122,-69]],8,-.11,0x494f52)
  for(const s of side){
    paint.strip([[-112,-69],[116,-69]],.24,-.047,ochre,3.6*s)
    for(const x of [-42,12])paint.strip([[x,-70],[x,-63]],.24,.018,ochre,s*3.3)
  }
  for(const x of [-42,12,-89,75])for(let k=-3;k<=3;k++)
    paint.rect(x+.94*k,-69,.31,5.5,-.063,0x959896)
  for(const x of [-96,-55,-32,17,59,101])for(let k=0;k<7;k++)
    paint.rect(x+.69*k,67,.33,4.2,-.061,chalk)
  for(const [x,z,w] of [[-80,111,8],[128,109,12]])for(let i=-4;i<=4;i++)
    paint.rect(x+i*w/10,z,.38,3,-.055,chalk)
  // Shaded footprint, kerbs and pedestrian islands.
  function contact(x,z,w,d,h=1){
    shade.rect(x,z,w+1.3,d+1.3,-.035,0x0b1018)
    const sw=h*.47,sd=h*.39,l=x-w/2,q=x+w/2,u=z-d/2,v=z+d/2
    shade.poly([[l,u],[l+sw,u-sd],[q+sw,u-sd],[q+sw,v-sd],[q,v],[q,u],[l,u]],-.041,0x161c25)
  }
  contact(0,0,216,128,20)
  for(const p of [[-66,-82,58,15,8],[9,-82,34,15,8],[-80,74,40,13,12],[71,-82,58,18,12],
    [-12,71,36,14,7],[51,71,34,14,10]])contact(...p)
  // Solid low architectural perimeter wall avoids thin wire-fence shimmering.
  const fence=rounded(boundary,5,true)
  let wallIdx=0
  intervals(fence,4.8,([x,z],a)=>{
    if(Object.values(gates).some(p=>length([x,z],p)<9)||z>116&&Math.abs(x+91)<3)return
    const mx=x+Math.cos(a)*2.4,mz=z+Math.sin(a)*2.4
    slab(0x454c53,mx,.62,mz,4.86,1.24,.44,-a)
    slab(0x5b636b,mx,1.32,mz,4.88,.22,.52,-a)
    if(wallIdx++%2===0)slab(0x525a62,x,.78,z,.52,1.56,.52,-a)
  })
  function gate(x,z,angle,span){
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const pt=(i,j)=>[x+i*cos+j*sin,z-i*sin+j*cos]
    const block=(c,i,y,j,w,h,d)=>{const [u,v]=pt(i,j);slab(c,u,y,v,w,h,d,angle)}
    const metal=(c,i,y,j,w,h,d)=>{const [u,v]=pt(i,j);box(c,u,y,v,w,h,d,angle)}
    const glass=(c,i,y,j,w,h,d)=>{const [u,v]=pt(i,j);pane(c,u,y,v,w,h,d,angle)}
    const lamp=(c,i,y,j,w,h,d)=>{const [u,v]=pt(i,j);glow(c,u,y,v,w,h,d,angle)}
    const post=(c,i,y,j,r,h)=>{const [u,v]=pt(i,j);pipe(c,u,y,v,r,h)}
    const a=-span/2-2.65
    const [bx,bz]=pt(a,0)
    shade.rect(bx,bz,6.2,8.2,-.028,0x0b1018,-angle)
    // Guard booth on raised concrete plinth with recessed glazing and cantilevered roof.
    block(0x6d747a,a,.14,0,5.2,.28,7.2)
    block(0x3e454d,a,.88,0,4.5,1.2,6.5)
    block(0x3a4149,a,2.16,0,4.28,1.36,6.28)
    glass(0x253540,a,2.16,0,4.56,1.22,5.6)
    glass(0x253540,a,2.16,0,3.8,1.22,6.56)
    for(const sx of side)for(const sz of side)metal(0x4b535c,a+sx*2.18,2.16,sz*3.18,.22,1.4,.22)
    metal(0x4c545d,a,3.04,0,4.7,.34,6.7)
    block(0x505760,a,3.4,0,5.8,.38,7.8)
    metal(0xc1c2bc,a,3.64,0,5.96,.12,7.96)
    lamp(0xffdfb4,a,3.16,2.85,3.2,.14,.36)
    metal(0x6d757d,a-.6,3.96,-1.1,1.65,.54,1.9)
    post(0x3a4149,a-.6,4.28,-1.1,.52,.14)
    const shipping=x===gates.dispatch[0]&&z===gates.dispatch[1]
    const h=shipping?6.15:5.12
    // Dual portal columns with concrete collars and protective bollards.
    for(const s of side){
      const col=s*(span/2+.52)
      block(0x6f767c,col,.26,0,1.02,.52,1.02)
      metal(steel,col,h*.5,0,.58,h,.58)
      block(0x6f767c,col,h-.32,0,.78,.28,.78)
      for(const j of [-2.05,2.05]){
        post(ochre,s*(span/2-.22),.52,j,.17,1.04)
        post(0x282e34,s*(span/2-.22),.86,j,.18,.18)
      }
    }
    if(span>=12){
      // Central traffic-splitter island keeps both freight lanes completely unobstructed.
      block(0x7c8286,0,.14,0,.85,.28,5.2)
      block(ochre,0,.3,2.35,.72,.12,.45)
      block(ochre,0,.3,-2.35,.72,.12,.45)
    }
    // Overhead portal canopy with charcoal fascia, silver coping and under-soffit illumination.
    block(0x505760,0,h,0,span+2.4,.58,5.2)
    metal(0xc1c2bc,0,h+.37,0,span+2.65,.16,5.45)
    lamp(0x63dbc8,0,h-.04,2.62,span+.4,.16,.08)
    lamp(0x63dbc8,0,h-.04,-2.62,span+.4,.16,.08)
    for(const s of side){
      lamp(0xffdfb4,s*span*.25,h-.32,0,Math.max(2.4,span*.28),.14,.38)
    }
    // Barrier pedestals and sturdy boom arms (>= 0.16m cross-section to prevent aliasing).
    const baseL=pt(-span/2+.42,1.15),tipL=pt(-span/2+Math.min(4.6,span*.42),1.15)
    const riseL=1.22+Math.sin(0.56)*Math.min(4.1,span*.38)
    metal(ochre,-span/2+.42,.62,1.15,.46,1.24,.46)
    metal(0x2e353d,-span/2+.42,1.24,1.15,.5,.16,.5)
    beam(0xd7d9d7,[baseL[0],1.2,baseL[1]],[tipL[0],riseL,tipL[1]],.16,.16)
    if(span>=12){
      const baseR=pt(span/2-.42,-1.15),tipR=pt(.55,-1.15)
      metal(ochre,span/2-.42,.62,-1.15,.46,1.24,.46)
      metal(0x2e353d,span/2-.42,1.24,-1.15,.5,.16,.5)
      beam(ochre,[baseR[0],1.18,baseR[1]],[tipR[0],1.18,tipR[1]],.16,.16)
    }
  }
  gate(-148,-104,-Math.PI/2,12);gate(-80,120,0,8);gate(128,119,0,12)
  intervals(rounded(ring,16,true),26,([x,z],a)=>{
    if(nearLink([x,z])||[26,-42,86,-92].some(v=>Math.abs(x-v)<9&&z>80)||z< -97&&Math.abs(x+78)<10)return
    const u=x+6.48*Math.sin(a),v=z-6.48*Math.cos(a)
    pipe(steel,u,4.3,v,.109,8.7)
    beam(steel,[u,8.45,v],[x,9,z],.12,.12)
    glow(0xffdfb4,x,8.9,z,1.35,.12,.48,-a)
    shade.rect(u+1.6,v-1.7,4.6,.22,-.024,0x0d1216,-.8)
  })
  // A few static vehicles show the turning scale. Trucks back into the canopies.
  function trailer(x,z,angle){
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const pt=(i,j)=>[x+i*cos+j*sin,z-i*sin+j*cos]
    const part=(c,i,y,j,w,h,d)=>{const [u,v]=pt(i,j);box(c,u,y,v,w,h,d,angle)}
    const lamp=(c,i,y,j,w,h,d)=>{const [u,v]=pt(i,j);glow(c,u,y,v,w,h,d,angle)}
    const cyl=(c,i,y,j,r,h,axis='z')=>{const [u,v]=pt(i,j);pipe(c,u,y,v,r,h,axis)}
    // Chassis, box body, rub-rails and rear underride bumper (no sub-pixel side ribs).
    part(0x26292f,0,.95,0,2.43,.54,15)
    part(0xb4b8ba,0,2.62,-1.48,2.5,2.67,12)
    part(0x777e85,0,1.43,-1.48,2.56,.17,12)
    part(0x9ea3a8,0,3.92,-1.48,2.56,.16,12.04)
    part(0x3a4046,0,.78,-7.42,2.42,.22,.24)
    lamp(0xe04b3c,0,1.18,-7.5,2.1,.16,.08)
    // Twin landing gear legs under the front of the semi-trailer.
    for(const s of side)part(0x2d3339,s*.86,.56,2.6,.22,.96,.22)
    // Tractor cab, roof aerodynamic fairing, grille, bumper, mirrors, fuel tanks and stack.
    part(0xb5b7b8,0,2.18,6.42,2.5,2.27,2.7)
    part(0x24313f,0,2.6,6.64,2.54,.84,2.35)
    part(0xa8adb5,0,3.16,6.3,2.6,.18,2.9)
    part(0xa1a6ad,0,3.46,5.88,2.48,.42,1.95)
    part(0x959aa1,0,3.78,5.42,2.44,.32,1.15)
    part(0x212830,0,1.49,7.8,1.95,.67,.16)
    part(0x323840,0,.88,7.78,2.54,.38,.32)
    for(const s of side){
      lamp(0xffeed0,s*.96,1.02,7.92,.4,.2,.08)
      lamp(0xe5a246,s*1.28,1.38,-1.5,.06,.16,.42)
      part(0x2c3238,s*1.44,2.56,7.15,.22,.56,.18)
      cyl(0x6e757c,s*1.12,.76,4.55,.32,1.65,'z')
      cyl(0xa8adb2,s*.92,2.55,4.95,.14,2.85,'y')
      for(const j of [-6,-4.7,-3.4,3.25,6.7]){
        const [u,v]=pt(s*1.16,j)
        pipe(0x12171a,u,.48,v,.52,.32,Math.abs(sin)>.7?'z':'x')
        pipe(0x747776,u,.48,v,.28,.36,Math.abs(sin)>.7?'z':'x')
      }
    }
    shade.rect(x,z,3.7,16,-.025,0x0c1118,-angle)
  }
  trailer(-23,86,0);trailer(1,86,0);trailer(-136,-46,Math.PI)
  // Wheel-guide curbs on Wing 1 loading dock bays (keep clear of outbound rigs at x >= 38).
  for(const bx of [-23,-12,1])for(const s of side){
    slab(ochre,bx+s*1.68,.18,81.8,.24,.34,4.4)
  }
  // Mark a dedicated pedestrian connection from the staff gate to the lobby.
  const walk=rounded([[-91,129],[-91,104],[-92,94],[-92,81]],4)
  strip(walk,2.4,-.177,0x878a86)
  for(let z=95;z<=104;z+=.77)paint.rect(-92+(z-95)*.11,z,2.57,.33,-.054,chalk)
  for(const x of [-30,34])for(let k=0;k<(x<0?10:6);k++)
    paint.rect(x+k*4.26,85,.24,12.6,-.054,0x8e9396)
  for(let i=0;i<16;i++){
    const x=-55+i*2.73
    paint.rect(x,108,.22,5.3,-.048,0x8e9396)
    slab(0x7c8286,x+1.34,.08,105.55,1.85,.16,.24)
    if(i%5===2||i%7===3||i===15)continue
    const c=[0x969fa4,0x394450,0xc5c3bc,0x686f71][i%4]
    box(c,x+1.34,.57,108,1.8,.81,4.38)
    box(0x2d343b,x+1.34,.34,108,1.84,.24,4.46)
    pane(0x273039,x+1.34,1.09,108,1.72,.51,3.12)
    box(c,x+1.34,1.37,108,1.63,.13,2.34)
    for(const s of side){
      glow(0xffeed0,x+1.34+s*.62,.62,105.79,.36,.16,.06)
      glow(0xd94538,x+1.34+s*.62,.64,110.21,.36,.16,.06)
      for(const wz of [106.75,109.25])pipe(0x14181c,x+1.34+s*.88,.3,wz,.3,.22,'x')
    }
    shade.rect(x+1.46,108,2.07,4.8,-.029,0x0a0c0e)
  }
  // Open steel-rack storage bays along the western service strip (north gate stays clear).
  const rackZs=[-80,-65,-23,-9,12,26,40,57,71]
  for(let idx=0;idx<rackZs.length;idx++){
    const z=rackZs[idx]
    rect(-137,z,10.6,12.2,-.145,0x5c6266)
    for(const s of side){
      slab(0x72787d,-137,.08,z+s*5.98,10.6,.16,.26)
      slab(0x72787d,-137+s*5.18,.08,z,.26,.16,11.7)
      for(const cz of [-5.8,5.8]){
        pipe(ochre,-137+s*5.05,.5,z+cz,.16,1)
        pipe(0x282e34,-137+s*5.05,.82,z+cz,.17,.18)
      }
    }
    // Structural steel cradle sleepers and vertical retention stanchions.
    for(const dz of [-3.6,0,3.6]){
      box(0x343a41,-137,.13,z+dz,9.6,.26,.32)
      for(const s of side){
        box(0x3e454d,-137+s*4.6,1.28,z+dz,.28,2.55,.28)
        box(ochre,-137+s*4.6,2.62,z+dz,.32,.2,.32)
      }
    }
    if(idx%3===1){
      // Heavy H-beam / box-girder mast blank bundles on dunnage sleepers.
      const tiers=2+(idx%2)
      for(let k=0;k<tiers;k++){
        const y=.44+k*.74
        for(const dz of [-2.4,2.4])box(0x665643,-137,y-.19,z+dz,8.6,.14,.24)
        for(let j=0;j<4;j++){
          box((j+k)%2?0x58616a:0x767f87,-140.1+j*2.05,y,z,1.35,.52,9.8)
          box(0x3e454d,-140.1+j*2.05,y,z,1.42,.18,9.84)
        }
        for(const dz of [-3.1,3.1])box(ochre,-137,y+.22,z+dz,8.2,.18,.22)
      }
    }else{
      // Heavy mill-scale steel plate stacks with timber dunnage and lifting straps.
      const tiers=2+((idx+1)%3)
      for(let k=0;k<tiers;k++){
        const y=.46+k*.52
        for(const dz of [-2.9,0,2.9])box(0x665643,-137,y-.19,z+dz,8.7,.14,.24)
        for(let j=0;j<5;j++){
          const tone=[0x4b535c,0x687078,0x818890][(j+k+idx)%3]
          box(tone,-140.4+j*1.7,y,z,1.52,.34,10.0)
        }
        for(const dz of [-3.0,3.0])box(ochre,-137,y+.2,z+dz,8.6,.16,.24)
      }
    }
    contact(-137,z,10.2,11.6,2.2)
  }
  // Wheel paths, stop blocks and an inspection rectangle on the test apron.
  for(const x of [99,109]){
    for(const a of side){
      paint.rect(x+3.6*a,79,.26,23,-.067,0xc4c0a9)
      paint.rect(x+1.68*a,79,.92,20,-.074,0x404548)
      slab(0x292e32,x+1.68*a,.045,68.8,1.4,.34,.47)
      slab(ochre,x+1.68*a,.223,68.8,.66,.038,.46)
    }
    paint.rect(x,67.5,7.25,.21,-.067,0xc4c0a9)
    paint.rect(x,90.5,7.25,.21,-.067,0xc4c0a9)
    for(let j=0;j<7;j++)paint.rect(x,70+3*j,.24,1.41,-.066,0x959a9c)
  }
  for(const bx of [95.1,112.9]){
    pipe(ochre,bx,.52,90.6,.16,1.04)
    pipe(0x282e34,bx,.86,90.6,.17,.18)
  }
  slab(0x6e747a,104,.1,67.2,2.2,.2,1.2)
  box(0x535b63,104,.98,67.2,1.7,1.56,.88)
  box(0x363d44,104,1.08,67.66,1.24,.76,.08)
  glow(0x5ee0bd,104,1.58,67.68,.92,.14,.06)
  const flowTick={value:0}
  function flowMesh(width,y,mat,order){
    const positions=[],uvs=[],colors=[]
    for(const [name,line] of Object.entries(pathsOnSite)){
      const p=rounded(line,9),c=new T.Color(name==='inbound'?0x669fff:0x68ead1)
      const a=offset(p,-width/2),b=offset(p,width/2)
      let dist=0
      for(let i=1;i<p.length;i++){
        const next=dist+length(p[i-1],p[i])
        const verts=[[a[i-1],dist,0],[b[i-1],dist,1],[b[i],next,1],[a[i-1],dist,0],[b[i],next,1],[a[i],next,0]]
        for(const [pt,u,v] of verts){
          positions.push(pt[0],y,pt[1])
          uvs.push(u,v)
          colors.push(c.r,c.g,c.b)
        }
        dist=next
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const mesh=new T.Mesh(geo,mat)
    mesh.renderOrder=order
    route.add(mesh)
    return mesh
  }
  const routeVertex='attribute vec3 color;varying vec2 vUv;varying vec3 vCol;void main(){vUv=uv;vCol=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
  flowMesh(2.7,.135,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.NormalBlending,
    uniforms:{tick:flowTick},vertexShader:routeVertex,
    fragmentShader:`varying vec2 vUv;varying vec3 vCol;uniform float tick;
      void main(){
        float across=exp(-pow((vUv.y-.5)*3.4,2.));
        float phase=fract(vUv.x/26.-tick*.58);
        float comet=pow(phase,4.2)*smoothstep(1.,.90,phase);
        float wave=.55+.45*sin((vUv.x/18.-tick*1.05)*6.2831853);
        vec3 col=mix(vCol,vec3(.92,1.,1.),comet*.45);
        float alpha=across*(.18+.16*wave+.42*comet);
        gl_FragColor=vec4(col,alpha);
      }`
  }),3)
  flowMesh(1.75,.158,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.NormalBlending,
    uniforms:{tick:flowTick},vertexShader:routeVertex,
    fragmentShader:`varying vec2 vUv;varying vec3 vCol;uniform float tick;
      float band(float p,float c,float w){return smoothstep(w,w*.28,abs(p-c));}
      void main(){
        float cv=abs(vUv.y-.5)*2.;
        float core=smoothstep(.17,.05,cv);
        float p1=fract(vUv.x/26.-tick*.58);
        float streak=pow(p1,5.)*smoothstep(1.,.90,p1);
        float ap=fract((vUv.x+cv*1.35)/15.-tick*.82);
        float chev=max(band(ap,.56,.058),band(ap,.40,.058)*.72)*smoothstep(1.,.76,cv);
        float glow=max(core*(.68+.32*streak),chev*.96);
        vec3 col=mix(vCol,vec3(.96,1.,1.),max(chev*.58,core*streak*.65));
        gl_FragColor=vec4(col,glow);
      }`
  }),4)
  const outline=surfacing(survey,new T.MeshBasicMaterial({transparent:true,opacity:.84,depthWrite:false}))
  outline.strip(fence,.54,.13,0xe8c278)
  outline.finish()
  ground.finish();paint.finish();shade.finish();finish()
  return (s,d,t=0)=>{
    estate.visible=s.dispatchView||d>44||s.route||s.office||s.stage===2&&s.selected!==6&&s.u>=.8
    outskirts.visible=d>180
    route.visible=!!(s.page===0?(s.top||s.flow||s.layer===2):s.flow&&!s.route&&!s.dispatchView)
    if(route.visible)flowTick.value=t
    survey.visible=s.page===0&&s.top
  }
}
