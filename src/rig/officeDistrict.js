import * as T from 'three'
import {edges,run,slab} from './engineeringPlan'

const v=(...xyz)=>new T.Vector3(...xyz)
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)

// Only the lower floors use this finish. A common world-height gradient
// carries across the glass, mullions and spandrels, including instanced parts.
function undercroft(color,backdrop,approach,map=null){
  const material=new T.MeshBasicMaterial({color,map,toneMapped:false,fog:false})
  material.customProgramCacheKey=()=>'rd-lower-storeys'
  material.onBeforeCompile=shader=>{
    shader.uniforms.rdApproach=approach
    shader.uniforms.rdBackdrop=backdrop
    shader.vertexShader='varying float rdHeight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 rdPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        rdPoint=instanceMatrix*rdPoint;
      #endif
      rdHeight=(modelMatrix*rdPoint).y;
      #include <project_vertex>`)
    shader.fragmentShader='varying float rdHeight; uniform float rdApproach; uniform vec3 rdBackdrop;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rdRim=smoothstep(-10.5,-.35,rdHeight);
      float rdLight=mix(.105*rdRim*rdRim,1.,rdApproach);
      outgoingLight=mix(rdBackdrop,outgoingLight,rdLight);
      #include <opaque_fragment>`)
  }
  return material
}

// The skyline only gives scale to the flight. At the desk and in the
// overview, the floor perimeter and the handoff paths carry the scene.
export function* officeDistrict({scene,group,texture,box,cyl,ink,compact,rand}){
  const city=group(scene),lid=group(scene),pier=group(scene)
  city.name='Office district'
  lid.name='Level 12 roof and curtain wall'
  pier.name='R&D lower storeys'
  const approach=new T.Uniform(1),backdrop=new T.Uniform(scene.background)
  const finishes=[]
  const mass=color=>{
    const mat=new T.MeshBasicMaterial({color,toneMapped:false,fog:false})
    finishes.push([mat,mat.color.clone()])
    return mat
  }
  const ground=mass(0x1b252e),street=mass(0x242e39),roof=mass(0x384753)
  const sides=[mass(0x243440),mass(0x202e38),mass(0x2a3944)]
  box(city,ground,0,-47.2,0,540,.9,516)
  box(city,street,0,-46.7,0,78,.2,52)
  // Low, unlit massing. Keep the central approach and the foreground clear.
  for(let j=-5;j<=3;j++){
    for(let k=-6;k<=6;k++){
      const x=k*33+rand()*4,z=j*34+rand()*4
      if((Math.abs(x)<47&&z> -52&&z<31)||(z>=0&&Math.abs(x)<41+z*.94))continue
      const h=15+rand()*(z< -70?56:23),w=16+rand()*7,d=14+rand()*9
      box(city,sides[Math.floor(rand()*3)],x,-46.75+h*.5,z,w,h,d)
      box(city,roof,x,-46.65+h,z,w+.15,.2,d+.15)
    }
  }
  yield
  const pale=ink(0x8ba1ab)
  const glazing=texture(384,384,g=>{
    const gradient=g.createLinearGradient(0,0,0,384)
    gradient.addColorStop(0,'#516978')
    gradient.addColorStop(.4,'#344b5b')
    gradient.addColorStop(1,'#192b35')
    g.fillStyle=gradient;g.fillRect(0,0,384,384)
    for(let j=0;j<12;j++)for(let k=0;k<12;k++){
      g.fillStyle='rgba(12,27,39,'+(.08+rand()*.28)+')'
      g.fillRect(k*32+1,j*32+1,30,30)
    }
  })
  glazing.wrapS=T.RepeatWrapping
  const finish=(c,map)=>undercroft(c,backdrop,approach,map)
  const skin=finish(0xffffff,glazing),sill=finish(0x536978),trim=finish(0x758b96)
  slab(pier,finish(0x243543),-.125,46.84)
  slab(lid,0x1a303f,3.73,.3)
  slab(lid,pale,3.83,.1)
  edges((a,b,length,at)=>{
    const bays=Math.max(2,Math.round(length/1.62))
    const window=run(box,pier,skin,at(0,-.037),at(1,-.037),-23.55,46,.058)
    const geo=window.geometry.clone(),uv=geo.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setX(j,uv.getX(j)*bays/12)
    window.geometry=geo
    for(let j=0;j<12;j++)run(box,pier,sill,at(0,-.08),at(1,-.08),-.73-j*3.84,.34,.22)
    for(let k=0;k<bays;k++){
      const [x,z]=at(k/bays,-.12)
      box(pier,trim,x,-23.55,z,.108,46.1,.108)
      box(lid,0x7f96a1,x,1.72,z,.101,3.44,.101)
    }
    run(box,lid,0x2b5264,at(0,-.052),at(1,-.052),1.74,3.45,.06)
    run(box,lid,0x87a9b6,at(0,-.098),at(1,-.098),2.65,.12,.05)
    run(box,lid,0x5c7078,a,b,4.01,.42,.21)
    run(box,lid,pale,a,b,4.23,.055,.27)
  })
  yield
  // Lift overrun and split mechanical plant, clear of the terrace below.
  box(lid,0x617581,1.8,4.57,-9.7,17,1.48,5.6)
  box(lid,pale,1.8,5.35,-9.7,17.32,.1,5.83)
  for(const [x,z,count] of [[-17,1.5,4],[14,-.65,3]]){
    box(lid,0x455e6c,x,3.97,z,3.2*count,.28,6.6)
    for(let i=0;i<count;i++)for(const s of [-1,1]){
      const cx=x+(i-(count-1)/2)*3.21
      box(lid,0x9baab1,cx,4.64,z+1.48*s,2.68,1.08,2.33)
      for(const dx of [-.65,.65])cyl(lid,0x344956,cx+dx,5.2,z+1.48*s,.54,.09)
    }
  }
  const nameplate=texture(1024,168,g=>{
    g.fillStyle='#132936';g.fillRect(0,0,1024,168)
    g.fillStyle='#9df3da';g.fillRect(24,31,8,99)
    g.font='bold 84px sans-serif';g.fillText('R&D',63,113)
    g.fillStyle='#dfedee';g.font='500 47px sans-serif';g.fillText('ENGINEERING     /     12F',338,102)
  })
  const sign=new T.Mesh(new T.PlaneGeometry(12,1.94),new T.MeshBasicMaterial({map:nameplate,toneMapped:false}))
  sign.position.set(-17,1.82,14.19);lid.add(sign)
  yield
  for(const p of [city,lid,pier]){
    compact(p)
    p.traverse(o=>{o.castShadow=false;o.receiveShadow=false})
  }
  const eye=v(),aim=v()
  let wasFlying=false
  return {update(cam,t,finalEye,finalAim,processBench=false){
    // The tower slab sits just below the specimen and hides the studio grid.
    pier.visible=!processBench
    // Use the same travel parameter in both directions. By the time the
    // roof clears the cutaway the skyline has completely blended out.
    const visibility=t==null?0:1-smooth(t,.34,.79)
    if(visibility!==approach.value){
      approach.value=visibility
      for(const [mat,color] of finishes)mat.color.lerpColors(backdrop.value,color,visibility)
    }
    city.visible=visibility>0
    if(t==null||t>=1){
      lid.visible=false
      if(wasFlying){cam.position.copy(finalEye);cam.lookAt(finalAim);wasFlying=false}
      return
    }
    wasFlying=true
    // Continue the same approach through the district to the twelfth floor.
    const stage=Math.max(0,(t-.23)/.77)
    const k=smooth(stage,0,1),settle=smooth(stage,.29,1),lift=smooth(stage,.55,.84)
    const ratio=Math.max(1,1.36/cam.aspect)
    eye.set(9-32*k,32-10*k,108-57*k).multiplyScalar(ratio*1.98)
    const height=1-smooth(t,0,.33)
    eye.y+=height*380*ratio;eye.z+=height*92*ratio
    eye.x-=height*13
    eye.lerp(finalEye,settle)
    aim.set(-10*(1-k),-11+7*k,-7*(1-k)).lerp(finalAim,settle)
    cam.position.copy(eye);cam.lookAt(aim)
    lid.visible=lift<1
    lid.position.y=lift*39
    lid.position.z=-lift*17
  }}
}
