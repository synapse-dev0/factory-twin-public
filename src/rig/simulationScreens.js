import * as T from 'three'
import {drawBatches} from './programWarmup.js'
import {orderMonitor} from './orderMonitors'

// Draw the two digital studies into the office displays. Reuse the same
// GL context, and only redraw a study when its pose changes.
export function simulationScreens(monitors,fixture,robot,environment,texture,plant){
  const views=[fixture.root,robot].map((model,i)=>{
    const scene=new T.Scene()
    scene.name=i?'Offline welding simulation':'Tooling CAD model'
    scene.environment=environment;scene.environmentIntensity=i?.5:.82
    scene.background=i?texture(960,540,c=>{
      c.fillStyle='#162835';c.fillRect(0,0,960,540)
      c.lineWidth=1;c.strokeStyle='#223746'
      for(let x=0;x<=960;x+=30){c.beginPath();c.moveTo(x,0);c.lineTo(x,540);c.stroke()}
      for(let y=0;y<=540;y+=30){c.beginPath();c.moveTo(0,y);c.lineTo(960,y);c.stroke()}
      c.fillStyle='#0d1a26';c.fillRect(0,0,960,48);c.fillRect(0,498,960,42)
      c.fillStyle='#84e3cb';c.font='bold 21px monospace'
      c.fillText('03B  ROBOT SIMULATION    /    WELD PATH',21,32)
      c.fillStyle='#d5e3ee';c.fillText('3D',875,32)
      c.fillStyle='#91b7ca';c.font='17px monospace'
      c.fillText('TOOL 01      TCP    /    LINEAR',22,525)
      c.fillText('OFFLINE',860,525)
      for(const [x,y,col] of [[47,8,'#fc8a65'],[-23,15,'#69c898'],[0,-49,'#68ade8']]){
        c.strokeStyle=col;c.lineWidth=3;c.beginPath();c.moveTo(61,447);c.lineTo(61+x,447+y);c.stroke()
      }
    }):fixture.map
    const key=new T.DirectionalLight(0xfff6ed,3.1)
    key.position.set(-3,6,5)
    scene.add(model,key,new T.HemisphereLight(0xf0f8ff,0x85949e,1.53))
    if(!i){
      const rim=new T.DirectionalLight(0xc6e7ff,2.4)
      rim.position.set(1,4,-5);scene.add(rim)
    }
    const width=i?5.31:6.86,h=width*9/16,axis=i?.5:.35
    const camera=new T.OrthographicCamera(-width*axis,width*(1-axis),h/2,-h/2,.1,40)
    const target=new T.Vector3(0,i?.706:.34,0)
    camera.position.copy(target).add(new T.Vector3(...(i?[2.42,3.64,9]:[2.68,9.2,10.2])))
    camera.lookAt(target)
    const buffer=new T.WebGLRenderTarget(i?960:1920,i?540:1080,{samples:2})
    buffer.texture.name=scene.name
    monitors[i].material=new T.MeshBasicMaterial({map:buffer.texture,toneMapped:!!i})
    monitors[i].castShadow=false
    let pose=null,order
    const background=scene.background
    return {
      prepareLighting(renderer,prefilter){
        renderer.setRenderTarget(buffer)
        prefilter.compileEquirectangularShader()
      },
      compile(renderer){
        renderer.setRenderTarget(buffer)
        renderer.compile(scene,camera)
      },
      *prime(renderer){
        yield* drawBatches(scene,()=>{
          const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
          renderer.shadowMap.enabled=false
          // Only the completed study needs a full-resolution image. Keep
          // the real target and shaders but avoid resolving a whole screen
          // of fragments for each individual material.
          const prior=buffer.scissor.clone(),test=buffer.scissorTest
          try{
            buffer.scissor.set(0,0,1,1)
            buffer.scissorTest=true
            renderer.setRenderTarget(buffer)
            renderer.render(scene,camera)
          }finally{
            buffer.scissor.copy(prior)
            buffer.scissorTest=test
            renderer.setRenderTarget(previous)
            renderer.shadowMap.enabled=shadows
          }
        })
      },
      render(renderer,value,state,time){
        let lens=camera
        const useOrder=plant&&state?.batch&&state.orderPlan&&state.section===(i?3:1)
        if(useOrder){
          order??=orderMonitor(scene,!!i,plant,texture)
          const panel=order.draw(state,time)
          lens=panel.camera
          value=panel.key
          model.visible=false
        }else if(order&&!model.visible){
          order.hide()
          model.visible=true
          scene.background=background
        }
        if(pose===value)return
        renderer.setRenderTarget(buffer)
        renderer.render(scene,lens)
        pose=value
      },
      dispose(release){
        scene.traverse(o=>{
          if(o.geometry)release.add(o.geometry)
          if(o.material)release.add(o.material)
          if(o.isInstancedMesh)release.add(o)
        })
        release.delete(buffer.texture)
        order?.dispose()
        background.dispose()
        buffer.dispose()
      }
    }
  })
  return {
    *prime(renderer,index){
      yield* views[index].prime(renderer)
    },
    prepareLighting(renderer,prefilter){
      const previous=renderer.getRenderTarget()
      try{views[0].prepareLighting(renderer,prefilter)}
      finally{renderer.setRenderTarget(previous)}
    },
    compile(renderer,index){
      const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
      renderer.shadowMap.enabled=false
      try{
        if(index==null)for(const view of views)view.compile(renderer)
        else views[index].compile(renderer)
      }
      finally{renderer.setRenderTarget(previous);renderer.shadowMap.enabled=shadows}
    },
    update(renderer,open,u,state,time,only){
      const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
      renderer.shadowMap.enabled=false
      try{
        if(only!==1)views[0].render(renderer,open,state,time)
        if(only!==0)views[1].render(renderer,u,state,time)
      }finally{renderer.setRenderTarget(previous);renderer.shadowMap.enabled=shadows}
    },
    dispose(release){views.forEach(view=>view.dispose(release))}
  }
}
