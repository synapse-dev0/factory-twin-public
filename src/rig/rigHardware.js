import * as T from 'three'
import {mergeGeometries,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {finishGeometry} from './productFinish.js'

// Fittings live in the drawing's local millimetres. The line and the first
// level use the same tooling, in metres, at the installed drawing datum.
// No fitting receives a separate BOM number or a separate pick target.
const sides=[-1,1],tau=2*Math.PI,up=new T.Vector3(0,1,0)
const v=a=>new T.Vector3(...a)
function fixture(put){
  function solid(kind,g,x=0,y=0,z=0){
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    g.translate(x,y,z)
    put(kind,g)
    return g
  }
  const box=(k,w,h,d,x=0,y=0,z=0,r=0)=>solid(k,r?
    new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z)
  function rod(k,start,end,r,n=12,r2=r){
    const a=v(start),b=v(end),delta=b.clone().sub(a)
    const g=new T.CylinderGeometry(r2,r,delta.length(),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
    return solid(k,g,...a.lerp(b,.5).toArray())
  }
  const disc=(k,r,h,x,y,z,n=20)=>solid(k,new T.CylinderGeometry(r,r,h,n),x,y,z)
  const bolt=(x,y,z,s,r=15)=>rod('zinc',[x,y,z],[x,y,z+s*r*.77],r,6)
  function hose(k,points,r,n=18,steps=8){
    const c=new T.CatmullRomCurve3(points.map(v))
    return solid(k,new T.TubeGeometry(c,n,r,steps))
  }
  function web(k,profile,d,z,r=3){
    const outline=new T.Shape(profile.map(p=>new T.Vector2(...p)))
    outline.closePath()
    const g=new T.ExtrudeGeometry(outline,{depth:d-2*r,bevelEnabled:r>0,bevelThickness:r,bevelSize:r,bevelSegments:1})
    return solid(k,g,0,0,z-d/2+r)
  }
  // Each hose terminates in a crimp sleeve with a separate steel hex.
  function ferrule(a,b,r){
    const t=f=>a.map((x,i)=>x+(b[i]-x)*f)
    rod('cast',a,b,r*1.27)
    rod('steel',t(.08),t(.67),r*1.33)
    rod('zinc',t(.72),t(.96),r*1.56,6)
  }
  // Separate inner wall, faces and bevels to retain crisp machined edges.
  function collar(k,R,r,y,h,bevel=4){
    const b=Math.min(bevel,h*.33,(R-r)*.32),l=y-h/2,u=y+h/2
    const section=[[r,l+b],[r+b,l],[R-b,l],[R,l+b],[R,u-b],[R-b,u],[r+b,u],[r,u-b],[r,l+b]]
    const shell=[]
    for(let i=1;i<section.length;i++){
      const line=section.slice(i-1,i+1).map(p=>new T.Vector2(...p))
      shell.push(new T.LatheGeometry(line,48))
    }
    return solid(k,mergeGeometries(shell))
  }
  return {box,rod,disc,bolt,hose,web,ferrule,solid,collar}
}

// A transparent, framed cab replaces the former solid block. The seat and
// controls are fixed to the floor. The guard travels with the front screen.
function cabinBase({box,rod,disc,hose}){
  box('frame',1810,52,1260,0,343,0,16)
  box('rubber',771,30,871,384,380,0,12)
  box('cast',480,163,482,-212,449,0,25)
  for(let i=0;i<5;i++)box('rubber',513,29,504,-206,462+i*34,0,13)
  box('gunmetal',550,65,594,-173,639,0,25)
  box('recess',560,152,568,-147,713,0,65)
  box('cast',419,64,411,-115,781,0,29)
  box('rubber',158,608,529,0,0,0,64).rotateZ(.16).translate(-409,998,0)
  box('cast',61,503,388,0,0,0,29).rotateZ(.16).translate(-320,1016,0)
  box('rubber',155,159,350,-471,1394,0,49)
  for(const s of sides){
    const z=s*401
    box('frame',561,388,159,-116,617,z,35)
    box('gunmetal',531,59,186,-99,829,z,24)
    box('rubber',272,56,157,-216,874,z,27)
    rod('steel',[80,858,z],[34,1017,z],13)
    rod('rubber',[48,987,z],[38,1070,z],35)
    disc('safety',13,10,38,1072,z)
    rod('cast',[505,382,s*95],[448,518,s*95],18)
    box('gunmetal',194,25,88,0,0,0,9).rotateZ(.47).translate(467,516,s*95)
  }
  hose('frame',[[507,373,-509],[609,626,-517],[585,941,-522],[481,1054,-508]],27)
  box('rubber',88,333,376,528,1126,-489,25)
  box('glass',11,246,314,480,1144,-489,5)
  for(let i=0;i<6;i++)box(i===1?'safety':'blasted',14,15,23,479,995,-604+i*44)
}
function cabGuard({box,rod,bolt}){
  for(const s of sides){
    const z=s*575
    rod('frame',[97,-749,z],[43,751,z],28)
    box('frame',102,69,57,52,-696,z,8)
    box('frame',75,61,53,32,726,z,8)
    for(const y of [-690,699])bolt(39,y,z+s*32,s,17)
  }
  for(const y of [-701,-316,683])box('frame',49,52,1190,71-y*.037,y,0,8)
  for(let j=-5;j<=5;j++)rod('frame',[95,-690,j*101],[46,700,j*101],12,8)
  rod('rubber',[26,-680,-362],[23,423,38],14,9)
  rod('rubber',[24,-442,-130],[25,547,141],20,9)
}
function roof({box,rod,disc},installed){
  for(const s of sides){
    box('frame',1827,37,40,45,99,656*s)
    for(const x of [-718,805])box('cast',69,57,62,x,111,651*s)
    box('frame',91,89,188,1095,32,464*s,18)
    for(let k=-1;k<=1;k++)rod('lamp',[1138,42,464*s+k*51],[1149,42,464*s+k*51],21)
  }
  for(let i=0;i<12;i++)rod('frame',[-816+151*i,134,-650],[-816+151*i,134,650],12,8)
  box('rubber',222,25,1290,1009,-63,0,10)
  if(installed)return
  disc('cast',89,48,-731,113,506)
  disc('safety',64,104,-731,189,506)
  disc('lamp',54,12,-731,243,506)
}
function ballast({box,rod},installed){
  for(const s of sides){
    const z=s*1280
    // The amber decals sit 5 mm proud of the paint. Give the assembled
    // and exploded counterweights the same graphite contrast panel.
    box('frame',650,458,10,-105,-170,1929*s,4)
    if(installed){
      box('recess',51,102,285,-539,238,z,23)
      box('lamp',33,56,218,-557,238,z,15)
    }
    // Low rear reflectors and recessed lifting sockets on the counterweight.
    box('frame',36,154,446,-536,-412,z,18)
    box('bodyPaint',26,108,264,-556,-412,z+61*s,12)
    box('safety',24,104,101,-555,-412,z-132*s,9)
    for(let j=-2;j<=2;j++)box('wear',6,5,202,-569,-412+j*17,z+61*s)
    const at=658*s
    rod('bodyPaint',[-526,0,at],[-562,0,at],101,28)
    rod('cast',[-562,0,at],[-574,0,at],69,24)
    rod('recess',[-574,0,at],[-581,0,at],49,24)
  }
}
function engineDoor({box,rod,bolt},installed){
  // Embossed lip, gasket and slotted inlet on each service door.
  for(const s of sides){
    const z=s*1680
    for(const y of [-471,485]){
      box('frame',1860,19,19,-81,y,z+9*s)
      for(const x of [-920,732])bolt(x,y,z+20*s,s,15)
    }
    for(let j=0;j<4;j++){
      const y=-385+j*245
      box('cast',43,122,45,807,y,z+s*23,7)
      rod('zinc',[824,y-37,z+s*47],[824,y+37,z+s*47],12)
    }
    box('frame',51,153,30,951,101,z+s*12,13)
    box('zinc',16,93,24,950,99,z+s*30,6)
    if(!installed)for(let i=0;i<12;i++)
      box('cast',1560,26,19,-151,-351+i*66,z+s*7)
  }
}
function coolingPack({box,rod,disc,hose},installed){
  // The loose exhaust is a separate drawing. Keep the socket on the cover.
  const x=installed?-570:-500,z=installed?-651:-670
  disc('frame',187,70,x,94,z)
  disc('cast',152,286,x,244,z)
  for(const y of [124,369])disc('steel',156,21,x,y,z)
  if(installed)exhaust({rod,hose},[x,751,z])
  disc('cast',196,96,643,130,607)
  disc('frame',111,197,643,264,607)
  disc('cast',179,52,643,366,607)
  disc('frame',147,32,643,408,607)
  for(let j=0;j<10;j++)box('frame',23,73,25,534+j*24,180,773)
  if(!installed){
    for(const s of sides){
      const z=s*1169
      hose('zinc',[[-948,48,z],[-948,545,z],[-883,637,z],[-677,650,z],[719,650,z],[933,594,z],[951,48,z]],28)
      for(const x of [-265,334])rod('zinc',[x,46,z],[x,646,z],19)
    }
  }
}
function exhaust({rod,hose},at=[0,385,0]){
  const [x,top,z]=at
  rod('gunmetal',[x,top-50,z],[x,top+14,z],105,28)
  hose('gunmetal',[[x,top,z],[x-8,top+55,z],[x-51,top+111,z],[x-125,top+151,z],[x-192,top+179,z]],98,15,28)
  rod('zinc',[x-178,top+173,z],[x-205,top+184,z],104,28)
  rod('recess',[x-205,top+184,z],[x-209,top+186,z],86,28)
}
function walkway({box,rod,hose}){
  for(const s of sides){
    const z=s*1851
    box('frame',5098,83,334,-346,120,z,14)
    box('blasted',5002,24,330,-347,171,z)
    for(let i=0;i<39;i++)box('cast',66,7,218,-2776+i*127,186,z)
    for(const x of [-2677,-1351,-176,1193,1945]){
      box('frame',79,226,301,x,28,z,8)
      rod('zinc',[x,42,z+s*144],[x,42,z+s*166],21,6)
    }
    const rail=s*1987
    const stop=s===1?507:2026
    hose('frame',[[-2774,190,rail],[-2774,830,rail],[-2712,933,rail],[-2468,948,rail],[stop-151,948,rail],[stop,890,rail],[stop,190,rail]],26,32)
    for(let x=-1747;x<stop-320;x+=1032)rod('frame',[x,190,rail],[x,944,rail],21)
    rod('frame',[-2774,531,rail],[stop,531,rail],18)
    for(const x of [-2774,stop])box('safety',84,49,81,x,210,rail,5)
  }
}

// The rotary-drive buffer is made of separate helical compression springs.
// Keep the centre hollow so that the Kelly bar passes through the socket.
function gearHead({collar,box,disc,rod}){
  // The through-bore clears the 384 mm Kelly shaft and both drive keys.
  // Both support brackets end at the back of the housing, clear of the bore.
  for(const y of [3565,4611]){
    box('bodyPaint',711,367,1259,-661,y,0,46)
    collar('bodyPaint',677,249,y,408,19)
    collar('frame',621,249,y+228,71,6)
    collar('gunmetal',575,241,y-214,36)
    collar('steel',336,236,y+267,29)
    collar('bodyPaint',687,632,y+123,42,6)
    collar('bodyPaint',687,632,y-133,41,6)
    for(let i=-4;i<=4;i++){
      const a=i*tau/16
      box('bodyPaint',78,285,78,0,y,666,13).rotateY(a+Math.PI/2)
    }
  }
  collar('frame',361,232,4128,629,10)
  collar('cast',431,354,4156,386,12)
  for(const y of [3984,4295])collar('gunmetal',472,416,y,47,6)
  for(let j=0;j<12;j++)box('cast',51,294,89,0,4139,431,8).rotateY(j*tau/12)
  for(const s of sides){
    const z=590*s
    disc('bodyPaint',250,330,-326,4216,z)
    disc('frame',270,330,-326,4536,z)
    for(let j=0;j<7;j++)disc('gunmetal',225,23,-326,4785+42*j,z)
    for(const k of sides){
      rod('steel',[-326,5078,z+k*120],[-326,5320,z+k*120],29,8)
      disc('frame',51,28,-326,5326,z+k*120,6)
    }
  }
}
function buffer({disc,solid,rod,box,collar},installed){
  const pitch=installed?432:687,extent=installed?476:393
  const half=extent/2
  if(installed){
    collar('bodyPaint',327,232,0,extent)
    for(const s of sides){
      collar('bodyPaint',555,232,s*(half+23),49)
      collar('cast',524,232,s*(half+52),18)
    }
    collar('bodyPaint',324,232,half+134,147,11)
    collar('steel',301,232,half+221,36)
  }
  const n=16
  for(let i=0;i<n;i++){
    const angle=(i+.5)*tau/n
    const x=pitch*Math.sin(angle),z=pitch*Math.cos(angle)
    const coilRadius=installed?59:57
    const pts=[]
    const turns=7,segments=turns*10
    for(let j=0;j<=segments;j++){
      const a=j*tau/10
      pts.push(new T.Vector3(x+coilRadius*Math.cos(a),(j/segments-.5)*(extent-51),z+coilRadius*Math.sin(a)))
    }
    const spine=new T.CatmullRomCurve3(pts)
    solid('bodyPaint',new T.TubeGeometry(spine,segments,installed?18:15,6))
    disc('frame',32,extent,x,0,z,10)
    for(const s of sides){
      disc('cast',coilRadius+21,28,x,s*(half-13),z,12)
      if(installed)disc('zinc',36,33,x,s*(half+76),z,6)
      else box('bodyPaint',103,47,183,0,0,pitch-66).rotateY(angle).translate(0,s*(half+17),0)
    }
  }
  if(installed)for(let i=0;i<8;i++){
    const a=i*tau/8
    const x=322*Math.sin(a),z=322*Math.cos(a)
    rod('cast',[x,half+54,z],[x,half+189,z],17,8)
  }
}
function carriage({box,rod,bolt,hose,web,ferrule},installed){
  for(const s of sides){
    const z=623*s
    web('bodyPaint',[[-126,-844],[205,-844],[658,-539],[668,-390],[229,-563],[121,-201],[121,325],[186,480],[646,843],[589,987],[48,781],[-126,670]],96,z,9)
    box('frame',124,1802,146,-91,-7,z,16)
    for(const y of [-763,478,782]){
      const x=y===782?462:116
      rod('bodyPaint',[x,y,z-104],[x,y,z+104],117,26)
      rod('cast',[x,y,z+89*s],[x,y,z+124*s],82,24)
      rod('steel',[x,y,z+119*s],[x,y,z+137*s],46,24)
      for(let i=0;i<6;i++)bolt(x+64*Math.cos(i*tau/6),y+64*Math.sin(i*tau/6),z+123*s,s,10)
    }
    if(installed)continue
    for(let i=0;i<3;i++){
      const x=-51+i*76
      const z0=(497-i*86)*s
      hose('rubber',[[x,945,z0],[x,1042,z0],[258,1114-i*54,z0],[330+i*48,645,z0],[330+i*48,208,z0],[128,56,z0]],23)
      ferrule([128,56,z0],[68,56,z0],22)
    }
  }
}
function pressureLines({box,rod,hose,ferrule}){
  // A wide return loop accommodates the moving head. Each hose terminates
  // at the valve block or a motor, with spaced clamps across the bundle.
  for(const s of sides){
    // Rigid lugs support both ends of the flexible pressure loop.
    rod('frame',[3519,5097,s*590],[2959,5791,s*682],71)
    rod('cast',[2983,5778,s*658],[2983,6340,s*658],57)
    rod('frame',[2587,3763,s*691],[3541,3576,s*636],69)
    box('frame',341,362,652,2887,5787,s*753,36)
    box('cast',337,218,653,2893,6309,s*753,21)
    for(let j=0;j<5;j++){
      const z=s*(510+j*116),x=2740-j*18
      const p=[x,5920,z],q=[3890+j*40,4890,z*.79]
      hose('rubber',[p,[x,6320,z],[x-51,6712+j*161,z],[x+131,7122+j*161,z],
        [3171,7167+j*154,z],[3506+j*84,6937+j*140,z],[3657+j*102,6360,z],[3690+j*102,5730,z],
        [3722+j*83,5464,z*.96],[q[0],5117,z*.79],q],32,34)
      ferrule([x,6178,z],p,32)
      ferrule([q[0],5129,q[2]],q,32)
      rod('steel',[x,5759,z],[x,5923,z],53,6)
      hose('rubber',[[2751,5746,z],[2618,5482,z],[2712,5071,z],[2966,4424,z],[2811,3854,z],[2658,3792,z]],26,18)
      ferrule([2658,3792,z],[2527,3792,z],26)
    }
    for(const y of [6021,6428]){
      box('gunmetal',208,53,613,2696,y,746*s)
      box('aluminium',49,51,613,2606,y,746*s)
    }
    box('frame',228,341,666,2539,3792,745*s,18)
    for(let j=0;j<2;j++){
      const z=s*(736+60*j)
      hose('rubber',[[3610,4592,s*637],[3707,4375,z],[3897,4206,z],[4386,4088,z],[4580,3941,z],[4604,3751,z*.63]],24)
      ferrule([4604,3751,z*.63],[4604,3625,z*.63],24)
    }
  }
}
function cylinderPipes({box,rod,ferrule,hose},installed){
  const z=installed?142:168
  for(const s of sides){
    const x=s*964
    box('cast',110,86,166,x,z,0,9)
    for(const k of sides){
      rod('zinc',[x,z+24,k*44],[x,z+97,k*44],29,6)
      rod('gunmetal',[x,z+97,k*44],[x-83*s,z+97,k*44],26,8)
      ferrule([x-152*s,z+97,k*44],[x-43*s,z+97,k*44],16)
    }
  }
  for(const s of sides)hose('steel',[[-867,z+97,s*44],[-680,z+49,s*44],[521,z+49,s*44],[806,z+78,s*44],[867,z+97,s*44]],15,14)
  for(const x of [-487,432])box('frame',52,71,144,x,z+35,0,9)
}
function bucketLid({box,rod,disc,web,bolt}){
  // Radial webs transfer load from the square driver to the bucket lid.
  disc('frame',307,66,0,76,0,40)
  box('gunmetal',382,364,379,0,254,0,28)
  box('wear',431,99,427,0,399,0,18)
  box('recess',271,11,268,0,450,0,5)
  for(let i=0;i<6;i++){
    const a=i*tau/6
    web('cast',[[159,54],[551,54],[528,132],[235,386],[154,365]],43,0,6).rotateY(a)
    box('gunmetal',353,27,88,367,65,0,9).rotateY(a)
    const t=a+tau/12
    disc('gunmetal',52,17,443*Math.cos(t),58,443*Math.sin(t),12)
    disc('steel',33,20,443*Math.cos(t),66,443*Math.sin(t),6)
  }
  for(const s of sides){
    rod('steel',[0,294,s*186],[0,294,s*257],73,18)
    bolt(0,294,s*253,s,33)
  }
}
function bucketWall({web,disc,box,rod},installed){
  if(installed)for(const y of [-578,555])disc('cast',617,74,0,y,0,48)
  for(let j=0;j<10;j++){
    const a=j*tau/10
    web('wear',[[-44,-659],[37,-659],[86,-424],[61,-347],[15,-417]],39,603,4).rotateY(a)
    box('gunmetal',66,58,47,0,523,605,5).rotateY(a)
    rod('zinc',[0,523,627],[0,523,638],16,6).rotateY(a)
  }
}
function teeth({web,box,rod},installed){
  for(let j=0;j<10;j++){
    const a=j*tau/10
    box('cast',146,153,184,0,-91,540,16).rotateY(a)
    if(installed)web('wear',[[-114,-163],[62,-163],[17,-246],[-92,-246]],108,548,6).rotateY(a)
    rod('zinc',[0,-105,628],[0,-105,648],25,6).rotateY(a)
  }
}
function trackGuards({web,box,bolt,rod},installed){
  for(const s of sides){
    const z=(installed?388:306)*s
    web('cast',[[-2013,-163],[-1976,93],[-1515,155],[-1291,291],[1180,291],
      [1431,159],[1910,94],[2007,-151],[1725,-204],[-1612,-204]],54,z,5)
    for(let j=-1;j<2;j++){
      const x=j*814
      box('gunmetal',779,419,33,x,40,z+36*s,13)
      box('cast',740,381,40,x,44,z+45*s,15)
      for(const dx of [-310,310])for(const y of [-98,190])bolt(x+dx,y,z+s*67,s,23)
    }
    for(const x of [-1863,1763]){
      rod('frame',[x,-24,z],[x,-24,z+72*s],99,26)
      rod('steel',[x,-24,z+72*s],[x,-24,z+79*s],76,22)
      rod('recess',[x,-24,z+76*s],[x,-24,z+84*s],60,24)
    }
    for(let j=-4;j<=4;j++){
      const x=j*461
      box('frame',184,112,106,x,-209,z,12)
      for(const a of sides)bolt(x+54*a,-196,z+58*s,s,19)
    }
  }
}
function trackLink({box,rod},installed){
  for(const s of sides){
    const z=348*s
    box('gunmetal',189,86,84,0,-70,z)
    rod('cast',[78,-69,z-62],[78,-69,z+62],46,10)
    rod('zinc',[78,-69,z+62*s],[78,-69,z+71*s],26,8)
    if(!installed)box('wear',140,18,66,-7,36,z)
  }
}
function ladder({box,rod},installed,span){
  const length=span||4800
  for(const s of sides){
    if(installed){
      for(let i=0;i<9;i++){
        const y=(length-666)*(i/8-.5)
        // Captive adjustment sockets sit in the fixed side of the boom.
        rod('bodyPaint',[0,y,285*s],[0,y,332*s],89,20)
        rod('cast',[0,y,332*s],[0,y,337*s],65,20)
        rod('recess',[0,y,337*s],[0,y,342*s],52,20)
      }
      for(let j=0;j<2;j++)rod(j?'frame':'steel',[-204+j*49,-length/2+51,365*s],[-204+j*49,length/2-51,365*s],16,8)
    }
    for(let i=0;i<6;i++){
      const y=(length-610)*(i/5-.5)
      const x=installed?-180:0,z=(installed?358:46)*s
      box('cast',installed?126:68,41,55,x,y,z,4)
      rod('zinc',[x,y,z+22*s],[x,y,z+39*s],15,6)
    }
  }
}
function crown({rod,disc,bolt,box}){
  for(const s of sides){
    const z=397*s
    for(const [x,y,r] of [[3110,15430,325],[4249,15012,253]]){
      rod('frame',[x,y,z],[x,y,z+21*s],r*.73,32)
      rod('bodyPaint',[x,y,z+21*s],[x,y,z+39*s],r*.65,36)
      rod('steel',[x,y,z+41*s],[x,y,z+92*s],r*.38,28)
      for(let i=0;i<8;i++)bolt(x+Math.sin(i*tau/8)*r*.53,y+Math.cos(i*tau/8)*r*.53,z+39*s,s,17)
    }
    rod('frame',[2932,15815,z],[4210,15385,z],33)
    rod('cast',[2910,15550,z],[2932,15815,z],30)
    rod('cast',[4210,15385,z],[4380,15047,z],31)
  }
  box('frame',259,135,650,3235,15761,0,15)
  disc('frame',79,109,3509,15780,0)
  disc('safety',66,84,3509,15873,0)
}
function actuators({box,rod,hose,ferrule}){
  for(const s of sides){
    for(let i=0;i<4;i++){
      const z=(403+75*i)*s
      hose('rubber',[[538,2110,z],[240,2496,z],[411,3021,z],[922,3632,z],[1864,4902,z],
        [2135,5372,z],[2460,5634,z],[2742,5793,z]],22,24)
      ferrule([2611,5733,z],[2742,5793,z],24)
      ferrule([527,2110,z],[576,2034,z],21)
    }
    for(const [x,y] of [[455,3094],[1204,4039],[1993,5115]]){
      box('cast',118,48,366,0,0,0,6).rotateZ(-.64).translate(x,y,s*514)
      rod('zinc',[x,y,s*686],[x,y,s*727],25,6)
    }
  }
}
function motorUnions({rod,hose,ferrule}){
  for(const s of sides){
    const x=s*119
    rod('cast',[x,-131,-133],[x,-131,-242],53,12)
    ferrule([x,-131,-308],[x,-131,-216],30)
    hose('rubber',[[x,-131,-289],[x,-137,-373],[x,62,-381],[x,201,-292],[x,201,-138]],24,17)
    ferrule([x,201,-279],[x,201,-163],24)
  }
}
const fittings={
  'UP-01':walkway,'UP-02':ballast,'UP-03':engineDoor,'UP-04':coolingPack,'UP-06':kit=>exhaust(kit),'UP-07':cabinBase,'UP-08':cabGuard,'UP-11':roof,
  'DH-01':carriage,'DH-02':buffer,'DH-08':motorUnions,'LK-06':cylinderPipes,
  'KB-07':bucketWall,'KB-08':bucketLid,'KB-09':teeth,'TR-06':trackGuards,'TR-14':trackLink,
  'LM-12':ladder,'MM-12':ladder,'UM-12':ladder
}
export function withFittings(row,geometry,palette){
  const fn=fittings[row.id]
  if(!fn)return geometry
  if(!geometry.index)geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i))
  const pieces=[geometry]
  fn(fixture((k,g)=>pieces.push(finishGeometry(g,k,palette))),false,row.dims[1])
  const g=mergeGeometries(pieces)
  g.userData.fittings=pieces.length-1
  return g
}

// The same additions are attached to the moving assembly root. Consolidate
// all fittings for a given material into one draw per independent assembly.
// Yield at complete pieces so a projection can take over an in-progress
// background build without duplicating parts or mutating the parked fleet.
export function* dressRigSteps(units,palette){
  const meshes=units.map(()=>new Map())
  function mount(i,fn,x=0,y=0,z=0,angle=0,span){
    const pieces=[]
    fn(fixture((k,g)=>pieces.push([k,g])),true,span)
    for(const [k,g] of pieces){
      if(angle)g.rotateZ(angle)
      g.translate(x,y,z).scale(.001,.001,.001)
      if(!meshes[i].has(k))meshes[i].set(k,[])
      meshes[i].get(k).push(g)
    }
  }
  for(const s of sides){
    mount(0,trackGuards,0,655,s*1540)
    yield
    for(const k of sides){
      for(let j=-9;j<=9;j++){
        mount(0,trackLink,j*242.5,620+k*566,s*1540,k<0?Math.PI:0)
        if(j%5===0)yield
      }
      for(let j=0;j<8;j++){
        const a=(j+.5)*Math.PI/8
        mount(0,trackLink,k*(2304+566*Math.sin(a)),620+566*Math.cos(a),s*1540,-k*a)
      }
      yield
    }
    mount(2,cylinderPipes,806,3185,s*689,.966)
  }
  // Each replacement is made on this rig instance only. Source meshes are
  // shared by the simplified parked vehicles and remain untouched.
  for(const [i,material] of [[1,'Tempered'],[2,'Rubber'],[7,'Rubber'],[7,'Blackened'],[7,'BodyPaint']]){
    for(const o of units[i].children.slice())if(o.material?.name===material)o.removeFromParent()
  }
  // Smooth only the round stock. A 35° crease leaves hex heads and the
  // intersections of horizontal machined faces and cylinder walls sharp.
  for(const i of [0,1,2,6,7,8,9]){
    for(const o of units[i].children){
      if(!o.isMesh)continue
      o.geometry=toCreasedNormals(o.geometry.index?o.geometry:o.geometry.clone(),.61)
      o.geometry.userData.owned=true
      yield
    }
  }
  mount(1,walkway,-690,1720,0)
  mount(1,ballast,-3450,2260,0)
  yield
  mount(1,engineDoor,-2030,2510,0)
  yield
  mount(1,coolingPack,-1710,3235,-239)
  yield
  mount(1,cabinBase,1100,2150,1220)
  yield
  mount(1,cabGuard,2117,3200,1220)
  yield
  mount(1,roof,1090,4060,1220)
  yield
  mount(1,({box,rod,hose})=>{
    for(const s of sides){
      box('glass',1841,1460,21,1108,3190,1220+s*679,10)
      box('frame',72,1518,68,831,3198,1220+s*694,8)
      box('frame',1890,47,44,1118,3670,1220+s*694,7)
      box('frame',1890,53,50,1105,2685,1220+s*692,6)
      box('frame',67,1530,67,190,3198,1220+s*693,8)
      hose('steel',[[1784,2315,1220+s*714],[1784,2463,1220+s*789],[1771,3115,1220+s*793],[1771,3178,1220+s*708]],19)
    }
    box('glass',23,1489,1302,0,0,0,11).rotateZ(.046).translate(2077,3198,1220)
    box('glass',24,1453,1320,182,3173,1220,11)
    box('frame',215,1530,1350,55,3195,1220,22)
    box('frame',2076,59,1405,1120,2445,1220,14)
    for(const s of sides)rod('frame',[2130,2437,1220+s*651],[2044,3944,1220+s*651],38,10)
  })
  yield
  mount(2,actuators)
  yield
  for(const [i,mid,span] of [[3,3175,4950],[4,8050,4800],[5,12600,4300]]){
    mount(i,ladder,3119,mid,0,0,span)
    yield
  }
  mount(6,crown)
  yield
  mount(7,carriage,3593,4231,0)
  yield
  mount(7,pressureLines)
  yield
  mount(7,gearHead,4266,0,0)
  yield
  mount(7,buffer,4266,5113,0)
  yield
  mount(8,bucketWall,4263,879,0)
  yield
  mount(8,bucketLid,4263,1580,0)
  yield
  mount(8,teeth,4263,251,0)
  yield
  for(const [i,groups] of meshes.entries()){
    for(const [kind,geometries] of groups){
      const glass=kind==='glass',finish=palette[kind]
      const mat=new T.MeshStandardMaterial({...finish,transparent:glass,opacity:glass?.48:1,depthWrite:!glass})
      mat.name=kind
      const o=new T.Mesh(mergeGeometries(geometries),mat)
      o.name=units[i].name+' fittings '+kind
      o.geometry.userData.owned=true
      o.userData.hardware=true
      o.userData.glass=glass
      o.castShadow=!glass;o.receiveShadow=true
      units[i].add(o)
      yield
    }
  }
}
