// The office and shop share a workwear family. Garments are batched by cut
// and colour, with the zipper, chest ID and pockets sewn into the torso mesh.
export const workwear={
  floor:{body:0x346992,yoke:0x223f58,pants:0x25384a,trim:0xe7a54c},
  planning:{body:0x8298a6,yoke:0x344f65,pants:0x304254,trim:0xa9c2ce},
  manager:{body:0x25384f,yoke:0x1f3044,pants:0x252f3a,trim:0x758fa2}
}

export function plantJacket(shape,style){
  const {loft,stroke,panel,oval}=shape
  const {body,yoke,trim}=workwear[style]
  const manager=style==='manager'
  const welt=0x192e40,steel=0xafbfc6
  // A bloused hem over the waistband, with a flatter chest than a shirt.
  const rows=[[-.043,.12,.09],[-.033,.17,.12],[.012,.17,.12],
    [.027,.177,.126],[.052,.174,.125],[.076,.18,.13],[.11,.173,.125],
    [.18,.166,.12],[.26,.17,.121],[.344,.18,.134,-.005],[.405,.188,.137,-.006],
    [.438,.193,.13,-.005],[.483,.199,.116],[.52,.181,.099],[.55,.127,.086],
    [.574,.062,.06],[.575,.003]]
  loft(body,rows,20,.82)
  const raised=(sections,extra)=>sections.map(([y,w,d,z])=>[y,w+extra,d+extra,z])
  loft(yoke,raised(rows.slice(10,16),.0025),20,.82)
  loft(0x172b3c,raised(rows.slice(1,3),.002),20,.82)
  // Wrap the shoulder seam around the back as well as the chest.
  loft(trim,[[.403,.191,.14,-.006],[.41,.192,.14,-.006]],20,.82)
  if(!manager){
    loft(steel,[[.417,.193,.139,-.006],[.436,.196,.134,-.005]],20,.82)
  }
  loft(yoke,[[.535,.085,.087],[.567,.08,.08],[manager?.613:.593,.072,.07],
    [manager?.615:.595,.055,.059]],16,.87)
  if(!manager)for(const s of [-1,1]){
    panel(yoke,[s*.003,.54,-.096],[s*.055,.486,-.12],[s*.09,.531,-.088],[s*.063,.586,-.045])
  }
  const zip=[[.003,.121],[.074,.132],[.18,.123],[.26,.124],[.344,.141],[.405,.148],
    [.438,.14],[.483,.122],[.52,.104],[.555,.088],[manager?.603:.581,.074]]
  stroke(welt,.008,...zip.map(([y,d])=>[0,y,-d]))
  stroke(0x84949d,.002,...zip.map(([y,d])=>[0,y,-d-.007]))
  stroke(steel,.005,[0,.535,-.11],[.003,.504,-.125])
  // Follow the loft instead of spanning the curved chest with flat quads.
  function front(x,y,lift){
    const i=rows.findIndex(row=>row[0]>=y)
    const [a,w,d,z=0]=rows[i-1],[b,u,h,k=0]=rows[i]
    const t=(y-a)/(b-a)
    const radius=1-Math.abs(x/(w+(u-w)*t))**(2/.82)
    return [x,y,z+(k-z)*t-(d+(h-d)*t)*radius**.41-lift]
  }
  function patch(color,x1,x2,top,bottom,lift){
    const dx=(x2-x1)/5
    for(let i=0;i<5;i++){
      const a=x1+i*dx,b=a+dx
      panel(color,front(a,top,lift),front(b,top,lift),front(b,bottom,lift),front(a,bottom,lift))
    }
  }
  for(const s of [-1,1]){
    stroke(yoke,.005,front(s*.099,.103,.002),front(s*.124,.15,.002),front(s*.149,.195,.002))
    if(manager)continue
    patch(yoke,s*.035,s*.137,.348,.26,.005)
    patch(body,s*.039,s*.133,.344,.264,.007)
    patch(yoke,s*.035,s*.137,.352,.321,.011)
    oval(steel,...front(s*.086,.334,.014),.004,.004,.003,6,3)
  }
  // Flush ID patch in place of the long lanyard worn by R&D staff.
  patch(0xdde5e4,.041,.122,.393,.36,.006)
  patch(trim,.044,.059,.39,.363,.008)
  patch(welt,.066,.113,.382,.376,.008)
  return shape.geometry()
}

export function plantSleeve(shape,style,profile){
  const {body,yoke,trim}=workwear[style]
  const rows=profile.map(([y,w])=>[y,w*1.065])
  shape.loft(body,rows,12)
  shape.loft(yoke,rows.slice(7).map(([y,w])=>[y,w+.0015]),12)
  if(style!=='manager'){
    shape.loft(0xbac7cc,[[.678,.075],[.753,.078]],12)
    shape.loft(trim,[[.756,.078],[.78,.079]],12)
  }
  return shape.geometry()
}
