import * as T from 'three'
import {vec,group,mesh} from './workshop'
export {robot} from './manipulator'
export function arc(parent,m,fine=false){
  const g=group(parent),light=new T.PointLight(0xb9e1ff,6,3,1.7)
  g.add(light);light.position.set(0,fine?.084:.16,fine?.068:0)
  const core=mesh(g,new T.SphereGeometry(fine?.012:.045,14,9),m.blue)
  const shader=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=uv-.5;vec4 a=modelViewMatrix*vec4(0.,0.,0.,1.);a.xy+=position.xy;gl_Position=projectionMatrix*a;}`,
    fragmentShader:`varying vec2 p;void main(){float r=length(p);float f=pow(max(0.,1.-2.*r),4.);float beam=exp(-abs(p.y)*155.)*pow(max(0.,1.-abs(p.x)*2.),3.);gl_FragColor=vec4(vec3(.16,.46,1.)*(f*2.+beam)+vec3(pow(f,5.)*3.),1.);}`})
  const flare=mesh(g,new T.PlaneGeometry(2.12,2.12),shader);flare.frustumCulled=false;if(fine)flare.geometry.scale(.4,.4,1)
  const sparks=new T.InstancedMesh(new T.CylinderGeometry(fine?.002:.011,fine?.0006:.003,1,5),m.glow,fine?46:82)
  sparks.frustumCulled=false;g.add(sparks)
  const o=new T.Object3D(),up=vec(0,1,0)
  return (position,t,active,grinding=false)=>{
    flare.visible=core.visible=!grinding
    g.visible=active;light.intensity=active&&!grinding?(fine?.21:1)*(5+2.4*Math.sin(61*t)):0
    g.position.copy(position)
    if(!active)return
    for(let i=0;i<sparks.count;i++){
      const phase=(i*.382+t*(1.95+(i%9)*.125))%1,a=i*2.3999,s=.5+(i%12)*.089,k=1.3+(i%5)*.338
      const dt=phase*(fine?.21:.42),vel=vec(s*Math.cos(a),k-9.81*dt,s*Math.sin(a))
      o.position.set(dt*vel.x,k*dt-4.905*dt*dt,dt*vel.z)
      o.scale.setScalar(1-phase);o.scale.y*=fine?.059:.127
      if(o.position.y<0)o.scale.setScalar(0)
      o.quaternion.setFromUnitVectors(up,vel.normalize())
      o.updateMatrix();sparks.setMatrixAt(i,o.matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
  }
}
