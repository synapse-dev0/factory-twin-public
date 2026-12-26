import * as T from 'three'
import {box,shaft,group,batch,side} from '../workshop'

// Feathered contact under fixed supports, separate from the moving cast
// shadow. All footprints in a scene share one draw and no texture allocation.
export function contacts(parent,items,height=.016){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      void main(){
        vec2 q=abs(2.*st-1.);
        float d=length(max(q-vec2(.45,.36),vec2(0.)));
        gl_FragColor=vec4(.025,.035,.047,.55*(1.-smoothstep(.04,.57,d)));
      }`
  })
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,items.length)
  const pose=new T.Object3D()
  pose.rotation.x=-Math.PI/2
  items.forEach(([x,z,w,d],i)=>{
    pose.position.set(x,height,z);pose.scale.set(w,d,1);pose.updateMatrix()
    mesh.setMatrixAt(i,pose.matrix)
  })
  mesh.name='Support footprints'
  mesh.raycast=()=>{}
  parent.add(mesh)
}

// Exchangeable steel stillages behind the loading side of the two weld
// lines. Keep the forklift approach, the walkways and the rotor clear.
export function weldBuffers(parent,m,locations){
  const racks=group(parent),footprints=[]
  racks.name='Weld line material buffers'
  for(const [i,[x,z]] of locations.entries()){
    const aisle=z+5.48
    // Leave a central loading gap. Two pockets cut through each lower rail.
    for(const s of side){
      const cx=x+s*3.26
      footprints.push([cx,aisle,3.9,1.97])
      for(const t of side){
        const edge=aisle+t*.59
        box(racks,m.base,cx,.29,edge,3.18,.15,.105)
        box(racks,m.base,cx,1.04,edge,3.18,.071,.081)
        for(const a of side){
          box(racks,m.graphite,cx+1.48*a,.12,edge,.19,.24,.175)
          box(racks,m.base,cx+1.48*a,.66,edge,.092,1.08,.092)
          box(racks,m.caution,cx+1.48*a,1.18,edge,.105,.13,.105)
          box(racks,m.graphite,cx+.65*a,.18,edge,.31,.135,.126)
          box(racks,m.carbon,cx+.65*a,.18,edge+t*.064,.26,.095,.009)
        }
        box(racks,m.caution,cx,.009,edge+.18*t,3.53,.006,.059)
      }
      for(const a of [-1.48,-.65,.65,1.48])box(racks,m.iron,cx+a,.28,aisle,.14,.15,1.17)
      for(let j=0;j<3+(i+s+2)%4;j++){
        box(racks,m.iron,cx,.42+j*.106,aisle,2.72,.089,.91)
        box(racks,m.alloy,cx,.42+j*.106,aisle-.457,2.72,.065,.006)
      }
      box(racks,m.paint,cx+.96,1.011,aisle-.644,.55,.27,.019)
      for(let j=0;j<8;j++)box(racks,m.graphite,cx+.82+j*.039,1.015,aisle-.656,.011+.006*(j%3),.153,.008)
    }
  }
  batch(racks)
  contacts(racks,footprints)
}

// Luminaires, cable ladders, supply pipe and sprinkler mains share hangers.
// Seen from the floor only. The cutaway retains the travelling bridge cranes.
export function serviceRuns(fixtures,m){
  for(let z=-56;z<=56;z+=16){
    shaft(fixtures,m.hot,0,15.93,z+.81,.087,214,'x')
    shaft(fixtures,m.base,0,15.85,z+1.19,.069,214,'x')
    for(const s of side)box(fixtures,m.alloy,0,15.84,z-1+s*.29,214,.15,.055)
    for(let x=-104;x<106;x+=2){
      box(fixtures,m.iron,x,15.8,z-1,.059,.065,.6)
      if(x%8===0){
        box(fixtures,m.alloy,x,15.65,z,.083,.097,3.21)
        shaft(fixtures,m.hot,x,15.93,z+.81,.112,.122,'x')
        for(const s of side)shaft(fixtures,m.iron,x,16.71,z+1.5*s,.025,2)
      }
    }
  }
}
