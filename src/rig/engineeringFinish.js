import * as T from 'three'
import {studioEnvironment} from './productFinish'

// One square metre of low-pile contract carpet, four quarter-turned tiles.
// A short yarn run gives the fibres direction without baking in long stripes.
function* floorFabric(){
  const size=512,half=size/2,rgba=new Uint8Array(size*size*4)
  let seed=314159
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
  const yarn=new Float32Array(half*half)
  for(let i=0;i<yarn.length;i++)yarn[i]=noise()
  for(let y=0;y<size;y++){
    if(y%64===0)yield
    for(let x=0;x<size;x++){
      const a=x%half,b=y%half,turn=(x<half)!==(y<half)
      const u=turn?b:a,v=turn?a:b,idx=(v>>2)*half+u
      const joint=Math.min(a,b,half-1-a,half-1-b)
      const shade=15*noise()+17*yarn[idx]+5*yarn[(v>>4)*half+(u>>1)]
        +(turn?1:-1)-(joint===0?8:joint===1?3:0)
      const k=4*(y*size+x)
      rgba[k]=136+shade;rgba[k+1]=145+shade;rgba[k+2]=148+shade;rgba[k+3]=255
    }
  }
  const map=new T.DataTexture(rgba,size,size)
  map.name='Office carpet · 1 m'
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.anisotropy=8;map.generateMipmaps=true;map.needsUpdate=true
  return map
}

// The plant owns the environment, steel finishes and original PBR maps.
// Local UV transforms and office-specific laminates stay with this floor.
export function* engineeringFinish(scene,snapshot,texture,rand){
  const plant=snapshot.plant,owned=new Set()
  scene.environment=plant?.environment||studioEnvironment()
  if(!plant?.environment)owned.add(scene.environment)
  scene.environmentIntensity=.61
  const tile=plant?.floor.clone()||new T.MeshStandardMaterial({color:0x757e82})
  tile.color.setHex(0xabb3b7)
  tile.metalness=.025;tile.roughness=.48
  if(plant){
    // Pale aggregate instead of multiplying the corridor by dark concrete
    // albedo. Use the plant map only for microscopic surface roughness.
    const flecks=texture(512,512,g=>{
      g.fillStyle='#d6d7d7';g.fillRect(0,0,512,512)
      let seed=271
      const point=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
      for(let n=0;n<16000;n++){
        g.fillStyle=['#84919881','#f7f6edc2','#73818b43','#eee9dcc0'][n%4]
        g.fillRect(point()*512,point()*512,.5+point()*2.7,.6+point()*2)
      }
    })
    flecks.wrapS=flecks.wrapT=T.RepeatWrapping
    flecks.repeat.set(.68,.68);tile.map=flecks;owned.add(flecks)
    // Direct department previews can mount before the plant's JPEG arrives.
    // Share its source, but defer the office UV variant's first GPU upload.
    const source=plant.floor.roughnessMap
    const map=new T.Texture()
    map.source=source.source
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=8;map.repeat.set(.32,.32)
    if(map.image)map.needsUpdate=true
    else tile.onBeforeRender=()=>{
      if(!map.image)return
      map.needsUpdate=true
      delete tile.onBeforeRender
    }
    tile.roughnessMap=map;owned.add(map)
    tile.bumpMap=tile.roughnessMap;tile.bumpScale=.0006
  }
  const carpet=yield* floorFabric()
  const weave=[0x8c979c,0x939ca2,0x848f93].map(color=>new T.MeshStandardMaterial({
    color,map:carpet,bumpMap:carpet,bumpScale:.00045,metalness:.025,roughness:.94
  }))
  const grain=texture(512,128,g=>{
    g.fillStyle='#c9a882';g.fillRect(0,0,512,128)
    for(let i=0;i<1700;i++){
      g.fillStyle=rand()<.45?'#6c402417':'#f0ead615'
      g.fillRect(rand()*512-64,rand()*128,12+rand()*170,rand()*1.2)
    }
  })
  grain.generateMipmaps=true;grain.anisotropy=8
  const oak=new T.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.001,roughness:.44,metalness:.025})
  const materials=new Map([[0xbe9063,oak]])
  if(plant){
    materials.set(0x8497a1,plant.alloy)
    materials.set(0x162331,plant.graphite)
    materials.set(0x688eaa,plant.iron)
    materials.set(0xe77834,plant.arm)
    materials.set(0x405965,plant.base)
    materials.set(0x416070,plant.iron)
  }
  // A short-range ambient contact pass under furniture. One texture is
  // sufficient for a rectangular foot or a round plinth.
  const plane=new T.PlaneGeometry(),dark=[contactShadow(false),contactShadow(true,.08)]
  // Under chairs and people, daylight reaches between the legs. A solid
  // dark core here reads as a plinth, especially from the overview.
  dark[1].opacity=.68
  function contact(parent,x,z,w,d,round=false,y=.006){
    const m=new T.Mesh(plane,dark[+round])
    m.position.set(x,y,z);m.rotation.x=-Math.PI/2;m.scale.set(w,d,1);parent.add(m)
    return m
  }
  return {tile,weave,materials,contact,partitions:[],pendants:[],owned,dispose:()=>owned.forEach(m=>m.dispose())}
}

export function contactShadow(round,inner=.53){
  const d=128,arr=new Uint8Array(d*d*4)
  for(let j=0;j<d;j++)for(let i=0;i<d;i++){
    const u=Math.abs(2*(i+.5)/d-1),v=Math.abs(2*(j+.5)/d-1)
    const radius=round?Math.hypot(u,v):Math.hypot(Math.max(0,u-.5),Math.max(0,v-.5))+.5
    arr.set([255,255,255,Math.round(179*(1-T.MathUtils.smoothstep(radius,inner,1)))],(j*d+i)*4)
  }
  const tex=new T.DataTexture(arr,d,d)
  tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
  return new T.MeshBasicMaterial({map:tex,color:0x03080b,transparent:true,depthWrite:false})
}

// CAD displays in the same dark glass finish as the plant's planning wall.
// Each discipline has its own drawing rather than a generic graph.
export function drawing(g,i,profile){
  const line=(pts,c='#9bdacc',w=2)=>{
    g.strokeStyle=c;g.lineWidth=w;g.beginPath()
    pts.forEach(([x,y],k)=>g[k?'lineTo':'moveTo'](x,y));g.stroke()
  }
  function ring(x,y,r){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()
  }
  const copper='#efb972',pale='#d2e5e3',fine='#629997'
  g.fillStyle=pale;g.font='16px monospace'
  if(i===0){
    for(const offset of [0,246]){
      g.save();g.translate(30+offset,70)
      if(!offset){
        line([[24,198],[33,190],[137,190],[152,199],[152,212],[140,220],[34,220],[24,211],[24,198]])
        for(let j=0;j<7;j++)ring(40+j*16,205,6)
        g.strokeRect(22,148,102,38);g.strokeRect(31,155,41,17)
        line([[93,179],[93,133],[115,133],[125,149],[125,179],[93,179]],pale)
        for(let j=0;j<9;j++)line([[34+j*4,157],[34+j*4,169]],fine,1)
        line([[120,158],[164,76],[166,126],[138,171],[113,171]],copper,4)
        line([[173,180],[173,10],[161,10],[161,186],[173,180]],pale,3)
        line([[72,146],[159,11],[188,10],[188,218]],fine)
        line([[183,80],[183,206]],copper,4)
        g.strokeRect(177,199,20,24);g.strokeRect(154,110,40,32)
      }else{
        for(const s of [-1,1]){
          g.strokeRect(111+s*49-14,177,28,44)
          line([[111+s*8,184],[111+s*62,184],[111+s*62,142],[111+s*10,142]],pale)
          line([[111+s*7,143],[111+s*7,15],[111,15],[111,211]],copper)
        }
        g.strokeRect(66,120,29,47);g.strokeRect(89,103,44,30);g.strokeRect(100,199,21,24)
      }
      line([[9,230],[213,230]],fine,1);line([[5,221],[5,21]],fine,1)
      g.fillText(offset?'FRONT':'SIDE',17,253)
      g.restore()
    }
  }else if(i===1){
    for(let k=0;k<3;k++){
      g.save();g.translate(30,79+k*79)
      const pts=profile.map(([x,y])=>[x*.84,y*.84])
      line([...pts,pts[0]],k===1?copper:pale,2)
      for(const x of [19,pts.reduce((a,p)=>Math.max(a,p[0]),0)-17])ring(x,18,5)
      g.restore()
    }
  }else{
    line([[50,284],[493,284]],fine,2)
    line([[115,282],[115,240],[180,116],[326,178],[353,216]],pale,10)
    for(const [x,y] of [[115,240],[180,116],[326,178]])ring(x,y,16)
    line([[353,205],[387,247],[492,247]],copper,3)
    for(let j=0;j<17;j++)ring(241+15*j,249,3)
  }
  g.font='600 16px monospace'
  const lines=i===0?['CAD    / A','TRACKS','HOUSE','LINKAGE','DRIVE','KELLY']:i===1?['JIG    / 01','LOCATE','CLAMP','ALIGN','GAP','TACK']:['ROBOT / 03B','TCP','AXIS 1','AXIS 2','AXIS 3','SEAM']
  lines.forEach((s,n)=>{
    g.fillStyle=n===0?copper:pale;g.fillText(s,561,92+n*39)
    if(n){g.fillStyle='#284651';g.fillRect(561,99+n*39,157,4);g.fillStyle='#8dd8c6';g.fillRect(561,99+n*39,81+n*13,4)}
  })
}
