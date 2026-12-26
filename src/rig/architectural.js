// Structural edges survive the cutaway. Services and the mezzanine are
// instanced into the existing shell and clipped along with the building.
export function highBay(k,roof=k){
  const {box,pane,glow}=k
  const {box:rbox,beam:rbeam,pane:rpane,glow:rglow}=roof
  const rail=0xb0894a,dark=0x323e49,al=0xadb3b7,grey=0x606e78
  // Daylight bands sit proud of the corrugated metal. Stagger blinds by
  // column, not by window, to read as working rooms from across the apron.
  for(const [origin,z,n,pitch,level] of [[-108,64,11,12,12.7],[26,64,7,11.65,17.8]]){
    const end=origin+n*pitch
    for(let i=0;i<n;i++){
      const x=origin+(i+.5)*pitch
      box(dark,x,level,z+.46,pitch,3.88,.35)
      for(let j=0;j<5;j++){
        const w=(pitch-.69)/5,u=x+(j-2)*w
        pane(0x394c59,u,level,z+.66,w-.15,3.24,.13)
        if((i+2*j)%7<5){
          const lit=i%3===0?0xc1cecc:j%3===1?0x827265:0xe9cba0
          glow(lit,u,level+.45,z+.737,w-.195,.85,.022)
          glow(0x807562,u,level-.49,z+.737,w-.195,.62,.022)
        }
        box(grey,u,level,z+.78,w,.095,.09)
        box(al,u-w*.5,level,z+.83,.105,3.43,.15)
      }
      for(const dir of [-1,1])box(al,x,level+dir*1.84,z+.81,pitch,.24,1.25)
      box(grey,x-pitch*.5,level+1.04,z+.68,.63,6.55,.62)
      if(i%3===0)box(rail,x-pitch*.5,level-.31,z+1.01,.46,3.23,.09)
    }
    // Setback smoke vents, translucent northlights and their flashed curbs.
    for(let x=origin+5.6;x<end-5;x+=pitch){
      if(origin===26&&x<48)continue
      const z0=58,y=origin===26?24.36:17.97
      rbox(dark,x,y,z0,8.58,.55,3.75)
      rpane(0x394f60,x,y+.43,z0,8.26,.32,3.47,0,.115)
      for(const d of [-1,1])rbox(al,x,y+.56-d*.19,z0+d*1.77,8.6,.177,.16)
      for(let i=-1;i<=1;i++)rbox(al,x+i*2.6,y+.61,z0,.18,.12,3.65,0,.115)
    }
  }
  // Western end wall. Express the load bearing frame, a row of louvres
  // and illuminated service galleries rather than one flat metal surface.
  for(const [z,h,n] of [[-64,20,3],[-38,18.3,3],[-8,17.7,3],[18,17.1,5]]){
    const span=(n===5?46:z===-38?30:26)/n
    for(let i=0;i<n;i++){
      const u=z+(i+.5)*span
      box(dark,-108.31,h-2.74,u,.49,3.13,span-.28)
      for(let j=-2;j<=2;j++){
        const v=u+span*j*.18
        pane(0x293940,-108.6,h-2.74,v,.16,2.77,span*.165)
        if((i+j+6)%3>0)glow(i%2?0x8d979a:0xd0b391,-108.69,h-2.58,v,.03,1.18,span*.16)
      }
      for(let a of [-1.46,0,1.46])box(grey,-108.78,h-2.74+a,u,.55,.12,span)
      box(al,-108.58,h*.5,u-span/2,1.29,h,.54)
      box(dark,-108.65,1.22,u-span/2,1.39,2.44,.82)
    }
  }
  // Access grating and twin handrails along the retained roof by the shop.
  for(const [x,y,z,w] of [[-66,17.69,42,89],[-63,20.67,-39.55,84],[30,25.51,-39.53,71]]){
    rbox(dark,x+w/2,y,z,w,.21,1.64)
    for(let d of [-1,1]){
      rbox(rail,x+w/2,y+.92,z+.76*d,w,.20,.14)
      for(let t=0;t<w;t+=5.5)rbox(grey,x+t,y+.46,z+.76*d,.16,.92,.16)
    }
  }
  // Exposed lattice girders only on the perimeter of the open bays.
  for(const [z,y,left,len] of [[-37.9,17.9,-69,95],[40.7,16.65,-96,115],[-37.9,21,35,63],[18.5,22.9,46,51]]){
    for(const h of [0,-1.94])rbox(grey,left+len/2,y+h,z,len,.29,.58)
    const n=Math.ceil(len/3.3)
    for(let i=0;i<n;i++){
      const x=left+i*len/n
      rbeam(al,[x,y-(i%2)*1.94,z],[x+len/n,y-((i+1)%2)*1.94,z],.17,.23)
      if(i%3===1)rglow(0xffe7ba,x,y-2.21,z,2.56,.14,.33)
    }
  }
}
