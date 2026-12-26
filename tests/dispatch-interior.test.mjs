import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {dispatchLight,dispatchSun,dispatchFinishes,lightDispatchRoom} from '../src/rig/dispatchInterior.js'

test('Window projection, work lights and contact occlusion occupy separate channels',()=>{
  const {map,contact}=dispatchLight()
  const {data,width,height}=map.image
  function sample(x,z,channel){
    return data[4*(Math.floor((z+6)*height/13)*width+Math.floor((x+4)*width/26))+channel]
  }
  const [dx,dy,dz]=dispatchSun
  const z=6.09-2*dz/dy
  assert.ok(sample(9-2*dx/dy,z,3)>sample(8-2*dx/dy,z,3)+170)
  assert.equal(sample(9,-3,3),0)
  assert.ok(sample(9,1.17,1)>sample(9,-2,1)+110)
  assert.ok(sample(.49,-2.21,1)>sample(4,-2.21,1))
  const light=sample(9,1.17,1)
  contact(9,1.17,.4,.5)
  assert.ok(sample(9,1.17,2)>sample(8,1.17,2))
  assert.equal(sample(9,1.17,1),light)
  assert.equal(map.minFilter,T.LinearFilter)
})

test('Dispatch surfaces share a fixed atlas, excluding the live screens and external materials',()=>{
  const {carpet,oak,ash}=dispatchFinishes()
  assert.equal(ash.map,oak.map)
  assert.ok(carpet.map.generateMipmaps&&carpet.map.anisotropy>1)
  const deck=new T.Group(),plant=new T.MeshStandardMaterial(),screen=new T.MeshBasicMaterial()
  deck.position.y=4.33
  const outside=plant.onBeforeCompile,original=screen.onBeforeCompile
  const {map}=dispatchLight()
  let releases=0
  map.addEventListener('dispose',()=>releases++)
  const frame=plant.clone()
  for(const mat of [carpet,oak,frame,screen])deck.add(new T.Mesh(new T.BoxGeometry(),mat))
  lightDispatchRoom(deck,map,carpet)
  assert.equal(plant.onBeforeCompile,outside)
  assert.equal(screen.onBeforeCompile,original)
  assert.equal(deck.children.filter(o=>o.isLight).length,0)
  for(const m of [carpet,oak,frame]){
    const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,
      fragmentShader:T.ShaderLib.standard.fragmentShader}
    m.onBeforeCompile(shader)
    assert.equal(shader.uniforms.roomLight.value,map)
    assert.equal(shader.uniforms.roomOrigin.value.y,4.33)
    assert.match(shader.vertexShader,/instanceMatrix\*rp/)
    assert.match(shader.fragmentShader,/texture2D\(roomLight,projected\)/)
  }
  carpet.dispose()
  carpet.dispose()
  assert.equal(releases,1)
})
