import * as T from 'three'
import {plantJacket,plantSleeve} from './plantWorkwear.js'
import {features,hairSurface,tailor,lapels} from './staffDetail.js'

// Small parts are coloured in the vertex data so each animated bone can be
// instanced across the floor. Local up is +Y and the face looks down -Z.
const tau=Math.PI*2
const white=0xffffff,ink=0x192429
function sculpt(){
  const xyz=[],rgb=[],indices=[],col=new T.Color()
  function rings(rows,n,fn){
    const start=xyz.length/3
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const [x,y,z,c]=fn(j,i*tau/n)
      xyz.push(x,y,z)
      col.setHex(c)
      rgb.push(col.r,col.g,col.b)
      if(j===0)continue
      const k=start+(j-1)*n+i,l=start+(j-1)*n+(i+1)%n
      indices.push(k,l,k+n,l,l+n,k+n)
    }
  }
  // Horizontal sections, each given as height, half-width, half-depth,
  // posterior offset and lateral offset, in metres.
  function loft(c,rows,n=10,flat=1){
    const f=v=>Math.sign(v)*Math.pow(Math.abs(v),flat)
    rings(rows.length,n,(j,t)=>{
      const [y,w,d=w,z=0,x=0]=rows[j]
      return [x+w*f(Math.sin(t)),y,z+d*f(Math.cos(t)),c]
    })
  }
  function oval(c,x,y,z,w,h,d,n=8,k=5){
    rings(k+1,n,(j,t)=>{
      const a=Math.PI*(j/k-.5),r=Math.cos(a)
      return [x+w*r*Math.sin(t),y+h*Math.sin(a),z+d*r*Math.cos(t),c]
    })
  }
  function stroke(c,w,...points){
    const axis=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3()
    const vs=points.map(p=>new T.Vector3(...p))
    rings(points.length,5,(j,t)=>{
      if(t===0){
        axis.subVectors(vs[Math.min(j+1,vs.length-1)],vs[Math.max(0,j-1)]).normalize()
        u.set(0,0,1)
        if(Math.abs(axis.z)>.94)u.set(0,1,0)
        u.cross(axis).normalize();v.crossVectors(u,axis)
      }
      const a=w*Math.sin(t),b=w*Math.cos(t),p=vs[j]
      return [p.x+u.x*a+v.x*b,p.y+u.y*a+v.y*b,p.z+u.z*a+v.z*b,c]
    })
  }
  // The tailoring panels share a double-sided material.
  function panel(c,...pts){
    const base=xyz.length/3
    col.setHex(c)
    for(const p of pts){xyz.push(...p);rgb.push(col.r,col.g,col.b)}
    for(let j=2;j<pts.length;j++)indices.push(base,base+j-1,base+j)
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(indices);g.computeVertexNormals()
    return g
  }
  return {loft,oval,stroke,panel,rings,geometry}
}
export const complexion=[0xd39a76,0xe5b595,0xbc8465,0xe1ac86,0xc48a69,0xd6a384]
const hair=[0x1e1c1c,0x342721,0x292324,0x211e20,0x373435,0x483025]
function head(id,detail,studio){
  const shape=sculpt()
  const {loft,oval,stroke,rings,geometry}=shape
  const skin=complexion[id],dark=hair[id],slim=id%2
  const h=slim?.078:.084
  // Jaw, cheekbones, temples and crown. The neck belongs to the shirt.
  loft(skin,[[-.105,.017,.022,-.051],[-.1,.039,.045,-.032],
    [-.069,h*.79,.073,-.013],[-.042,h*.94,.085,-.006],
    [-.014,h,.094,.001],[.037,h,.097,.003],[.075,h*.919,.091,.007],
    [.098,h*.73,.074,.008],[.116,.028,.042,.009],[.12,0]],detail?18:12,.91)
  for(const s of [-1,1]){
    oval(skin,s*h,-.024,.004,.012,.023,.015,6,4)
    if(slim&&detail)oval(0xe5c090,s*h,-.042,-.002,.004,.006,.004,5,3)
  }
  loft(skin,[[-.049,.007,.009,-.094],[-.042,.016,.015,-.095],[-.032,.011,.019,-.097],[.008,.006,.005,-.089]],8)
  // Hairline changes around the temples and nape. The crown has an
  // off-centre part rather than a second concentric sphere.
  // Keep each hair section outside the temples and crown, even where
  // the hairline rises sharply behind the ears.
  if(studio)hairSurface(shape,id,h,dark,detail)
  else rings(9,detail?24:16,(j,t)=>{
    const front=T.MathUtils.smoothstep(-Math.cos(t),.045,.905)
    const edge=T.MathUtils.lerp(id===3?-.117:-.081,id===3?.044:.057,front)+.009*Math.sin(t*3+id)
    const y=edge+(.14-edge)*Math.sin(j*Math.PI/16)
    const u=Math.max(0,(y-.028)/.112)
    const r=Math.sqrt(Math.max(0,1-u*u))*(id===3?1.08:1)*(1+.019*Math.cos(4*t+id))
    const arc=v=>Math.sign(v)*Math.abs(v)**.91
    return [arc(Math.sin(t))*(h+.011)*r+.012*u*u,y,
      .006+.11*arc(Math.cos(t))*r+.009*u,dark]
  })
  if(id===1||id===5){
    oval(dark,0,.012,.104,.049,.045,.043)
    if(id===1)loft(dark,[[-.212,.009,.009,.139],[-.17,.027,.026,.131],[-.08,.037,.03,.128],[.01,.021,.027,.112],[.026,0,0,.11]],8)
  }
  if(id===3)loft(dark,[[-.152,.046,.029,.063],[-.117,.078,.055,.052],[-.05,.086,.071,.04],[.069,.069,.052,.04],[.089,.002,.002,.04]],10)
  if(id===2||id===4)oval(dark,.011,.073,-.034,.079,.048,.076,10)
  if(studio)features(shape,id,h,skin,dark,detail)
  else if(detail){
    for(const s of [-1,1]){
      stroke(dark,.0036,[s*.013,.013,-.096],[s*.039,.018,-.087],[s*.055,.011,-.076])
      oval(0x332728,.033*s,-.004,-.089,.011,.0039,.0038,6,3)
      if(id===0||id===3||id===4){
        const x=.034*s
        stroke(ink,.0024,[x-.026,.009,-.099],[x+.026,.009,-.099],[x+.024,-.018,-.099],[x-.021,-.018,-.099],[x-.026,.009,-.099])
        stroke(ink,.0023,[.06*s,.008,-.099],[.083*s,.005,-.053],[h*s,-.001,.005])
        stroke(ink,.002,[0,.005,-.101],[s*.009,.005,-.099])
      }
    }
    stroke(0x905a4d,.0026,[-.021,-.063,-.085],[0,-.065,-.091],[.021,-.063,-.085])
  }
  return geometry()
}
function torso(slim,studio){
  const shape=sculpt()
  const rows=[[-.045,.144,.102],[-.021,.167,.114],[.018,.169,.117],
    [.052,.157,.114,.002],[.071,.16,.117,-.009,.003],
    [.102,.154,.111,.003],[.197,slim?.133:.158,.103,.003],
    [.268,slim?.148:.166,.111,.003],[.356,slim?.168:.18,.127,-.007],
    [.414,slim?.166:.19,.129,-.009],[.488,slim?.178:.201,.109,.001],
    [.516,slim?.173:.194,.098],[.549,.128,.084],[.573,.065,.061],[.574,.003]]
  if(studio)tailor(shape,rows,'torso')
  else shape.loft(white,rows,14,.85)
  return shape.geometry()
}
function collar(jacket){
  const {loft,stroke,panel,oval,geometry}=sculpt()
  const tie=jacket?0xe3ecf5:0xfaf4e9
  if(jacket){
    panel(tie,[-.071,.556,-.082],[.074,.556,-.082],[.033,.44,-.139],[0,.374,-.141],[-.034,.44,-.139])
    for(const s of [-1,1])panel(0x344956,[.072*s,.554,-.084],[.105*s,.468,-.132],[.084*s,.46,-.134],[.097*s,.44,-.14],[0,.349,-.142])
  }else{
    stroke(0xa7baca,.0023,[0,.088,-.118],[0,.26,-.112],[0,.365,-.14],[0,.446,-.135],[0,.511,-.105])
    for(const y of [.182,.255,.334,.415,.478])oval(0xfefaf1,0,y,y<.3?-.114:y>.45?-.12:-.141,.004,.004,.003,5,3)
  }
  loft(tie,[[.535,.079,.082],[.58,.074,.072],[.599,.064,.068],[.6,.055,.059]],10)
  for(const s of [-1,1]){
    panel(tie,[.002*s,.542,-.085],[.055*s,.501,-.119],[.089*s,.533,-.083],[.061*s,.591,-.05])
    stroke(0x284f59,.0052,[.073*s,.587,-.015],[.09*s,.524,-.088],[.065*s,.445,-.138],[.01*s,.31,-.14])
  }
  panel(0xdee5e3,[-.037,.319,-.143],[.037,.319,-.143],[.037,.232,-.133],[-.037,.232,-.133])
  panel(0x206f74,[-.037,.319,-.144],[.037,.319,-.144],[.037,.298,-.142],[-.037,.298,-.142])
  panel(0x405563,[-.026,.284,-.144],[-.003,.284,-.144],[-.003,.256,-.14],[-.026,.256,-.14])
  return geometry()
}
// Segments are defined from the distal joint (0) to the proximal joint (1).
// Slight overlapping hems hide the seam as the knee or elbow flexes.
const profiles={
  upper:[[-.126,.011],[-.083,.043],[.006,.055],[.116,.057],[.149,.051],[.219,.058],[.61,.066],[.88,.077],[1.016,.074],[1.143,.056],[1.201,.021],[1.209,0]],
  sleeve:[[-.063,.035],[.02,.039],[.132,.041],[.149,.045],[.18,.043],[.211,.047],[.244,.043],[.55,.054],[.74,.056],[.81,.05],[.93,.056],[1.042,.047],[1.109,.018]],
  thigh:[[-.119,.02],[-.063,.057],[.033,.069],[.101,.071],[.141,.067],[.18,.072],[.493,.088],[.779,.103],[1,.109],[1.143,.089],[1.21,.014]],
  calf:[[-.016,.057],[.031,.062],[.07,.055],[.095,.058],[.155,.053],[.36,.058],[.568,.068],[.744,.069],[.89,.062],[1,.066],[1.075,.048],[1.111,.011]],
  waist:[[-.098,.062,.05],[-.07,.135,.098],[-.036,.165,.117],[.061,.163,.112],[.105,.154,.1],[.109,0]],
  neck:[[.481,.063],[.565,.052],[.645,.051],[.69,.063],[.7,.003]]
}
function sleeveOrLeg(key,studio){
  const shape=sculpt()
  if(studio&&key==='waist'){
    shape.loft(white,[[-.098,.062,.05],[-.07,.135,.098],[-.036,.155,.11],[.012,.145,.093],[.041,.134,.076],[.043,0]],14,.89)
  }else if(studio&&key!=='neck')tailor(shape,profiles[key],key)
  else shape.loft(white,profiles[key],key==='waist'?12:8,.89)
  return shape.geometry()
}
function shoe(){
  const {loft,stroke,geometry}=sculpt()
  loft(0x242d35,[[.013,.003,.008,-.062],[.014,.052,.136,-.061],[.046,.056,.134,-.061],
    [.069,.051,.128,-.058],[.083,.048,.093,-.031],[.116,.043,.061,.004],[.124,.005,.009]],10,.79)
  loft(0x666869,[[.003,.051,.135,-.061],[.009,.056,.137,-.061],[.022,.056,.136,-.061]],10,.78)
  for(let j=0;j<3;j++)stroke(0x606367,.003,[-.028,.089+j*.006,-.092+j*.016],[.028,.089+j*.006,-.092+j*.016])
  return geometry()
}
function hand(s,studio){
  const {oval,stroke,geometry}=sculpt()
  oval(white,0,0,-.043,.043,.023,studio?.071:.064,studio?12:8,studio?6:4)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.018
    const len=[.151,.158,.148,.133][i]
    if(studio){
      oval(0xf1e4dd,x,0,-.081,.011,.014,.023,6,4)
      stroke(white,.0087,[x,.004,-.074],[x*1.025,.001,-.102],[x*1.035,-.005,-.123],[x*1.025,-.023,-len])
      oval(0xf5e4db,x*1.025,-.023,-len,.008,.008,.009,6,3)
    }else stroke(white,.009,[x,0,-.071],[x*1.09,-.005,-.114],[x*1.11,-.014,-len])
  }
  stroke(white,.012,[-s*.025,0,-.024],[-s*.046,-.011,-.059],[-s*.052,-.019,-.093])
  return geometry()
}
function tablet(){
  const {loft,panel,geometry}=sculpt()
  loft(0x1b2732,[[-.012,0,0],[-.011,.142,.098],[.004,.142,.098],[.005,0,0]],12,.24)
  panel(0x9cb6bd,[-.131,.006,-.089],[.131,.006,-.089],[.131,.006,.089],[-.131,.006,.089])
  for(let j=0;j<5;j++){
    const x=-.115+j*.025,z=-.052+j*.017
    panel(0x31696e,[x,.007,z],[x+.019,.007,z],[x+.019,.007,.067],[x,.007,.067])
  }
  for(let j=0;j<5;j++){
    const z=-.065+j*.025
    panel(0x315263,[.032,.007,z],[.115,.007,z],[.115,.007,z+.006],[.032,.007,z+.006])
  }
  return geometry()
}

// Allocate one buffer per shape rather than a draw call for every person.
// Hair and face detail get swapped in together on closer camera shots.
export function* createWardrobe(parent,people,studio=false){
  const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.84})
  const details=new T.MeshStandardMaterial({vertexColors:true,roughness:.71,side:T.DoubleSide})
  const sets={},faces=[]
  function batch(key,geometry,capacity,material=cloth){
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.name='Office staff / '+key;mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // The exact pose changes every frame. Give each batch the same envelope
    // instead of recomputing hundreds of moving bounds per projection.
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),31)
    mesh.receiveShadow=true;mesh.castShadow=true
    parent.add(mesh)
    sets[key]=mesh
    return mesh
  }
  const qty=people.length
  const officeCount=people.filter(p=>!p.uniform).length
  for(const key of Object.keys(profiles)){
    const count=key==='upper'?officeCount:qty
    if(count)batch(key,sleeveOrLeg(key,studio),count*2)
  }
  batch('shoe',shoe(),qty*2)
  batch('handL',hand(-1,studio),qty);batch('handR',hand(1,studio),qty)
  batch('tablet',tablet(),qty,details)
  const mice=studio?people.filter(a=>a.mouse).length:0
  if(mice){
    const mouse=sculpt()
    mouse.loft(0x28323b,[[0,.028,.051],[.006,.032,.056],[.018,.031,.055],[.033,.023,.041,.008],[.038,0,0,.012]],12,.78)
    mouse.oval(0x848d92,0,.027,-.031,.004,.006,.009)
    batch('mouse',mouse.geometry(),mice)
  }
  const cup=sculpt()
  cup.loft(0xefeadf,[[-.067,0],[-.066,.036],[.065,.044],[.066,.039],[.04,.036]],10)
  cup.loft(0x52372b,[[.039,.039],[.046,.039],[.046,0]],10)
  batch('cup',cup.geometry(),qty,details)
  yield
  for(const style of new Set(people.map(p=>p.uniform))){
    if(!style)continue
    const count=people.filter(p=>p.uniform===style).length
    batch('jacket-'+style,plantJacket(sculpt(),style),count,details)
    batch('arm-'+style,plantSleeve(sculpt(),style,profiles.upper),2*count)
  }
  if(officeCount)for(const i of [0,1]){
    batch('torso'+i,torso(i,studio),qty)
    batch('collar'+i,studio?lapels(sculpt(),i):collar(i),qty,details)
  }
  for(let i=0;i<complexion.length;i++){
    yield
    const count=people.filter(a=>a.look===i).length
    const low=batch('head'+i,head(i,false,studio),count)
    const high=batch('portrait'+i,head(i,true,studio),count)
    high.visible=false
    // Share transforms so switching detail never restarts a gesture.
    high.instanceMatrix=low.instanceMatrix
    faces.push([low,high])
  }
  function slot(shape,colour){
    const mesh=sets[shape],index=mesh.count++
    if(colour!==undefined)mesh.setColorAt(index,new T.Color(colour))
    return matrix=>mesh.setMatrixAt(index,matrix)
  }
  function upload(){
    for(const m of Object.values(sets))m.instanceMatrix.needsUpdate=true
    for(const [low,high] of faces)high.count=low.count
  }
  function focus(close){
    for(const [low,high] of faces){low.visible=!close;high.visible=close}
  }
  return {slot,upload,focus}
}
