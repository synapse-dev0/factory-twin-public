import * as T from 'three'

// In metres, x to the right, +z toward the cutaway. Both the facade and
// its removable cap follow the stepped slab, including the two chamfers.
export const perimeter=[
  [-26,-8],[-23,-11],[-12,-11],[-12,-14],[13,-14],[13,-9],
  [26,-9],[26,7],[22,11],[8,11],[8,7],[-8,7],[-8,14],[-26,14]
]
export const stations=[
  [-14.45,-5.5],[10.65,-4.25],[-18.45,6.45],[18.15,6],[-1.65,-.2]
]
// Shared dimensions (m) for the freestanding 135-inch review screen,
// its floor footprint, overview marker and department camera.
export const toolingDisplay={width:2.99,height:2.99*9/16,centre:1.39,base:[2.17,.72,.087,.065]}
export const designDesks=[
  // Discipline, centre, facing, opposed pair. Each desk seats two.
  [0,-23,-6.15,0,true],[0,-19.7,-6.15,0,true],
  [0,-23,-1.96,0,false],[0,-19.7,-1.96,0,false],
  [1,18.25,-6.45,Math.PI/2,true],[1,18.25,-3.12,Math.PI/2,true],
  [1,22.8,-6.45,Math.PI/2,true],[1,22.8,-3.12,Math.PI/2,true],
  [2,-21.9,10.92,0,true],[2,-18.6,10.92,0,true],[2,-12.45,10.3,0,false],
  [3,10.22,6.1,0,true],[3,13.51,6.1,0,true]
]
export function inFootprint(x,z){
  let inside=false
  for(let i=0,j=perimeter.length-1;i<perimeter.length;j=i++){
    const [ax,az]=perimeter[i],[bx,bz]=perimeter[j]
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside
  }
  return inside
}
export function sectionAt(x,z){
  if(!inFootprint(x,z))return -1
  const [cx,cz]=stations[4]
  if(Math.hypot(x-cx,z-cz)<4.75)return 4
  if(x< -9.2&&z<.12&&z>=-11&&(x< -12||z> -7.66))return 0
  if(x< -8.4&&z>2.6)return 2
  if(x>5.65&&z>=-9&&z<.15)return 1
  if(x>8.25&&z>2.05)return 3
  return -1
}
export function slab(parent,colour,top,depth){
  const shape=new T.Shape(perimeter.map(([x,z])=>new T.Vector2(x,-z)))
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
  geo.rotateX(-Math.PI/2)
  const panel=new T.Mesh(geo,colour.isMaterial?colour:new T.MeshStandardMaterial({color:colour,roughness:.72}))
  panel.position.y=top-depth;parent.add(panel);panel.receiveShadow=true
  return panel
}
// A segment's local X runs along the partition. Local Z faces into the room
// for the clockwise exterior boundary or out of a cabinet front.
export function run(box,parent,colour,a,b,y,h,thickness){
  const [x,z]=a,[u,v]=b
  const mesh=box(parent,colour,(x+u)/2,y,(z+v)/2,Math.hypot(u-x,v-z),h,thickness)
  mesh.rotation.y=-Math.atan2(v-z,u-x)
  return mesh
}
export function edges(draw){
  perimeter.forEach((a,i)=>{
    const b=perimeter[(i+1)%perimeter.length]
    const length=Math.hypot(b[0]-a[0],b[1]-a[1])
    const at=(t,d=0)=>[a[0]+(b[0]-a[0])*t-(b[1]-a[1])*d/length,a[1]+(b[1]-a[1])*t+(b[0]-a[0])*d/length]
    draw(a,b,length,at)
  })
}
