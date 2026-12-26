import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {latestRelease,saveRelease} from '../scripts/offline-versions.mjs'

test('Number distinct offline releases without replacing previous versions',t=>{
  const dir=mkdtempSync(join(tmpdir(),'rig-versions-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=n=>join(dir,(n===3?'旋挖钻机制造数字孪生':'工程装备制造数字孪生')+'_V'+n+'.html')
  writeFileSync(path(3),'full-width')
  writeFileSync(join(dir,'other_V80.html'),'unrelated')
  assert.equal(saveRelease('full-width',dir),path(3))
  assert.equal(saveRelease('four',dir),path(4))
  assert.equal(saveRelease('five',dir),path(5))
  assert.equal(readFileSync(path(3),'utf8'),'full-width')
  assert.equal(readFileSync(path(4),'utf8'),'four')
  writeFileSync(path(9),'nine')
  assert.equal(saveRelease('ten',dir),path(10))
  assert.equal(latestRelease(dir).version,10)
})

test('Dotted versions follow V49 without overwriting V5 or incrementing on identical builds',t=>{
  const dir=mkdtempSync(join(tmpdir(),'rig-dotted-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=label=>join(dir,'工程装备制造数字孪生_V'+label+'.html')
  writeFileSync(path(5),'old five')
  writeFileSync(path(49),'previous')
  assert.equal(saveRelease('previous',dir),path(49))
  assert.equal(saveRelease('new',dir),path('5.0'))
  assert.equal(saveRelease('new',dir),path('5.0'))
  assert.equal(latestRelease(dir).version,50)
  assert.equal(saveRelease('revision',dir),path('5.1'))
  writeFileSync(path('5.9'),'later')
  assert.equal(saveRelease('six',dir),path('6.0'))
  assert.equal(readFileSync(path(5),'utf8'),'old five')
  assert.equal(readFileSync(path(49),'utf8'),'previous')
})
