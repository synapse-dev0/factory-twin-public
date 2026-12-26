import * as T from 'three'
import {mesh} from './workshop'
import {outlines,bores} from "./profiles.js"
export {outlines,bores}
export function pieceShape(i,depth){
  const path=new T.Shape(outlines[i].map(([x,y])=>new T.Vector2(x,-y)))
  path.closePath()
  for(let [x,y,r] of bores[i]){const h=new T.Path();h.absarc(x,-y,r,0,Math.PI*2,true);path.holes.push(h)}
  const geo=new T.ExtrudeGeometry(path,{depth,bevelSize:.008,bevelThickness:.007,bevelSegments:2,curveSegments:24})
  geo.rotateX(-Math.PI*.5)
  return geo
}
export function makeBlank(parent,i,m,x,y,z){return mesh(parent,pieceShape(i,.062),m,x,y,z)}
