import * as T from 'three'

// The GLB used on the assembly line owns the livery. Only surface response
// and the finishes of internal, machined details are specific to this view.
// sRGB fallbacks let standalone drawing previews work without a loaded rig.
const coatings={
  bodyPaint:[0xf6b817,.265,.25,'BodyPaint'], porcelain:[0xe5e8e8,.295,.08,'Ceramic'],
  frame:[0x293139,.37,.46,'Blackened'], cast:[0x4e5861,.49,.62,'Forged'],
  blasted:[0x929ba1,.42,.77,'Shot blasted'], zinc:[0xc9d3dd,.225,.8,'Zinc'],
  safety:[0xfcaf35,.32,.29,'Signal'], rubber:[0x0c1721,.72,.015,'Rubber'],
  glass:[0x213844,.135,.54,'Tempered'], wire:[0x0c1721,.36,.64,'Rubber'],
  bronze:[0xd9b477,.275,.83],gunmetal:[0x414e60,.395,.73],
  aluminium:[0xc5cfdc,.32,.79],steel:[0xbac1c8,.24,.85],chrome:[0xe1e8ed,.185,.94],
  recess:[0x1e2631,.50,.52],lamp:[0xfff5dc,.17,.23],wear:[0x9196a1,.44,.78]
}
const shellKinds=Object.fromEntries(Object.entries(coatings)
  .filter(([kind,entry])=>kind!=='wire'&&entry[3]).map(([kind,entry])=>[entry[3],kind]))

export function assemblyPalette(rig){
  const colors=new Map()
  rig?.traverse(o=>{
    if(o.isMesh&&o.material.color)colors.set(o.material.name,o.material.color)
  })
  return Object.fromEntries(Object.entries(coatings).map(([key,[hex,roughness,metalness,name]])=>[
    key,{color:colors.get(name)?.clone()??new T.Color(hex),roughness,metalness}
  ]))
}
const fallback=assemblyPalette()

export function shellFinish(name,i,plate,palette=fallback){
  const kind=plate?'bodyPaint':i===9&&name==='Rubber'?'wire':shellKinds[name]
  return palette[kind]??palette.aluminium
}

export function finishGeometry(g,name,palette=fallback){
  const {count}=g.attributes.position
  const color=new Float32Array(3*count),response=new Float32Array(2*count)
  const {color:tint,roughness,metalness}=palette[name]
  for(let i=0;i<count;i++){
    tint.toArray(color,3*i)
    response[2*i]=roughness;response[2*i+1]=metalness
  }
  g.setAttribute('color',new T.BufferAttribute(color,3))
  g.setAttribute('finish',new T.BufferAttribute(response,2))
  return g
}

// Match the corresponding painted subassemblies in blender/rig.py. Do not
// apply body paint to bare fasteners, ground surfaces, glass or seals.
const stocks={
  bodyPaint:['UP-02','UP-03','UP-15','LK-01','LK-02','LK-03','LK-06','DH-02','KB-04','KB-06'],
  porcelain:['UP-07','UP-11'],
  frame:['TR-01','TR-12','TR-13','UP-01','UP-06','UP-10','DH-05'],
  cast:['TR-06','TR-07','TR-08','TR-14','UP-04','UP-14','DH-01','DH-08','KB-07','SF-05','SF-07'],
  blasted:['TR-02','TR-15','UP-05','UP-12','DH-09','KB-01','KB-08','KB-10','SF-06','SF-08'],
  zinc:['TR-04','KB-02','KB-03','KB-09'],
  bronze:['DH-04','WR-03'],
  chrome:['LK-07','DH-10','SF-10']
}
const drawingStock=new Map(Object.entries(stocks).flatMap(([kind,ids])=>ids.map(id=>[id,kind])))
export function finishFor(row){
  if(row.material==='NBR')return 'rubber'
  if(row.material==='GLASS')return 'glass'
  if(row.material==='LED')return 'lamp'
  if(row.shape==='hex')return 'zinc'
  if(row.shape==='rope')return 'wire'
  if(row.shape==='sheet')return row.code==='DP'?'aluminium':row.code==='EP'?'frame':'bodyPaint'
  if(/^[LMU]M-09$/.test(row.id))return 'cast'
  if(/^[LMU]M-10$/.test(row.id))return 'zinc'
  if(/^[LMU]M-1[23]$/.test(row.id))return 'blasted'
  return drawingStock.get(row.id)??'steel'
}

// Model-space noise scales with the part, not the image. Filter both
// layers with the pixel footprint to avoid speckling on a distant rig.
function surface(shader,sample){
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
    vec3 surfaceMm=${sample};
    float pixel=length(fwidth(surfaceMm));
    vec3 cell=fract(floor(surfaceMm*.54)*vec3(.1031,.1030,.0973));
    cell+=dot(cell,cell.yzx+33.33);
    float stipple=fract((cell.x+cell.y)*cell.z)-.5;
    float textureWeight=(1.-smoothstep(1.,6.,pixel))*smoothstep(.15,.4,roughnessFactor);
    vec3 lay=surfaceMm*vec3(.032,.044,.027);
    float rolling=sin(lay.x+sin(lay.y))*sin(lay.z+lay.y*.63+sin(lay.x));
    float castWeight=smoothstep(.26,.51,roughnessFactor)*smoothstep(.22,.5,metalnessFactor);
    float mill=rolling*(1.-smoothstep(8.,41.,pixel))*castWeight;
    roughnessFactor=clamp(roughnessFactor+stipple*textureWeight*.12+mill*.024,.09,1.);
    diffuseColor.rgb*=1.+stipple*textureWeight*.093+mill*.041;
    #include <lights_physical_fragment>`)
}
export function shellSurface(shader){
  const varying='varying vec3 vRigSurface;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vRigSurface=position*1000.;`)
  shader.fragmentShader=varying+shader.fragmentShader
  surface(shader,'vRigSurface')
}

export function partMaterial(row){
  const glass=row.material==='GLASS'
  const mat=new T.MeshStandardMaterial({vertexColors:true,transparent:glass,opacity:glass?.68:1,depthWrite:!glass})
  // Model-space millimetres keep the satin grain attached to a part when
  // the user rotates it. Fade it below one pixel to avoid moire in overview.
  const varying='varying vec2 vFinish; varying vec3 vStock;\n'
  const [w,h,d]=row.dims
  const extents=new T.Vector3(w,h,row.shape==='box'||row.shape==='sheet'?d:w)
  if(row.axis==='x'&&row.shape!=='box')extents.set(h,w,w)
  if(row.axis==='z'&&row.shape==='shaft')extents.set(w,w,h)
  const wire=row.shape==='rope'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.stockSpan={value:extents}
    shader.vertexShader='attribute vec2 finish;\n'+varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vStock=position;
      vFinish=finish;`)
    shader.fragmentShader='uniform vec3 stockSpan;\n'+varying+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      float mm=dot(vStock,vec3(.21,.96,.19));
      float visibleGrain=1.-smoothstep(.45,3.,fwidth(mm));
      float tooling=visibleGrain*(sin(mm*1.75)+.52*sin(mm*3.9+.1*sin(mm)));
      float broad=sin(dot(vStock,vec3(.018,.009,.012)));
      roughnessFactor=clamp(vFinish.x+vFinish.y*(tooling*.017+.009*broad),.12,.88);
      metalnessFactor=vFinish.y;`).replace('#include <opaque_fragment>',`
      // Let the softbox fall off towards the underside of each housing.
      vec3 local=vStock/max(stockSpan,vec3(1.));
      float level=clamp(.53+local.y-.23*local.x+.13*local.z,0.,1.);
      float sheen=.55+.45*smoothstep(-.05,1.07,level);
      outgoingLight*=mix(sheen,1.,vFinish.y*.68);
      #include <opaque_fragment>`)
    surface(shader,'vStock')
    // Separated windows lose the cab behind them. Keep the factory tint,
    // and let the upper part of the pane catch a soft sky reflection.
    if(glass)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float sky=smoothstep(-.45,.51,local.y+.23*(local.x+local.z)+.11*normal.x);
      float pane=1.-smoothstep(.20,.41,vFinish.x);
      // Paint the steel guard at full opacity while preserving group fades.
      diffuseColor.a*=mix(1./.68,1.,pane);
      outgoingLight+=pane*(diffuseColor.rgb*(.29+.65*sky)+vec3(.014,.019,.026)*sky);
      #include <opaque_fragment>`)
    if(wire){
      shader.vertexShader='varying float vLay;\n'+shader.vertexShader.replace('vStock=position;',`
        vStock=position;
        vLay=6.2831853*(6.*uv.y-330.*uv.x);`)
      shader.fragmentShader='varying float vLay;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float twist=1.-smoothstep(1.,3.14,fwidth(vLay));
        outgoingLight*=1.-twist*(.18+.24*cos(vLay)+.093*cos(vLay*2.));
        #include <opaque_fragment>`)
    }
  }
  mat.customProgramCacheKey=()=>wire?'spiral-wire':glass?'cab-window':'product-stock-v1'
  return mat
}

// The design viewer uses its own reflection environment. Broad ribbons of
// light give polished metal a distinct moving reflection even in a still rig.
export function studioEnvironment(){
  const w=512,h=256,pixels=new Uint16Array(w*h*4)
  const half=T.DataUtils.toHalfFloat
  const smooth=T.MathUtils.smoothstep
  const panel=(x,y,hw,hh,f)=>1-smooth(Math.max(Math.abs(x)-hw,Math.abs(y)-hh),-f,f)
  for(let j=0;j<h;j++){
    const lat=((j+.5)/h-.5)*Math.PI,up=Math.sin(lat)
    const base=.034+.17*smooth(up,-.32,.95)+.059*smooth(-up,.28,.85)
    for(let i=0;i<w;i++){
      const a=((i+.5)/w-.5)*2*Math.PI
      const ceiling=panel(a-.05,lat-1.07,2.75,.235,.16)*1.64
      const key=panel(a-.26,lat-.36,.405,.54,.088)*3.6
      const strip=panel(a-1.91,lat-.07,.089,.88,.046)*6.2
      const edge=panel(a+1.35,lat-.36,.67,.12,.09)*4.4
      const bounce=panel(a+2.51,lat+.39,.17,.81,.085)*2.35
      // Slim overhead strips break up the softbox highlight on curved paint.
      const stripX=Math.abs(((a+Math.PI)*3.5/Math.PI)%1-.5)
      const roof=panel(stripX,lat-.79,.032,.28,.017)*4.7
      const skirt=panel(a-1.,lat+.62,1.47,.065,.06)*.65
      const p=4*(i+j*w)
      pixels[p]=half(base*.94+roof*.94+ceiling+key+strip*.88+edge*.82+bounce+skirt)
      pixels[p+1]=half(base*.99+roof+ceiling*.99+key*.95+strip*.88+edge*.87+bounce*.86+skirt)
      pixels[p+2]=half(base*1.09+roof*1.04+ceiling*1.08+key*.91+strip+edge*1.08+bounce*.74+skirt*1.2)
      pixels[p+3]=half(1)
    }
  }
  const texture=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType)
  texture.name='Product studio'
  texture.mapping=T.EquirectangularReflectionMapping
  texture.colorSpace=T.LinearSRGBColorSpace
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}
