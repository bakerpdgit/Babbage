// Short browser check: open the built page, run Note G at ¼, 1, 2 and 3 turns a
// second and count the pictures which are really drawn. Uses the computer's own
// graphics card, so the rate means something only when nothing else is busy.
// The page opens at 2 turns a second with the full render, which must keep every
// point sharp and every edge smooth. Automatic is timed at 3 turns a second.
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
  const asked=Date.now()
  await page.waitForFunction(()=>document.body.classList.contains('note')&&document.querySelector('#waiting').hidden)
  report.opened=Date.now()-asked
  assert.equal(await page.locator('#speed').inputValue(),'2','Note G starts at 2 rev/s')
  assert.equal(await page.locator('#quality').inputValue(),'full')
  // A worker finds the length of the programme. Leave time for that and for the
  // distant shapes, which are also prepared in the background.
  await page.waitForTimeout(14000)
  await page.waitForFunction(()=>!document.querySelector('#extent').textContent.includes('+'),null,{timeout:120000})
  await page.locator('#play').click()
  // The picture settles on what this card can draw in time.
  await page.waitForTimeout(6000)
  for(const [view,ms,speed,quality='full'] of [['engine',6000,.25],['engine',6000,1],['mill',4000,.25],['mill',4000,1],['cards',4000,1],
    ['engine',6000,2],['engine',4000,3,'auto'],['mill',2500,3,'auto'],['cards',2500,3,'auto'],['decoder',2500,3,'auto'],['engine',2500,1,'light'],['engine',2500,1,'simple']]){
    await page.locator('#quality').selectOption(quality)
    await page.locator('#speed').selectOption(speed===.25?'.25':String(speed))
    await page.locator('#camera').selectOption(view)
    await page.waitForTimeout(speed>=2?1200:2500)
    const name=view+speed+(['full','auto'].includes(quality)?'':quality)
    report.views[name]=await page.evaluate(ms=>new Promise(done=>{
      const drawn=document.querySelector('#canvas').picture,gaps=[];let last=performance.now(),seen=drawn.frames;const end=last+ms
      const tick=()=>{const now=performance.now();if(drawn.frames!==seen){gaps.push(now-last);last=now;seen=drawn.frames}now<end?requestAnimationFrame(tick):gaps.length<3?done({fps:0,pictures:gaps.length}):done((g=>({
        fps:+(1000*g.length/g.reduce((a,b)=>a+b)).toFixed(1),longest:Math.round(Math.max(...g)),over50:g.filter(x=>x>50).length,over75:g.filter(x=>x>75).length,
        samples:drawn.samples,sharpness:drawn.scale,kept:drawn.kept}))(gaps.slice(1)))}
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
  else if(!process.argv.includes('--slow-ok')){
    for(const [k,least] of [['engine0.25',28],['engine1',28],['engine2',30],['engine3',30]]){
      const {fps,over50}=report.views[k]
      assert.ok(fps>=least&&over50<=1,k+' '+fps+' pictures a second with '+over50+' gaps over 50 ms')
    }
    // With the full render every point is sharp and every edge smooth.
    for(const k of ['engine0.25','engine1','engine2','mill0.25','mill1','cards1']){
      const {fps,over75,samples,sharpness,kept}=report.views[k]
      assert.ok(fps>=18&&over75<=1&&samples===4&&sharpness===1&&kept,k+' '+JSON.stringify(report.views[k]))
    }
  }
}finally{
  mkdirSync('test-results',{recursive:true})
  writeFileSync('test-results/smoke.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
  await new Promise(done=>server.httpServer.close(done))
}
