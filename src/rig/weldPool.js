import * as T from 'three'
import {group,mesh,vec} from '../workshop'

// Coordinates follow the active face. No wall clock or retained particles,
// so reversing the process slider also restores the arc, plume and spatter.
export function weldPool(root,m){
  const g=group(root)
  g.name='Active weld pool'
  const light=new T.PointLight(0x8dc6ff,0,2.9,1.85)
  // Keep the emitter registered between passes to avoid recompiling
  // every material in the entire hall each time the torch strikes.
  light.name='Weld emission'
  root.add(light)
  const tip=mesh(g,new T.SphereGeometry(.012,12,8),m.blue)
  tip.castShadow=false
  const halo=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy;p.z+=.032;
        gl_Position=projectionMatrix*p;v=uv*2.-1.;
      }`,
    fragmentShader:`varying vec2 v;
      void main(){
        float r=length(v);
        float glow=2.5*exp(-r*11.)+.12*exp(-r*5.9);
        float core=12.*exp(-r*39.);
        float ray=.3*exp(-abs(v.y)*145.-abs(v.x)*5.);
        gl_FragColor=vec4(vec3(.095,.41,1.)*(glow+ray)+vec3(.9,1.,1.)*core,1.);
      }`
  })
  const flash=mesh(g,new T.PlaneGeometry(1.27,1.27),halo)
  flash.renderOrder=4
  const smoke=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:`varying vec2 coord; varying float age;
      uniform float time;
      void main(){
        float seed=float(gl_InstanceID);
        float t=fract(seed/14.+time*.9);
        age=t;coord=uv*2.-1.;
        vec3 center=vec3(-t*.125+.052*t*sin(3.*seed+2.7*t),t*.51,.031+t*(.04+.035*cos(seed)));
        vec4 p=modelViewMatrix*vec4(center,1.);
        p.xy+=position.xy*(.065+t*.39);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 coord; varying float age;
      void main(){
        float q=length(coord)+.09*sin(coord.x*7.+age*9.)*sin(coord.y*9.-age*14.);
        float a=(1.-smoothstep(.1,1.,q))*smoothstep(0.,.14,age)*(1.-age);
        gl_FragColor=vec4(mix(vec3(.45,.74,1.27),vec3(.27,.34,.43),smoothstep(.0,.55,age)),.24*a);
      }`
  })
  const vapor=new T.InstancedMesh(new T.PlaneGeometry(),smoke,14)
  vapor.name='Weld fume';vapor.frustumCulled=false;g.add(vapor)
  const sparks=new T.InstancedMesh(new T.CylinderGeometry(.0022,.00051,1,5),
    new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),84)
  sparks.name='Hot particles';sparks.frustumCulled=false;g.add(sparks)
  const pose=new T.Object3D(),up=vec(0,1,0),vel=vec(),colour=new T.Color()
  return (point,t,on,grinding=false)=>{
    g.visible=on
    light.intensity=0
    const side=Math.sign(point.z)||1
    g.position.copy(point);g.rotation.y=side<0?Math.PI:0
    light.position.set(point.x,point.y+.067,point.z+.075*side)
    light.color.setHex(grinding?0xff9123:0x83baff)
    if(!on)return
    const pulse=.88+.08*Math.cos(t*58)+.04*Math.sin(t*124)
    flash.visible=tip.visible=vapor.visible=!grinding
    flash.scale.setScalar(pulse)
    smoke.uniforms.time.value=t
    light.intensity=(grinding?.095:1.34)*pulse
    sparks.count=grinding?84:52
    for(let i=0;i<sparks.count;i++){
      const a=i*2.39996,tau=(i*.397+t*(2.55+.093*(i%9)))%1
      const dt=tau*(grinding?.25:.265)
      const speed=.83+(i%13)*.158
      const dx=grinding?-1.79-speed:Math.cos(a)*speed
      const dy=grinding?.12+.052*(i%12):.51+.153*(i%13)
      const dz=grinding?.65+.44*Math.sin(a):(.13+.76*Math.abs(Math.sin(a)))*speed
      pose.position.set(dx*dt,dy*dt-4.905*dt*dt,dz*dt)
      vel.set(dx,dy-9.81*dt,dz)
      pose.scale.setScalar(.95-.55*tau)
      pose.scale.y=vel.length()*(grinding?.027:.015)*(1-tau*.61)
      if(pose.position.y<-.006&&pose.position.z<.1)pose.scale.setScalar(.0001)
      pose.quaternion.setFromUnitVectors(up,vel.normalize())
      pose.updateMatrix();sparks.setMatrixAt(i,pose.matrix)
      sparks.setColorAt(i,colour.setRGB(6.5*(1-tau),2.7*(1-tau)**3,.33*(1-tau)**6))
    }
    sparks.instanceMatrix.needsUpdate=true;sparks.instanceColor.needsUpdate=true
  }
}
