import * as T from 'three'

// One static ground surface. Metre-space markings stay aligned with the entrances.
export function district(parent){
  const ground=new T.Mesh(new T.PlaneGeometry(2600,2600),new T.ShaderMaterial({
    vertexShader:`varying vec2 p;
      void main(){p=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      float line(float d,float r){float a=max(fwidth(d)*.64,.02);return 1.-smoothstep(r-a,r+a,abs(d));}
      void main(){
        vec2 q=abs(p),v=q-vec2(141.,95.);
        float gap=length(max(q-vec2(108.,64.),0.));
        float dist=min(abs(v.x),abs(v.y));
        float along=abs(v.x)<abs(v.y)?p.y:p.x;
        float gate=min(abs(p.x+42.),abs(p.x-26.));
        float drive=max(line(gate,5.)*step(q.y,95.),line(p.y,5.)*step(q.x,141.));
        float road=max(line(dist,8.),drive);
        vec3 c=mix(vec3(.025,.035,.049),vec3(.011,.017,.026),road);
        float clear=step(9.,max(abs(v.x),abs(v.y)))*(1.-drive);
        float stripes=line(dist-7.4,.1)+line(dist-3.7,.07)*step(mod(along,5.),2.1);
        c+=clear*(stripes*vec3(.051,.062,.078)+line(dist,.13)*vec3(.089,.067,.04));
        c+=drive*line(q.y-82.,1.1)*step(fract(p.x),.47)*.066;
        float apron=step(gap,13.)*step(q.x,108.)*step(62.,q.y);
        c+=apron*(1.-drive)*line(mod(p.x,3.5)-1.75,.055)*.035;
        c+=vec3(.12,.079,.035)*exp(-.017*gate*gate-.09*abs(q.y-65.));
        c*=1.-.8*exp(-gap*.41);
        c=mix(c,vec3(.00857,.01764,.0356),smoothstep(20.,96.,gap));
        gl_FragColor=vec4(c,1.);
      }`
  }))
  ground.name='Apron'
  ground.rotation.x=-Math.PI/2
  ground.position.y=-.12
  parent.add(ground)
}
