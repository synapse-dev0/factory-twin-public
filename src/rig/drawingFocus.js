import * as T from 'three'
import {partMaterial} from './productFinish.js'

// A BOM row can stand for dozens of installed copies sharing one draw call.
// Keep the original instance table intact for picking. Only the selected
// drawing needs two render passes, one solid copy and its translucent peers.
export function drawingFocus(scene){
  const group=new T.Group(),matrix=new T.Matrix4()
  group.name='Focused drawing'
  scene.add(group)
  let source=null,solid=null,peers=null,outline=null,slot=-1
  function clear(){
    if(!source)return
    source.material.visible=true
    // Both meshes borrow the original geometry; only the outline owns its edges.
    solid.material.dispose()
    peers?.material.dispose()
    peers?.dispose()
    outline.geometry.dispose()
    outline.material.dispose()
    group.clear()
    source=solid=peers=outline=null
    slot=-1
  }
  function sync(view,drawing,occurrence){
    const mesh=view?.root.children.find(o=>o.visible&&o.name===drawing)
    const index=mesh?.userData.ids?.indexOf(occurrence)??occurrence
    if(!mesh||index<0||index>=mesh.count){clear();return null}
    if(source!==mesh||solid.geometry!==mesh.geometry){
      clear()
      source=mesh
      source.material.visible=false
      const {row}=mesh.userData
      solid=new T.Mesh(mesh.geometry,partMaterial(row))
      solid.name='Selected '+drawing
      solid.matrixAutoUpdate=false
      solid.material.emissive.setHex(0x0d2934)
      solid.material.emissiveIntensity=.44
      outline=new T.LineSegments(new T.EdgesGeometry(mesh.geometry,38),
        new T.LineBasicMaterial({color:0x79e3ff,transparent:true,depthWrite:false,opacity:.46}))
      outline.renderOrder=1
      solid.add(outline)
      group.add(solid)
      if(mesh.count>1){
        const faded=partMaterial(row)
        faded.transparent=true
        faded.depthWrite=false
        peers=new T.InstancedMesh(mesh.geometry,faded,mesh.count-1)
        peers.matrixAutoUpdate=false
        group.add(peers)
      }
    }
    if(peers)peers.material.opacity=mesh.material.opacity
    if(slot!==index){
      slot=index
      mesh.updateWorldMatrix(true,false)
      mesh.getMatrixAt(index,solid.matrix)
      solid.matrix.premultiply(mesh.matrixWorld)
      solid.matrixWorldNeedsUpdate=true
      if(peers){
        peers.matrix.copy(mesh.matrixWorld)
        peers.matrixWorldNeedsUpdate=true
        for(let j=0,n=0;j<mesh.count;j++){
          if(j===index)continue
          mesh.getMatrixAt(j,matrix)
          peers.setMatrixAt(n++,matrix)
        }
        peers.instanceMatrix.needsUpdate=true
        peers.computeBoundingSphere()
      }
      group.updateMatrixWorld(true)
    }
    return solid
  }
  function dispose(){clear();group.removeFromParent()}
  return {sync,clear,dispose}
}
