import * as T from 'three'
import {studyProject,projectOf} from './engineeringProjects'
import {partMaterial} from './productFinish'
import {plateBlank,toolingTable} from './processTooling'
import {shapeOf} from './partView'
import {drawingGeometry} from './excavatorView'
import {paintReview,plotSheet} from './toolingCard'

// This study borrows the workbench's finishes, never its mutable clamp state.
// Its only inputs are the department's selected job and preview clock.
export function toolingStudy({finishes,palette,texture,contact,compact,sheet}){
  const root=new T.Group(),bench=new T.Group()
  root.name='Digital fixture'
  root.add(bench)
  const table=toolingTable(bench,finishes,compact,(bed,x,z,w,d,round,y)=>contact(bed,x,z,4.04,2.5,round,y))
  for(const {jaw} of table.jaws)contact(jaw,0,0,.54,.41,false,.002)
  const map=texture(1920,1080,()=>{})
  let job,mesh,active=false,start=0,lastOpening,phase,ticket=0
  const initial=studyProject(projectOf({},0,0))
  function load(r){
    if(mesh){
      root.remove(mesh);mesh.geometry.dispose();mesh.material.dispose()
    }
    const blank=r.source===0&&r.row?plateBlank(r):null
    bench.visible=!!blank
    const geo=blank?.geometry||(r.model?drawingGeometry(r.part,palette):shapeOf(r.part,palette))
    mesh=new T.Mesh(geo,partMaterial(r.part))
    mesh.name='Fixture workpiece / '+r.part.id
    if(blank){
      mesh.rotation.x=-Math.PI/2;mesh.scale.setScalar(blank.k)
      mesh.position.y=.526
      table.fit(blank,r.p.edgeDatum)
    }else{
      geo.center();geo.computeBoundingSphere()
      mesh.scale.setScalar(1.49/Math.max(geo.boundingSphere.radius,.01))
      mesh.position.y=.42
    }
    root.add(mesh)
    const feet=table.jaws.map(({jaw})=>{
      const {x,z}=new T.Vector3(0,0,-.252).applyQuaternion(jaw.quaternion).add(jaw.position)
      return [x,z]
    })
    job={r,blank,feet}
  }
  function update(state={},time=0,tour=0){
    const r=state.toolingProject||job?.r||initial
    const selected=state.section===1&&!state.workspace
    const changed=r!==job?.r
    if(changed)load(r)
    if(changed||job.en!==!!state.en){
      const en=job.en=!!state.en
      job.tr=s=>en&&s.includes('|')?s.split('|')[1]:s.split('|')[0]
      plotSheet(sheet.image.getContext('2d'),job)
      sheet.needsUpdate=true
      phase=-1
    }
    if(selected&&(changed||!active))start=time+(active?.18:.82)
    active=selected
    // Locate the finished plate before the arms swing and the feet descend.
    // Hold the result for reading. Reduced motion and the tour have fixed poses.
    let opening=0
    if(job.blank){
      if(selected){
        if(state.open||!r.p.clamped)opening=1
        else if(state.motion&&!state.reduced)opening=1-T.MathUtils.smoothstep(time-start,0,1.8)
      }else opening=tour
      opening=Math.round(opening*40)/40
    }
    const step=opening===1?0:opening===0?2:1
    if(lastOpening===opening&&phase===step)return ticket
    if(job.blank)table.move(true,time,true,opening)
    lastOpening=opening
    if(phase!==step){
      phase=step
      const c=map.image.getContext('2d')
      c.save();c.scale(1.2,1.2);paintReview(c,job,phase);c.restore()
      map.needsUpdate=true
    }
    return ++ticket
  }
  return {root,map,update}
}
