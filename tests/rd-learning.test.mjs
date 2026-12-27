import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cueFor,learn,progressOf,saveLearning,loadLearning,learningKey} from '../src/rig/rdLearning.js'

test('R&D actions allow free order, repeat without double counting and reset independently',()=>{
  let s=learn({},'reset')
  assert.equal(cueFor(s,-1,false),null)
  assert.equal(cueFor(s,3,false),'start')
  s=learn(s,'hide',3)
  assert.equal(cueFor(s,3,false),null)
  assert.equal(cueFor(s,3,true),'hint')
  s=learn(s,'done',3)
  assert.equal(cueFor(s,3,true),'result')
  assert.equal(learn(s,'done',3),s)
  assert.equal(learn(s,'done',5),s)
  s=learn(s,'clear')
  assert.equal(cueFor(s,3,true),null)
  s=learn(s,'again',3)
  assert.equal(cueFor(s,3,false),'start')
  s=learn(learn(s,'skip',3),'done',3)
  assert.equal(cueFor(s,3,true),null)
  assert.deepEqual(progressOf(s),{next:0,count:1,total:5})
  s=learn(s,'mute')
  assert.equal(cueFor(s,0,false),null)
  for(const i of [4,1,0,2])s=learn(s,'done',i)
  assert.equal(s.receipt,null)
  assert.deepEqual(progressOf(s),{next:-1,count:5,total:5})
  assert.deepEqual(learn(s,'reset'),{done:0,hidden:0,muted:false})
})

test('R&D preference storage drops transient and business state, tolerates malformed and blocked storage',()=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  let raw='invalid'
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem(k){assert.equal(k,learningKey);return raw},
      setItem(k,v){assert.equal(k,learningKey);raw=v}
    }})
    const blank=learn({},'reset')
    assert.deepEqual(loadLearning(),blank)
    saveLearning({...learn(blank,'done',2),repeat:1,order:'CT-001'})
    assert.deepEqual(JSON.parse(raw),{done:4,hidden:0,muted:false})
    assert.equal(progressOf(loadLearning()).count,1)
    Object.defineProperty(globalThis,'localStorage',{get(){throw Error('no storage')}})
    assert.doesNotThrow(()=>saveLearning(blank))
    assert.deepEqual(loadLearning(),blank)
  }finally{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else delete globalThis.localStorage
  }
})
