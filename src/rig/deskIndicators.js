import * as T from 'three'
import {stations,toolingDisplay} from './engineeringPlan.js'

// Trim follows the actual cabinet and table tops. Fading the outer vertices
// gives a soft edge without a screen-space bloom pass or extra light sources.
const tops=[
  [1.62,1.62,.821,.81],toolingDisplay.base,[2.16,1.13,.886,.085],
  [2.21,.973,.745,.085],[2.82,1.27,.756,.095]
]
// Aim at the front edge of the display, clear of the model and monitors.
export const deskPoints=stations.map(([x,z],i)=>new T.Vector3(x,tops[i][2]+.012,z+tops[i][1]/2))
function edge(width,depth,radius){
  const points=[],rgba=[],triangles=[]
  const layers=[[-.079,0],[-.026,.87],[.021,1],[.071,.41],[.235,0]]
  const n=16,stride=4*(n+1)
  for(const [band,[d,a]] of layers.entries()){
    for(let k=0;k<4;k++){
      const cx=(k===0||k===3?1:-1)*(width/2-radius)
      const cz=(k<2?1:-1)*(depth/2-radius)
      for(let j=0;j<=n;j++){
        const theta=(k+j/n)*Math.PI/2
        points.push(cx+(radius+d)*Math.cos(theta),0,cz+(radius+d)*Math.sin(theta))
        rgba.push(1,1,1,a)
      }
    }
    if(!band)continue
    for(let i=0;i<stride;i++){
      const a=(band-1)*stride+i,b=(band-1)*stride+(i+1)%stride
      triangles.push(a,b,a+stride,b,b+stride,a+stride)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  geo.setIndex(triangles)
  return geo
}

export function deskIndicators(interior){
  const ink=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,
    toneMapped:false,fog:false,side:T.DoubleSide,forceSinglePass:true})
  const lights=stations.map(([x,z],i)=>{
    const [width,depth,y,radius]=tops[i]
    const trim=new T.Mesh(edge(width,depth,radius),i?ink.clone():ink)
    trim.name='Task light '+i
    trim.position.set(x,y+.012,z)
    trim.renderOrder=4
    trim.visible=false
    interior.add(trim)
    return trim
  })
  return function illuminate(state,time){
    const {ready,section,flow,travel,workspace,reduced}=state
    const overview=section<0
    const show=ready&&!flow&&!travel&&!workspace
    const intensity=overview?(reduced?.93:.86+.12*Math.sin(time*2.05)):.52
    for(let i=0;i<lights.length;i++){
      const neighbour=overview&&state.nearby?.includes(i)
      lights[i].material.color.setHex(neighbour?0x8ad8d8:state.orientation?0x89ffed:0xffbf5f)
      lights[i].material.opacity=neighbour?.42:intensity
      lights[i].visible=!!show&&(overview||section===i)&&(!!neighbour||ready.includes(i))
    }
  }
}
