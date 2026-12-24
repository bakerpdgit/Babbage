// Short browser check: open the built page, run Note G at 1, 2 and 3 turns a
// second and measure the animation. Uses the computer's own graphics card, so the
// frame rate means something only when nothing else is busy.
//   node scripts/smoke.mjs [--slow-ok]
import {chromium} from 'playwright'
import {chromePath} from './chrome.js'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const card=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']
const browser=await chromium.launch({executablePath:chromePath(),args:card})
const server=await preview({preview:{host:'127.0.0.1',port:0}})
const report={views:{}}
try{
  const page=await browser.newPage({viewport:{width:1147,height:911}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|swiftshader/i.test(m.text()))errors.push(m.text())})
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'})
  report.card=await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  })
  await page.locator('#note').click()
  assert.equal(await page.locator('#speed').inputValue(),'1','Note G starts at 1 rev/s')
  // Leave time for the distant shapes, which are prepared in the background.
  await page.waitForTimeout(14000)
  await page.locator('#play').click()
  // The picture settles on what this card can draw in time.
  await page.waitForTimeout(6000)
  for(const [view,ms,speed] of [['engine',6000,1],['engine',4000,2],['engine',4000,3],['mill',2500,3],['cards',2500,3],['decoder',2500,3]]){
    await page.locator('#speed').selectOption(String(speed))
    await page.locator('#camera').selectOption(view)
    await page.waitForTimeout(1200)
    const name=view+(view==='engine'&&speed>1?speed:'')
    report.views[name]=await page.evaluate(ms=>new Promise(done=>{
      const gaps=[];let last=performance.now();const end=last+ms
      const tick=()=>{const now=performance.now();gaps.push(now-last);last=now;now<end?requestAnimationFrame(tick):done((g=>({
        fps:+(1000*g.length/g.reduce((a,b)=>a+b)).toFixed(1),longest:Math.round(Math.max(...g)),over50:g.filter(x=>x>50).length}))(gaps.slice(1)))}
      requestAnimationFrame(tick)
    }),ms)
    await page.screenshot({path:'test-results/smoke-'+name+'.png'})
  }
  await page.locator('#play').click()
  assert.equal(await page.locator('#error').isVisible(),false,'the machine stopped')
  assert.deepEqual(errors,[])
  console.log(report)
  const software=/swiftshader|basic render|llvmpipe/i.test(report.card)
  if(software)console.log('Drawn in software, so the frame rate was not judged.')
  // One stray pause can come from another program.
  else if(!process.argv.includes('--slow-ok'))for(const k of ['engine','engine2','engine3']){
    const {fps,over50}=report.views[k]
    assert.ok(fps>=30&&over50<=1,k+' '+fps+' fps with '+over50+' gaps over 50 ms')
  }
}finally{
  mkdirSync('test-results',{recursive:true})
  writeFileSync('test-results/smoke.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
  await new Promise(done=>server.httpServer.close(done))
}
