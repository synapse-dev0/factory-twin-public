import * as T from 'three'

// Each renderer owns its uniforms, geometry and materials. The product view
// overlays the plant, whereas the tooling view draws behind the workpiece.
export function workbenchBackdrop(overlay){
  // Dedicated soft projection backdrop, fading to the live plant.
  const wash=new T.ShaderMaterial({uniforms:{focus:{value:0},reveal:{value:0},azimuth:{value:0},centre:{value:.5},aspect:{value:1}},transparent:overlay,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform float focus;uniform float reveal;
    uniform float azimuth;uniform float centre;uniform float aspect;
    void main(){vec2 q=vec2((v.x-.60)*1.35,v.y-.46);
    vec3 c=mix(vec3(.037,.045,.055),vec3(.136,.158,.17),exp(-dot(q,q)*5.5));
    float d=length(vec2((v.x-.6)*1.37,(v.y-.157)*4.4));c+=vec3(.019,.046,.043)*exp(-d*2.);
    vec2 p=(v-vec2(.365,.535))*vec2(1.55,1.);
    c=mix(c,vec3(.014,.023,.034)+vec3(.061,.113,.127)*exp(-5.2*dot(p,p)),reveal);
    vec2 uv=vec2((v.x-centre)*aspect,v.y-.53);
    vec3 night=vec3(.045,.058,.073)+vec3(.136,.155,.18)*exp(-3.25*dot(uv,uv));
    float horizon=max(.001,.56-v.y);
    float cs=cos(azimuth),sn=sin(azimuth);
    vec2 ground=mat2(cs,sn,-sn,cs)*vec2(uv.x,.32)/horizon*3.8;
    vec2 lines=abs(fract(ground+.5)-.5)/max(fwidth(ground),vec2(.0001));
    float fade=smoothstep(.04,.46,horizon);
    float grid=(1.-min(1.,min(lines.x,lines.y)))*fade;
    night+=grid*vec3(.046,.06,.072);
    night+=vec3(.04,.043,.049)*reveal*exp(-6.*dot(uv,uv));
    c=mix(c,night,focus);
    gl_FragColor=vec4(c,mix(smoothstep(.01,.60,v.x)*.74,1.,focus));}`})
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),wash)
  screen.name='Workbench studio backdrop'
  screen.frustumCulled=false
  return screen
}
