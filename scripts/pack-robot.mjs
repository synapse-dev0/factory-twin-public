// Adaptation of ROS-Industrial abb_irb6700_support (Apache 2.0).
// Pass the directory containing the original 200/260 and common visual STL files.
import {readFileSync,writeFileSync} from 'node:fs'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
import {mergeVertices,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
await simplifier.ready
const result=[]
for(const name of ['base_link','link_1','link_2','link_3','link_4','link_5','link_6','cylinder','piston']){
  const file=readFileSync(process.argv[2]+'/'+name+'.stl')
  const g=new STLLoader().parse(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength))
  g.rotateX(-Math.PI/2)
  g.deleteAttribute('normal')
  const geom=mergeVertices(g,.00002)
  const pos=geom.attributes.position.array
  const out=[]
  for(const level of [1,.102]){
    const indices=geom.index.array
    const idx=level===1?indices:simplifier.simplify(new Uint32Array(indices),pos,3,3*Math.floor(indices.length/3*level),.027)[0]
    const geo=new T.BufferGeometry().setAttribute('position',geom.attributes.position).setIndex(new T.Uint32BufferAttribute(idx,1))
    const smooth=mergeVertices(toCreasedNormals(geo,.69),.00002)
    const a=smooth.attributes.position,b=smooth.attributes.normal,values=[a.count,smooth.index.count]
    for(let j=0;j<a.count*3;j++)values.push(Math.round(a.array[j]*20000))
    for(let j=0;j<a.count*3;j++)values.push(Math.round(b.array[j]*32767))
    for(const v of smooth.index.array)values.push(v)
    if(a.count>65535||smooth.index.count>65535)throw Error(name)
    out.push(Buffer.from(Int16Array.from(values).buffer).toString('base64'))
  }
  result.push(out)
}
writeFileSync('src/assets/irb6700.js','// Adapted from ROS-Industrial abb_irb6700_support (Apache-2.0). Z-up converted to Y-up, simplified and quantized. See public/ABB-LICENSE.txt.\nexport default '+JSON.stringify(result))
