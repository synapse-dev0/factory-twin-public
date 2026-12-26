// Additional contours for the engineering floor. All tailoring, hair and
// features live in the existing instanced geometry, without per-person meshes.
const {sin,cos,PI,abs,pow,sign}=Math
const arc=a=>sign(a)*pow(abs(a),.86)
const fold=(y,centre,width)=>Math.exp(-(((y-centre)/width)**2))

export function tailor(shape,rows,key){
  const torso=key==='torso',leg=key==='calf'||key==='thigh'
  const sides=torso?20:12
  shape.rings(rows.length,sides,(j,t)=>{
    const [v,w,d=w,z=0,x=0]=rows[j]
    const side=arc(sin(t)),back=arc(cos(t))
    let y=v,r=1,shade=.97
    if(torso){
      // Gather the shirt above the waistband, draw a yoke across the back
      // and shade the fabric under the arms. Keep the collar line fixed.
      const tuck=fold(v,.11,.115)
      const pleat=sin(7*t+v*7)+.45*sin(11*t-v*12)
      y+=tuck*(.008*sin(3*t)+.004*cos(5*t+v*17))
      r+=tuck*(.056+.023*pleat)
      shade-=.19*fold(v,.052,.021)+.14*fold(v,.197,.075)*abs(side)
      shade+=tuck*.049*pleat-.24*fold(v,.414,.13)*pow(abs(side),7)
      shade-=.19*fold(v,.549,.059)*pow(abs(back),5)
      if(j===0||j===1)shade*=.61
    }else{
      const gather=fold(v,leg?.126:.16,.12)+.56*fold(v,.88,.12)
      const bias=sin(t*3+v*23)
      y+=.016*gather*sin(t+v*19)
      r+=.036*gather*bias
      shade-=.19*gather*(.6-.4*bias)+.12*fold(v,1,.11)
      if(key==='sleeve'&&v<.14)shade*=v<0?.53:.84
    }
    const value=Math.round(255*Math.min(1,shade))
    return [x+w*side*r,y,z+d*back*r,value*0x010101]
  })
  if(torso){
    const w=rows[9][1]
    shape.stroke(0xbac3cc,.0018,[-w*.85,.459,.076],[-w*.58,.433,.106],[0,.425,.122],
      [w*.58,.433,.106],[w*.85,.459,.076])
    for(const s of [-1,1]){
      shape.stroke(0xbfc6cd,.0019,[s*.061,.552,.061],[s*.155,.519,.061],[s*.185,.488,.044])
    }
  }else if(key==='sleeve'){
    shape.loft(0xf8f8f5,[[-.031,.038],[-.027,.04],[.06,.043],[.067,.043]],12)
    shape.loft(0x979eaa,[[.061,.043],[.073,.043]],12)
  }else if(key==='calf'){
    shape.loft(0xbcbfc6,[[.019,.062],[.037,.0625]],12)
  }
}

export function features(shape,id,h,skin,hair,detail){
  const {stroke,oval,loft}=shape
  // An inset ear, a soft bridge and separate lower lip keep the silhouette
  // readable in side view even with a headset or frames.
  for(const s of [-1,1]){
    oval(0x9a6554,s*(h+.008),-.025,.002,.004,.014,.009,6,4)
    if(!detail)continue
    stroke(hair,.0037,[s*.012,.012,-.096],[s*.033,.016,-.092],[s*.047,.014,-.084],[s*.057,.009,-.075])
    oval(0xddc9b2,s*.033,-.004,-.089,.012,.0046,.0047,8,4)
    oval(0x382922,s*.032,-.004,-.093,.0042,.0043,.002,7,4)
    stroke(0x513d36,.0017,[s*.021,-.004,-.094],[s*.031,.0004,-.094],[s*.043,-.002,-.089],[s*.048,-.004,-.085])
    oval(skin,.012*s,-.042,-.102,.006,.005,.007)
    oval(0x774637,.009*s,-.045,-.108,.0037,.0017,.002)
    if(id===0||id===3||id===4){
      const x=.034*s,frame=id===4?0x635448:0x202d35
      const rim=[]
      for(let i=0;i<=12;i++){
        const t=i*PI/6
        rim.push([x+s*.025*arc(sin(t)),-.004+.016*arc(cos(t)),-.102+.006*sin(t)])
      }
      stroke(frame,.00185,...rim)
      stroke(frame,.0021,[.059*s,.004,-.096],[.079*s,.005,-.055],[h*s,-.003,.01])
      stroke(frame,.002,[0,.003,-.103],[s*.01,.002,-.102])
    }
  }
  if(!detail)return
  stroke(0x844c42,.0021,[-.021,-.062,-.086],[-.008,-.061,-.091],[0,-.062,-.092],[.008,-.061,-.091],[.021,-.062,-.086])
  oval(id%2?0xb86e5d:0xb07a67,0,-.066,-.089,.015,.0032,.003,10,4)
  if(id===2){
    loft(0x524139,[[-.105,.021,.029,-.047],[-.095,.041,.042,-.036],[-.074,.062,.061,-.019]],14)
  }
}

export function hairSurface(shape,id,h,dark,detail){
  // Sweep the part from the temple towards the crown. Vary the nape
  // and the length over the ears independently of the facial proportions.
  const lift=[.007,.001,.014,.005,.021,.003][id]
  const part=[-.44,.18,.38,-.27,.6,.04][id]
  const glint=[0x292624,0x41322a,0x352e2b,0x2e282b,0x43403e,0x523a2e][id]
  shape.rings(detail?13:9,detail?36:20,(j,t)=>{
    const u=j/(detail?12:8),face=-cos(t)
    const a=Math.min(1,Math.max(0,(face+.07)*1.09))
    const line=(id===3?-.129:-.078)+a*(id===3?.18:.135)+.006*sin(4*t+id)
    const crown=sin(u*PI*.5)
    const y=line+(.139+lift-line)*crown
    const level=Math.max(0,(y-.028)/(.111+lift))
    const wave=t+part*crown+.32*sin(t)*u+.16*sin(2*t+id)*crown
    const swept=sin(wave*11+id)+.46*sin(wave*17)
    const r=Math.sqrt(Math.max(0,1-level*level))*(id===3?1.09:1)*(1+.006*swept)
    const x=(h+.009)*arc(sin(t))*r+.024*part*level*level
    const z=.007+(.109+lift*.33)*arc(cos(t))*r+.008*level
    return [x,y,z,(swept>.63&&j>0)?glint:dark]
  })
  if(id===1||id===5){
    shape.loft(0x33434c,[[-.009,.031,.031,.126],[.005,.036,.034,.126]],10)
  }
}

// Individual strips track the contour of the chest. A single planar bib
// intersects the shirt as the chest widens across the shoulder line.
export function lapels(shape,jacket){
  const {loft,panel,stroke,oval}=shape
  const linen=jacket?0xc0d1df:0xe3e6e5
  loft(linen,[[.534,.073,.078],[.558,.078,.075],[.594,.062,.062],[.596,.055,.055]],16)
  if(jacket){
    const rows=[[.562,.061,-.087],[.514,.07,-.11],[.457,.053,-.134],[.41,.033,-.146],[.365,0,-.145]]
    for(let i=1;i<rows.length;i++){
      const [y,x,z]=rows[i-1],[h,w,d]=rows[i]
      panel(linen,[-x,y,z],[x,y,z],[w,h,d],[-w,h,d])
    }
    // Follow the shirt surface at each change in slope. A flat triangle
    // across the whole chest cuts through the shirt when seen from above.
    panel(0x354e61,[-.022,.544,-.106],[.022,.544,-.106],[.012,.509,-.119],[-.012,.509,-.119])
    panel(0x273f56,[-.011,.51,-.119],[.011,.51,-.119],[.015,.457,-.138],[-.015,.457,-.138])
    panel(0x273f56,[-.015,.457,-.138],[.015,.457,-.138],[.018,.41,-.15],[-.018,.41,-.15])
    panel(0x273f56,[-.018,.41,-.15],[.018,.41,-.15],[0,.378,-.15])
    for(const s of [-1,1]){
      panel(0x30435a,[s*.07,.55,-.093],[s*.12,.49,-.11],[s*.086,.486,-.12],[s*.047,.452,-.14])
      panel(0x23364b,[s*.094,.49,-.122],[s*.124,.466,-.123],[0,.35,-.149],[s*.05,.458,-.144])
      stroke(0x45586b,.0019,[s*.086,.49,-.125],[s*.05,.458,-.145],[0,.35,-.15])
    }
    stroke(0x23384a,.003,[-.143,.402,-.11],[-.101,.399,-.136])
    for(const [y,z] of [[.3,-.126],[.208,-.109]])oval(0x2b3546,0,y,z,.006,.006,.003)
  }else{
    stroke(0x95aebf,.0017,[0,.11,-.119],[0,.26,-.114],[0,.365,-.142],[0,.433,-.14],[0,.511,-.105])
    for(const [y,z] of [[.182,-.111],[.263,-.114],[.35,-.14],[.415,-.143],[.478,-.123]])oval(0xe5eae9,0,y,z,.004,.004,.003,6,4)
  }
  for(const s of [-1,1]){
    panel(linen,[s*.002,.546,-.102],[s*.049,.495,-.128],[s*.08,.532,-.096],[s*.058,.585,-.054])
    stroke(0x26545b,.004,[s*.065,.574,-.049],[s*.086,.528,-.098],[s*.073,.46,-.144],[s*.04,.391,-.149],[s*.006,.315,-.143])
  }
  panel(0xc4d0d6,[-.037,.316,-.146],[.037,.316,-.146],[.037,.228,-.129],[-.037,.228,-.129])
  panel(0x22676a,[-.037,.316,-.147],[.037,.316,-.147],[.037,.293,-.143],[-.037,.293,-.143])
  panel(0x3a5260,[-.028,.285,-.142],[-.006,.285,-.142],[-.006,.254,-.136],[-.028,.254,-.136])
  for(let j=0;j<3;j++)stroke(0x526274,.0015,[0,.28-j*.009,-.142+j*.0017],[.028,.28-j*.009,-.142+j*.0017])
  return shape.geometry()
}
