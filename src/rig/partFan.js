// Clearance targets in mm in the oblique service plane. Every position is
// relative to its own installed assembly. Repeated hardware stays on a pitch,
// a bolt circle, a pair of faces or a track loop instead of a random scatter.
const sign=n=>n<0?-1:1
const arc=(i,n,r,h,x,y)=>[x+Math.cos(2*Math.PI*i/n)*r,y+Math.sin(2*Math.PI*i/n)*h]
function tracks(order,i,x,y,z,a){
  const side=-sign(z),end=sign(x),cx=side*5400,cy=-2220+side*260
  if(order>=13){
    const r=order===13?1600:2300
    const u=a?end*3320-r*Math.sin(a):x*1.44
    const v=a?r*Math.cos(a):sign(y-620)*r
    return [cx+u,cy+v-u*.085]
  }
  if(order===4)return arc(i,36,1880,590,-6480,4780)
  if(order===10)return arc(i%10,10,450,375,cx+end*2780,1390+side*50)
  return [[0,3280],[-6480,1040],[-6480,2310],[-6480,3630],null,
    [cx,cy],[cx-3290,cy+310],[cx+3290,cy-310],[cx+end*2160,cy-end*190],
    [cx+end*3510,cy-end*315+1210],null,
    [cx+x*1.3,cy-972-x*.11],[cx+x*1.2,cy+888-x*.10]][order]
}
function carriage(order,i,x,y,z){
  const side=sign(z),cab=sign(z-1220)
  return [[-360,-3090],[-7440,-1840],[-5820,1060],[-5920,3460],
    [-5850-side*2520,870+(y-2540)*2.95],[-8910,3790],[5450,-2180],
    [8420,770],[5530-cab*1940,830],[5340+(x-762)*.46-cab*515,900],
    [5440,3120],[8490,-2160+(i-1)*630],[7510-cab*560,3740],
    [180-side*1490,1460],[180-side*(Math.abs(z)>500?2530:420),1460],[180,3530]][order]
}
function linkage(order,i,x,y,z){
  const side=-sign(z),end=sign(x)
  const b=side*1380
  return [[b,580],[b,-1260],[end*2640+b,y*1.38-810],
    [end*2630,y*1.38-810],[end*2640+side*2060,y*1.38-810],
    [-1070+side*4900,-2580],[830+side*4900,700],[side*4900,-940],
    [1890+side*4900,2280],[1890+side*4900,3090],[1890+side*4900,3710]][order]
}
function mast(order,i,x,y,z){
  const side=-sign(z),end=sign(y)
  // In a straight axial pull two of the long plates would cover both guides.
  // Reserve a continuous vertical lane for each plate and each guide strip.
  return [[side*1250,0],[sign(x)*2090,0],[0,y*1.33],
    [0,end*(Math.abs(y)+602)],[side*2980,y],[side*2980,y],
    [0,2220],[(i%4-1.5)*355,end*(Math.abs(y)+1230-sign(z)*230)],
    [3500+side*275,0],[4370+side*185,0],[5150+side*160,y*1.12],
    [-3690+side*370,0],[-4610,y*1.10]][order]
}
function sheave(order,i,x,y,z){
  const side=-sign(z),cx=sign(x)*3100
  if(order===11)return arc(i%6,6,320,283,cx+side*2600,810)
  return [[side*2130,2720],[0,-2530],[side*3700,-2510],[0,sign(y)*1500],
    [cx,760],[cx+side*1110,760],[cx,760],[cx+side*1110,760],
    [cx+side*1860,760],[cx,-535],[cx+side*2640,-490]][order]
}
function drive(order,i,x,y,z){
  if(order===6)return arc(i%16,16,1100,460,-50,sign(y)*5620)
  const motor=2960-sign(z)*810
  return [[-2490,300],[0,2020],[0,-1650],[0,200],[0,sign(y)*3530],
    [0,sign(y)*4480],null,[motor,540],[motor,1900],[motor,-755],[motor,2820]][order]
}
function tooling(order,i,x,y,z){
  if(order===9)return arc(i,10,2590,1700,0,-7000)
  if(order===10)return arc(i,10,1920,530,0,-10900)
  return [[-1310,2820],[1310,1990],[-sign(z)*2700,3300],[-1310,9500],
    [0,-3120],[0,-4220],[0,-6960],[0,-5380],[0,-9470]][order]
}
function hoist(order,i,x,y,z){
  const side=-sign(z),cx=side*2160
  // Lay the terminals out below the foot of each cable.
  const eye=cx-1740
  return [[cx,1720],[cx,1720],[eye,-6330],[eye,-5350],[eye,-7170],
    [eye-sign(z+side*390)*630,-7140],[eye-1170,-7140]][order]
}
const layout=[tracks,carriage,linkage,mast,mast,mast,sheave,drive,tooling,hoist]
export const partTargets=(row,order)=>row.positions.map((p,i)=>layout[row.index](order,i,...p))
