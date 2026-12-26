import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

const server=await createServer({
  configFile:false,
  server:{middlewareMode:true,ws:false,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true}
})

test('All 16 roof skylights sit on solid roof sheets and Assembly cutaway stops at the south roof ribbon',async()=>{
  const {buildings}=await server.ssrLoadModule('/src/rig/buildings.js')
  const prevDoc=globalThis.document
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})}
  try{
    const root=new T.Group()
    buildings(root)
    const shell=root.getObjectByName('Main plant shell')
    assert.ok(shell)
    const pos=new T.Vector3(),quat=new T.Quaternion(),scale=new T.Vector3(),mat=new T.Matrix4()
    const euler=new T.Euler()
    const skylights=[],roofDecks=[]
    shell.traverse(o=>{
      if(!o.isInstancedMesh||o.geometry.type!=='BoxGeometry')return
      const key=o.material?.customProgramCacheKey?.()
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,mat)
        mat.decompose(pos,quat,scale)
        if(key==='estate-glass'&&scale.x>7&&scale.z>3&&pos.y>17){
          skylights.push({x:pos.x,y:pos.y,z:pos.z,w:scale.x,d:scale.z})
        }else if(key==='estate-metal'&&scale.x>1&&scale.z>8&&scale.y>=0.45&&scale.y<=0.6&&pos.y>16){
          euler.setFromQuaternion(quat)
          roofDecks.push({x:pos.x,y:pos.y,z:pos.z,w:scale.x,d:scale.z*Math.cos(euler.x),rx:euler.x})
        }
      }
    })
    assert.equal(skylights.filter(s=>s.x>26&&s.y>24).length,5,'expected all 5 Assembly south skylights preserved')
    assert.equal(skylights.filter(s=>s.x<26&&s.y<20).length,11,'expected all 11 south main skylights preserved')
    assert.equal(skylights.length,16)

    for(const s of skylights){
      // Verify every corner of the skylight rests on a roof deck at the sloped roof elevation.
      for(const dx of [-s.w/2+.1,s.w/2-.1])for(const dz of [-s.d/2+.1,s.d/2-.1]){
        const cx=s.x+dx,cz=s.z+dz
        const supported=roofDecks.some(r=>{
          const localY=r.y-Math.tan(r.rx)*(cz-r.z)
          return cx>=r.x-r.w/2-.05&&cx<=r.x+r.w/2+.05&&
            cz>=r.z-r.d/2-.05&&cz<=r.z+r.d/2+.05&&
            Math.abs(localY-s.y)<1.25
        })
        assert.equal(supported,true,`skylight corner (${cx.toFixed(2)}, ${cz.toFixed(2)}) at y=${s.y.toFixed(2)} lacks roof deck support`)
      }
    }

    const cut=root.getObjectByName('Assembly cutaway')
    assert.ok(cut)
    let maxZ=-Infinity
    cut.traverse(o=>{
      if(!o.isLineSegments)return
      const p=o.geometry.attributes.position
      for(let i=0;i<p.count;i++)maxZ=Math.max(maxZ,p.getZ(i))
    })
    assert.ok(maxZ<=53.05,`Assembly cutaway extends past south roof ribbon (maxZ=${maxZ.toFixed(2)})`)
  }finally{
    globalThis.document=prevDoc
    await server.close()
  }
})

test('Roof extractors and header supports rest on solid roof decks clear of cutaways and walkways',async()=>{
  const fs=(await import('node:fs/promises')).readFile
  const src=await fs(new URL('../src/rig/buildings.js',import.meta.url),'utf8')
  const calls=[...src.matchAll(/extract\(roof,(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(\d+)\)/g)]
    .map(m=>({x:+m[1],z:+m[2],y:+m[3],n:+m[4]}))
  assert.equal(calls.length,4,'expected 4 main-shell extract() groups')

  // All 9 cutaway openings in Main plant shell: [name, left, right, zNorth, zSouth]
  const cutaways=[
    ['Machining',-102,-72,-38,-8],
    ['Weld',-69,26,-38,-8],
    ['Coating',35,98,-38,-8],
    ['West aisle',-98,-73,-8,18],
    ['Transfer',-69,26,-8,18],
    ['East aisle',38,87,-8,18],
    ['Cutting',-96,-47,18,41],
    ['Preparation',-35,19,18,41],
    ['Assembly',46,97,18,53],
  ]
  // All 3 roof access walkways from src/rig/architectural.js: [xStart, xEnd, zNorth, zSouth]
  const walkways=[
    [-66,23,41.18,42.82],
    [-63,21,-40.37,-38.73],
    [30,101,-40.35,-38.71],
  ]
  const overlaps=(a,b)=>a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2]

  for(const e of calls){
    const half=2.25*(e.n-1),spanPipe=4.5*e.n+3
    const headerBox=[e.x+half-spanPipe/2,e.x+half+spanPipe/2,e.z+3.56-.7,e.z+3.56+.7]
    const parts=[['header',headerBox]]
    for(let i=0;i<e.n;i++){
      const ax=e.x+i*4.5
      parts.push([`body#${i}`,[ax-1.94,ax+1.94,e.z-2.35,e.z+2.35]])
      parts.push([`stack#${i}`,[ax-.42,ax+.42,e.z-3.76,e.z-2.92]])
    }
    for(const [label,box] of parts){
      // Must stay within the main plant roof footprint [-108, 108] x [-64, 64]
      assert.ok(box[0]>=-108&&box[1]<=108&&box[2]>=-64&&box[3]<=64,`${label} at (${e.x},${e.z}) exits main roof`)
      for(const [name,l,r,zn,zs] of cutaways){
        assert.equal(overlaps(box,[l,r,zn,zs]),false,`${label} at (${e.x},${e.z}) overlaps ${name} cutaway`)
      }
      for(const w of walkways){
        assert.equal(overlaps(box,w),false,`${label} at (${e.x},${e.z}) overlaps roof walkway ${JSON.stringify(w)}`)
      }
    }
  }
})
