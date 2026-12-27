import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {rdPixelBudget} from '../src/rig/frames.js'

test('rdPixelBudget preserves HiDPI sharpness under idle throttle and recovers after slow bursts',()=>{
  const b=rdPixelBudget()
  const baseRatio=b.ratio(1.5,2505,1281)
  assert.ok(baseRatio>=1.3,'expected crisp HiDPI ratio at 2505x1281, got '+baseRatio)

  // Normal idle overview frames (~50ms under the 32ms throttle) must NOT downgrade resolution.
  for(let i=0;i<90;i++){
    assert.equal(b.sample(0.05,2505,1281,baseRatio),false,'idle 50ms frame should not downshift')
  }
  assert.equal(b.budget(),6000000)

  // Sustained slow frames (>76ms/frame avg across 45 frames) should step down gently, never below 2.8M pixels.
  let downgraded=false
  for(let w=0;w<6;w++){
    for(let i=0;i<45;i++){
      if(b.sample(0.085,2505,1281,b.ratio(1.5,2505,1281)))downgraded=true
    }
  }
  assert.equal(downgraded,true,'expected sustained slow frames to step down pixel budget')
  assert.ok(b.budget()>=2800000,'budget fell below floor: '+b.budget())

  // Three consecutive fast windows should recover budget upward.
  const lowBudget=b.budget()
  let recovered=false
  for(let w=0;w<4;w++){
    for(let i=0;i<45;i++){
      if(b.sample(0.03,2505,1281,b.ratio(1.5,2505,1281)))recovered=true
    }
  }
  assert.equal(recovered,true,'expected fast windows to recover pixel budget')
  assert.ok(b.budget()>lowBudget)
})

test('R&D architecture removes coplanar grid strips and terrace plank slits',()=>{
  const arch=readFileSync(new URL('../src/rig/officeArchitecture.js',import.meta.url),'utf8')
  assert.doesNotMatch(arch,/stripe\(\[15\.55\+j\*\.85/)
  assert.doesNotMatch(arch,/for\(let n=0;n<23;n\+\+\)box\(p,oak/)
  assert.match(arch,/raisedGrid\.name='Raised floor grid'/)
  assert.match(arch,/polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1/)
  assert.match(arch,/anisotropy=8/)
})

test('R&D renderer uses mipmapped anisotropic textures and anti-shimmer shadow bias',()=>{
  const floor=readFileSync(new URL('../src/rig/researchFloor.js',import.meta.url),'utf8')
  assert.match(floor,/t\.generateMipmaps=true;t\.minFilter=T\.LinearMipmapLinearFilter;t\.anisotropy=8/)
  assert.match(floor,/sun\.shadow\.normalBias=\.014/)
  assert.match(floor,/rdPixelBudget/)
})
