import {Frustum,Matrix4,Sphere} from 'three'

// The workshop uses plant-wide instancing. A batch that touches one corner
// of a room view would normally submit every machine in the building.
// Only compact opaque, static batches, once per settled office framing.
// Their ordering has no semantic meaning. Keep every instance in the buffer
// so a gesture or departure can immediately restore the full factory.
export function workshopView(workshop){
  const batches=workshop.children.filter(o=>o.isInstancedMesh&&o.count>96&&!o.material.transparent)
    .map(mesh=>({mesh,total:mesh.count}))
  const frustum=new Frustum(),sphere=new Sphere(),instance=new Matrix4()
  const projection=new Matrix4(),last=new Matrix4()
  let cropped=false
  function swap(attr,a,b){
    if(!attr)return
    const {array,itemSize}=attr
    for(let j=0;j<itemSize;j++){
      const from=a*itemSize+j,to=b*itemSize+j
      const tmp=array[from];array[from]=array[to];array[to]=tmp
    }
  }
  return camera=>{
    if(!camera){
      if(cropped)for(const {mesh,total} of batches)mesh.count=total
      cropped=false
      return
    }
    camera.updateMatrixWorld()
    workshop.updateWorldMatrix(true,false)
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(workshop.matrixWorld)
    if(cropped&&last.equals(projection))return
    last.copy(projection)
    cropped=true
    frustum.setFromProjectionMatrix(projection)
    for(const {mesh,total} of batches){
      mesh.count=total
      // Keep bounds for the full batch, including when arriving directly.
      if(!mesh.boundingSphere)mesh.computeBoundingSphere()
      const {instanceMatrix,instanceColor,geometry}=mesh
      let n=0,changed=false
      for(let i=0;i<total;i++){
        mesh.getMatrixAt(i,instance)
        sphere.copy(geometry.boundingSphere).applyMatrix4(instance)
        if(!frustum.intersectsSphere(sphere))continue
        if(i!==n){
          swap(instanceMatrix,i,n)
          swap(instanceColor,i,n)
          changed=true
        }
        n++
      }
      if(changed){
        instanceMatrix.needsUpdate=true
        if(instanceColor)instanceColor.needsUpdate=true
      }
      mesh.count=n
    }
  }
}
