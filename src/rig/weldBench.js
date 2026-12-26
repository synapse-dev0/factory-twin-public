import * as T from 'three'
import {batch,box,group,mesh,shaft,side,tube,P,decal} from '../workshop'
import {contacts} from './shopDetails'

// Built around the actual 1.84 x .89 m shoe. Keep the front clear for
// the supplementary pass and run welding return leads down the end faces.
export function datumBench(root,m){
  const bench=group(root)
  bench.name='Sheave datum bench'
  const bed=P(0x303e49,.55,.44,{roughnessMap:m.rough})
  const face=P(0x555d63,.69,.58,{roughnessMap:m.rough,bumpMap:m.rough,bumpScale:.00026})
  const rail=P(0x283039,.66,.52)
  const toe=P(0xd98c10,.28,.43,{roughnessMap:m.rough})
  const holes=new T.RingGeometry(.013,.017,20)
  const feet=[]
  for(const s of side){
    for(const d of side){
      const x=1.17*s,z=.49*d
      feet.push([x,z,.61,.53])
      box(bench,bed,x,.32,z,.168,.55,.168,.007)
      box(bench,rail,x,.035,z,.37,.064,.31,.007)
      box(bench,face,x,.076,z,.244,.026,.236)
      for(const a of side)for(const b of side){
        shaft(bench,m.iron,x+a*.143,.071,z+b*.112,.028,.012)
        shaft(bench,m.lathe,x+a*.143,.092,z+b*.112,.022,.033,'y',true)
      }
    }
    box(bench,bed,0,.26,s*.49,2.25,.112,.088)
    box(bench,bed,s*1.17,.26,0,.088,.112,1.)
    box(bench,rail,0,.55,s*.516,2.92,.14,.2,.009)
    box(bench,toe,0,.565,s*.621,2.85,.057,.012)
    // A series of bored reference lands and countersinks on the vertical faces.
    for(let j=-14;j<=14;j++){
      shaft(bench,m.carbon,j*.1,.662,s*.7005,.016,.002,'z')
      const rim=mesh(bench,holes,face,j*.1,.662,s*.702)
      if(s<0)rim.rotation.y=Math.PI
      if(j!==0&&j%4===0)shaft(bench,m.lathe,j*.1,.565,s*.632,.015,.021,'z',true)
    }
  }
  contacts(bench,feet,.009)
  box(bench,bed,0,.658,0,3.04,.116,1.4,.009)
  // T slots have a real depth. Each row of bushings sits on a separate land.
  for(let i=-3;i<=3;i++){
    const z=i*.2
    box(bench,face,0,.724,z,3.04,.022,.19,.003)
    for(let j=-14;j<=14;j++){
      const x=j*.1
      if(Math.abs(x)>.52&&Math.abs(x)<.96)continue
      shaft(bench,m.carbon,x,.7353,z,.0135,.001)
      mesh(bench,holes,m.lathe,x,.736,z).rotation.x=-Math.PI/2
    }
  }
  for(const s of side){
    for(let i=-6;i<=6;i++){
      shaft(bench,m.carbon,1.52*s,.661,i*.1,.016,.002,'x')
      mesh(bench,holes,m.lathe,1.522*s,.661,i*.1).rotation.y=s*Math.PI/2
    }
    // Bus lug bolted to the side of the subplate with a flexible copper braid.
    box(bench,m.copper,s*1.196,1.022,0,.014,.067,.116,.003)
    for(const d of side){
      shaft(bench,m.iron,s*1.208,1.022,d*.036,.017,.01,'x')
      shaft(bench,m.lathe,s*1.22,1.022,d*.036,.012,.018,'x',true)
    }
    tube(bench,m.copper,[[1.2*s,1.023,0],[1.24*s,1.023,0],[1.281*s,1.016,0]],.014)
    shaft(bench,rail,1.283*s,1.014,0,.023,.05,'x')
    tube(bench,m.cable,[[s*1.296,1.014,0],[s*1.46,.955,0],[s*1.59,.747,0],[s*1.59,.5,-.045],[s*1.34,.27,-.24],[s*1.26,.135,-.63],[s*1.32,.026,-1.02],[s*1.65,.022,-1.39],[s*2.12,.022,-1.57],[s*2.88,.10,-1.76]],.019,48)
    for(const d of side){
      // Pin retainers, pressure pads and threaded ends, with real clearances.
      const x=1.039*s,z=.299*d
      shaft(bench,rail,x,1.231,z,.048,.013)
      shaft(bench,face,x,1.246,z,.043,.018)
      shaft(bench,m.iron,x,1.309,z,.021,.04)
      for(let j=0;j<6;j++)shaft(bench,m.alloy,x,1.3+.005*j,z,.022,.0018)
      shaft(bench,m.iron,.876*s,1.173,z,.027,.016)
      shaft(bench,face,.876*s,1.168,z,.035,.006)
      box(bench,face,s*1.065,1.178,z,.068,.009,.121)
      for(let j=0;j<4;j++)box(bench,bed,s*(1.02+j*.015),1.2262,z,.005,.001,.111)
    }
    box(bench,rail,s*.74,.751,0,.41,.032,1.402)
    for(const d of side){
      box(bench,face,s*.74,.767,d*.568,.426,.002,.25,.003)
      for(const a of side)shaft(bench,m.lathe,s*.74+a*.148,.988,d*.561,.028,.026,'y',true)
    }
  }
  decal(bench,'SF   /   01',0,.562,.629,.241,.054,'#e6e7dc','front','#192228')
  // Batch by buffer and material. The tiny bores only receive shadows.
  batch(bench)
  bench.traverse(o=>{if(o.isInstancedMesh&&o.count>40)o.castShadow=false})
}
