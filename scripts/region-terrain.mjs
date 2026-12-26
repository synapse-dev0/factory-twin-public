// Offline cartography for the two fictitious sites. No network, real coordinates or tile server.
// Run node scripts/region-terrain.mjs to regenerate the hillshade and street fabric.
import {execFileSync} from 'node:child_process'
const W=1920,H=1080,px=Buffer.alloc(3*W*H)
const seed=(a,b)=>{let n=Math.imul(a,0x6f5a5d39)+Math.imul(b,0x94729365);n=Math.imul(n^n>>>13,0x39298fcd);return ((n^n>>>15)>>>0)/4294967296}
const mix=(a,b,t)=>a+(b-a)*t
const smooth=a=>a*a*(3-2*a)
const sat=x=>Math.max(0,Math.min(1,x))
function noise(x,y){
 const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b)
 return mix(mix(seed(a,b),seed(a+1,b),u),mix(seed(a,b+1),seed(a+1,b+1),u),v)
}
function ground(x,y){
 let nx=x/152+7,ny=y/145
 nx+=.58*noise(nx*2,ny*2);ny+=.48*noise(nx*2,ny*2)
 let e=0,s=.63
 for(let n=0;n<8;n++){
   let r=1-Math.abs(2*noise(nx,ny)-1)
   e+=r*r*s
   s*=.52
   ;[nx,ny]=[1.62*nx+1.22*ny,1.22*nx-1.62*ny+5]
 }
 return e*(.18+.96*noise(x/258,y/263))*Math.min(1,Math.max(.04,(1260-x)/280))
}
const z=new Float32Array(W*H)
for(let y=0;y<H;y++)for(let x=0;x<W;x++)z[x+y*W]=ground(x/1.2,y/1.2)
const cities=[[468,342,153,92,-.33],[1128,558,132,151,.21],[616,413,53,41,.21],[864,542,41,56,.84],[1033,284,65,43,-.65],[279,612,61,45,.29],[1056,797,80,45,-.5],[724,96,37,49,.11],[692,692,58,28,.74]]
const districts=cities.map(([x,y,w,h,a])=>[x,y,w,h,Math.cos(a),Math.sin(a)])
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
 const x=i/1.2,y=j/1.2,k=j*W+i,h=z[k]
 const a=seed(i,j),b=noise(x/16,y/16),c=noise(x/67,y/67)
 const sea=x-(1310-.28*y+100*(c-.5)+57*Math.sin(y/31)+33*b+10*noise(x/4,y/4))
 const island=noise(x/61+8,y/64+13)+b*.33
 const depth=Math.min(sea,(1.049-island)*177+Math.max(0,sea-140))
 const shade=Math.max(-.62,Math.min(1.2,19*((z[k+1]||h)-h)+13*((z[k+W]||h)-h)))
 const contour=(h*12%1)<.025?5:0
 let f=4*a+9*b+9*c+13*h+shade*31+contour
 let rgb=[8+f*.87,19+f,21+f*1.06]
 if(depth>0){
   f=Math.exp(-depth*.019)*21+b*2.5+1.7*a+3*c
   if(depth<2)f+=26
   rgb=[7+f*.34,24+f*.98,33+f*1.24]
 }else{
 for(const [cx,cy,w,d,cs,sn] of districts){
   const u=(x-cx)*cs-(y-cy)*sn,v=(x-cx)*sn+(y-cy)*cs
   const r=(u/w)**2+(v/d)**2
   if(r>1.48)continue
   const t=sat(1.5-r+.53*b-.48*c-.28*h)
   const X=Math.floor(u/7),Y=Math.floor(v/5),s=seed(X,Y)
   const street=Math.abs(u%7)<.84||Math.abs(v%5)<.83
   const light=a>.87&&s>.42?96:0
   const bright=street?49:13+s*34
   const urban=[20+bright+light,32+bright+light*.82,38+bright+light*.48]
   rgb=rgb.map((p,l)=>mix(p,urban[l],t))
 }
 }
 for(let l=0;l<3;l++)px[k*3+l]=Math.max(0,Math.min(255,rgb[l]))
}
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-video_size',W+'x'+H,'-i','-','-q:v','2','-frames:v','1','src/rig/region-relief.jpg'],{input:px})
