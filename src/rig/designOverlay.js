import * as T from 'three'

// Only one occurrence is shown in overlay mode. Its datum comes from the
// actual instance matrix, never from the camera or a screen-space projection.
export function clearComparison(mesh){
  const old=mesh.userData.compareLines
  if(!old)return
  mesh.remove(old)
  old.geometry.dispose()
  old.material.dispose()
  delete mesh.userData.compareLines
}
export function syncComparison(mesh,book,palette,build,ratioAxis){
  const c=book?.comparison
  const active=c?.id===mesh.name
  const compare=active&&c.mode==='overlay'
  const related=c?.mode==='peers'&&c.peers.includes(mesh.name)
  const m=mesh.material
  if(m.userData.inspectionTint){
    m.color.set(0xffffff)
    delete m.userData.inspectionTint
  }
  if(c?.mode==='peers'||compare){
    m.userData.inspectionTint=true
    m.color.set(active?0xffb42b:related?0x146572:0x252e39)
    if(!related&&!active)m.emissiveIntensity=.04
  }
  if(compare||active&&c.mode==='peers'||related){
    m.emissive.set(related?0x16beb4:0xffa516)
    m.emissiveIntensity=related?.76:.62
  }
  if(!compare){clearComparison(mesh);return}
  const ref=c.before
  const key=[ref.id,...ref.dims,JSON.stringify(ref.holes||ref.bores),ref.teeth].join('/')
  if(key!==mesh.userData.compareLines?.name){
    clearComparison(mesh)
    const geometry=build(ref,palette)
    const line=new T.LineSegments(new T.EdgesGeometry(geometry,32),new T.LineBasicMaterial({
      color:0xd2e6f4,transparent:true,depthTest:false,depthWrite:false,opacity:.64
    }))
    geometry.dispose()
    line.name=key;line.matrixAutoUpdate=false;line.renderOrder=8;line.raycast=()=>{}
    mesh.add(line);mesh.userData.compareLines=line
  }
  const line=mesh.userData.compareLines
  mesh.getMatrixAt(0,line.matrix)
  const ratio=book.scales[mesh.name]
  if(ratio){
    const scale=new T.Vector3(1,1,1)
    scale[ratioAxis]=1/ratio
    line.matrix.scale(scale)
  }
  line.matrixWorldNeedsUpdate=true
}
