// Standalone, offline capture. No third party dependencies or debugging port.
// node scripts/capture-v28.mjs
import {spawn} from 'node:child_process'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
const base=dirname(dirname(fileURLToPath(import.meta.url)))
const original=join(base,'工程装备制造数字孪生_V28.html')
const dest=join(base,'docs','V28-screenshots')
const digest=createHash('sha256').update(fs.readFileSync(original)).digest('hex')
fs.mkdirSync(dest,{recursive:true})
const log=(...s)=>{console.log(...s);fs.appendFileSync(join(dest,'progress.txt'),new Date().toISOString().slice(11,19)+' '+s.join(' ')+'\n')}
log('V28 · 原始文件',digest)
const profile=fs.mkdtempSync(join(tmpdir(),'v28-capture-'))
const executable=['/opt/google/chrome/chrome','/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f=>fs.existsSync(f))||'google-chrome'
const chrome=spawn(executable,['--headless','--user-data-dir='+profile,'--remote-debugging-pipe','--disable-dev-shm-usage','--no-first-run','--disable-default-apps','--no-default-browser-check','--disable-extensions','--disable-sync','--disable-background-networking','--disable-component-update','--disable-crashpad-for-testing','--disable-breakpad','--no-pings','--lang=zh-CN','--host-resolver-rules=MAP * ~NOTFOUND','--window-size=1600,1000','--enable-unsafe-swiftshader','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--force-prefers-reduced-motion','--disable-features=Translate','about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe']})
let err='',buffer='',index=0,sessionId,dead=false
const pending=new Map()
chrome.stderr.on('data',s=>{err=(err+s).slice(-1600)})
function shutdown(reason){dead=true;for(const p of pending.values())p.reject(new Error(reason+' '+err));pending.clear()}
chrome.on('error',e=>shutdown(e.message))
chrome.on('exit',()=>shutdown('独立浏览器已退出'))
chrome.stdio[3]?.on('error',e=>shutdown(e.message))
chrome.stdio[4]?.setEncoding('utf8').on('data',s=>{
 buffer+=s
 if(!s.includes('\0'))return
 let n
 while((n=buffer.indexOf('\0'))!==-1){
   const m=JSON.parse(buffer.slice(0,n));buffer=buffer.slice(n+1)
   if(m.method==='Runtime.exceptionThrown')log('页面提示', m.params.exceptionDetails?.exception?.description?.slice(0,220))
   const p=pending.get(m.id)
   if(p){pending.delete(m.id);m.error?p.reject(new Error(m.error.message)):p.resolve(m.result)}
 }
})
async function send(method,params={},sid=sessionId,timeout=32000){
 if(dead)throw Error('浏览器不可用 '+err)
 const id=++index
 let timer
 try{return await new Promise((resolve,reject)=>{
    pending.set(id,{resolve,reject})
    timer=setTimeout(()=>reject(Error('超时 '+method)),timeout)
    chrome.stdio[3].write(JSON.stringify({id,method,params,sessionId:sid})+'\0')
 })}finally{clearTimeout(timer);pending.delete(id)}
}
async function query(expression,timeout=24000){
 const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId,timeout)
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text)
 return r.result.value
}
async function ready(){
 let previous=''
 for(let i=0;i<65;i++){
   await delay(500)
   const state=await query(`[document.readyState,document.querySelector('.loading')?.innerText?.slice(0,65)||'',!!document.querySelector('.rigapp canvas'),document.querySelectorAll('button').length,document.title.slice(0,55)]`,18000).catch(e=>{if(/context.*destroyed|context.*found/i.test(e.message))return []; throw e})
   if(JSON.stringify(state)!==previous){log('加载',JSON.stringify(state));previous=JSON.stringify(state)}
   if(state[1]?.includes('加载失败'))throw Error(state[1])
   if(!state[1]&&state[2]&&state[3]>3){await delay(1800);return}
   if(i>10&&!state[4])break
 }
 throw Error('等待三维界面超时')
}
let mode='file',targetId
async function openScene(){
 sessionId=undefined
 const direct=mode==='file'
 log('打开 V28',direct?'独立页面':'本地内存')
 const target=await send('Target.createTarget',{url:direct?pathToFileURL(original).href:'about:blank'},undefined,10000)
 targetId=target.targetId
 sessionId=(await send('Target.attachToTarget',{targetId,flatten:true},undefined,12000)).sessionId
 log('独立页面已建立')
 await send('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false},sessionId,16000)
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
 if(!direct){
  const {frameTree}=await send('Page.getFrameTree')
  await send('Page.setDocumentContent',{frameId:frameTree.frame.id,html:fs.readFileSync(original,'utf8')},sessionId,60000)
 }
 await ready()
}
async function closeScene(){
 const id=targetId;targetId=undefined;sessionId=undefined
 if(!dead&&id)await send('Target.closeTarget',{targetId:id},undefined,6000).catch(()=>{})
}
function act(action){
 const visible=e=>e.getClientRects().length && getComputedStyle(e).visibility!=='hidden'
 const find=(s)=>[...document.querySelectorAll('button')].filter(visible).find(x=>s[0]==='-'?[x.title,x.getAttribute('aria-label')].includes(s.slice(1)):x.textContent.replace(/\s+/g,'').includes(s.replace(/\s+/g,'')))
 let el=action[0]==='~'?document.querySelector(action.slice(1)):action[0]==='#'?document.querySelector('[aria-label="'+action.slice(1).split('=')[0]+'"]'):find(action)
 if(!el||el.disabled){
   const locked=[...document.querySelectorAll('details:not([open]) button')].find(x=>x.textContent.replace(/\s+/g,'').includes(action.replace(/\s+/g,'')))
   if(locked)locked.closest('details').querySelector('summary')?.click()
   return false
 }
 if(!visible(el)){
   const details=el.closest('details')
   if(details&&!details.open){details.querySelector('summary').click();return false}
   return false
 }
 el.scrollIntoView({block:action[0]==='~'?'center':'nearest',behavior:'instant'})
 if(action[0]==='#'){
   Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,action.split('=')[1])
   for(const evt of ['input','change'])el.dispatchEvent(new Event(evt,{bubbles:true}))
 }else if(action[0]!=='~')el.click()
 return true
}
const routes=[
 ['@home','-全厂导航','@atlas'],
 ['制造办公室','@office','产品与工艺设计','@design','中桅杆','@mast','-下一件','@plate','进入套料设计','@nest','追溯原板与工单','#首台工单=37','@serial','跟随本件生产','@cut','下一工序','下一工序','@weld','物料追溯','确认 · 钢材库领料','确认 · 套料切割','模拟本件缺料','@hold','核验交期影响','@afterhold','对比措施并核验','@audit'],
 ['台有延期风险','@risk','未完工 11','@kit','定位焊接工位','@cell','对比资源方案','@resource','增配一辆 AGV','@agv','改试增派焊接班组','@team','继续核验发运与签收','@receipt','~.budgetGrid','@budget','对照试算结果','~.orderGrid','@preview','带入本次试算','@done','回到厂区核验','@final'],
 ['七日预计完工','@forecast']
]
const records=[]
try{
 log('开始离线截图',dest)
 for(const route of [routes[0],routes[2],routes[1],routes[3]]){
  try{
   try{await openScene()}catch(e){
     log('启动提示',e.message.slice(0,240),err.slice(-300))
     if(dead||mode!=='file')throw e
     await closeScene();mode='inline';await openScene()
   }
   log('已进入厂区')
   for(const a of route){
    if(a[0]==='@'){
     await delay(1800)
     const name=a.slice(1)
     const ui=await query(`document.body.innerText`)
     if(ui.includes('加载失败')||!(await query("!!document.querySelector('.rigapp canvas')")))throw Error('未识别到 V28')
     const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false})
     const image=Buffer.from(data,'base64')
     fs.writeFileSync(join(dest,name+'.png'),image)
     records.push({name,ui,sha256:createHash('sha256').update(image).digest('hex')})
     fs.writeFileSync(join(dest,'capture.json'),JSON.stringify({original:digest,records},null,2))
     log('已截图',records.length,name)
    }else{
      log('进入',a);let ok=false
      for(let i=0;i<8&&!ok;i++){ok=await query('('+act.toString()+')('+JSON.stringify(a)+')');await delay(400)}
      if(!ok)throw Error('未找到可用入口 '+a)
      await delay(380)
    }
   }
  }catch(e){log('本组截图中断',e.message.slice(0,260),err.slice(-250));process.exitCode=1;if(dead||!records.length)break}finally{await closeScene()}
 }
 log('已完成 '+records.length+' 张。输出目录 '+dest)
} catch(e){log('截图失败',e.message.slice(0,300));process.exitCode=1}
finally{
 if(!dead)await send('Browser.close',{},null,4000).catch(()=>{})
 await delay(500)
 if(!dead)chrome.kill()
 fs.rmSync(profile,{recursive:true,force:true,maxRetries:3})
}
