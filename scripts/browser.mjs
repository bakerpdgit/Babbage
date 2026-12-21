import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']})
const server=await createServer({server:{host:'127.0.0.1',port:0}})
try{
 await server.listen()
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'})
 await page.waitForTimeout(1400)
 await page.screenshot({path:'test-results/bench.png'})
 await page.getByText('Sense carries').click()
 await page.waitForTimeout(650)
 assert.equal(await page.locator('#windows').textContent(),'099990')
 assert.equal(await page.locator('.signals .on').count(),5)
 await page.getByText('Step',{exact:true}).click()
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(700)
 await page.screenshot({path:'test-results/phone.png',fullPage:true})
 await page.locator('#level').selectOption('cycle')
 await page.locator('#step').click()
 await page.waitForFunction(()=>document.querySelector('#windows').textContent==='100000')
 await page.setViewportSize({width:1440,height:900})
 assert.equal(await page.locator('#source').textContent(),'000000')
 await page.locator('#restore').check()
 await page.locator('#step').click()
 await page.waitForFunction(()=>document.querySelector('#lock').textContent==='Result')
 assert.equal(await page.locator('#source').textContent(),'000001')
 await page.locator('#speed').selectOption('5')
 for(const [value,part] of [['jam','rack.0'],['clutch','outputClutch.0'],['bridge','bridge.1'],['spring','liftSpring'],['key','key.1'],['normal',null]]){
   await page.locator('#diagnostic').click()
   assert.equal(await page.locator('#readings tr').count(),6)
   assert.equal(await page.locator('#cam-readings tr').count(),7)
   await page.locator('#failure').selectOption(value)
   await page.locator('#trial').click()
   if(part){
     await page.locator('#error').waitFor({state:'visible'})
     assert.ok((await page.locator('#error').textContent()).includes(part),await page.locator('#error').textContent())
     assert.equal(await page.locator('#lock').textContent(),'Stopped')
   }else{
     await page.waitForFunction(()=>document.querySelector('#lock').textContent==='Result')
     assert.equal(await page.locator('#windows').textContent(),'100000')
   }
 }
 await page.locator('#note').click()
 await page.waitForTimeout(1200)
 await page.screenshot({path:'test-results/note.png'})
 await page.locator('#camera').selectOption('transfer')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('V2 → I'))
 for(const [angle,status] of [[180,'Release receiver'],[264,'Restore V2'],[80,'Read to zero']]){
   await page.locator('#stroke').evaluate((slider,v)=>{
     slider.value=v
     slider.dispatchEvent(new Event('input'))
   },angle)
   await page.waitForFunction(text=>document.querySelector('#route').textContent.includes(text),status)
 }
 await page.screenshot({path:'test-results/transfer.png'})
 for(const [camera,angle,text] of [['selector',90,'Pin stopped'],['returnDrive',285,'Slip']]){
   await page.locator('#camera').selectOption(camera)
   await page.locator('#stroke').evaluate((slider,v)=>{
     slider.value=v
     slider.dispatchEvent(new Event('input'))
   },angle)
   await page.waitForFunction(value=>document.querySelector('#linkage').textContent.includes(value),text)
   await page.screenshot({path:'test-results/'+camera+'.png'})
 }
 await page.locator('#place').selectOption('16')
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Sign'))
 await page.locator('#camera').selectOption('decade')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Bolt withdrawn'))
 await page.screenshot({path:'test-results/decade.png'})
 await page.locator('#stroke').evaluate(slider=>{
   slider.value=315
   slider.dispatchEvent(new Event('input'))
 })
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Bolt locked'))
 await page.locator('#next-relay').click()
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Stops locked'))
 await page.screenshot({path:'test-results/decade-stops.png'})
 await page.locator('#reset').click()
 await page.locator('#camera').selectOption('pickup')
 for(const [button,port] of [['next-transfer','I'],['next-relay','J']]){
   await page.locator('#'+button).click()
   await page.waitForFunction(port=>document.querySelector('#route').textContent.includes('Ingress '+port)&&
     document.querySelector('#linkage').textContent.includes('Keys clamped'),port)
 }
 await page.screenshot({path:'test-results/pickup.png'})
 await page.locator('#camera').selectOption('controls')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Bolt withdrawn'))
 await page.screenshot({path:'test-results/controls.png'})
 for(const [camera,first,second] of [
   ['coupling','Lower','Upper'],
   ['shuttle','Ingress I','Ingress J'],
   ['takeup','INDEX',null]
 ]){
   await page.locator('#reset').click()
   await page.locator('#camera').selectOption(camera)
   await page.locator('#next-transfer').click()
   await page.waitForFunction(v=>document.querySelector('#route').textContent.includes(v),first)
   if(camera==='takeup')assert.match(await page.locator('#linkage').textContent(),/Tension \d\.\d+ N/)
   await page.screenshot({path:'test-results/'+camera+'.png'})
   if(second){
     await page.locator('#next-relay').click()
     await page.waitForFunction(v=>document.querySelector('#route').textContent.includes(v),second)
   }
 }
 await page.locator('#reset').click()
 await page.locator('#camera').selectOption('product')
 await page.locator('#next-relay').click()
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Relay raised'))
 await page.screenshot({path:'test-results/product.png'})
 await page.locator('[data-ratio="corrected"]').click()
 await page.locator('#camera').selectOption('millCarry')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelectorAll('#mill-digits .raised').length===12)
 await page.screenshot({path:'test-results/mill-carry.png'})
 await page.locator('#stroke').evaluate(slider=>{
   slider.value=270
   slider.dispatchEvent(new Event('input'))
 })
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Wires clear'))
 assert.equal(await page.locator('#mill-digits .raised').count(),12)
 await page.locator('[data-ratio="published"]').click()
 await page.locator('#camera').selectOption('engine')
 await page.locator('#level').selectOption('card')
 await page.locator('[name=skip]').selectOption('4')
 await page.locator('[data-skip]').click()
 await page.waitForFunction(()=>document.querySelector('[data-active]').textContent==='Operation 04')
 await page.locator('#step').click()
 await page.waitForFunction(()=>document.querySelector('[data-active]').textContent==='Operation 05')
 await page.locator('#telemetry').click()
 assert.match(await page.locator('#history').textContent(),/V5 ÷ V4 → V11/)
 await page.locator('#dismiss').click()
 await page.locator('#reset').click()
 for(const [bootstrap,corrected,expected] of [[false,false,'0.2206349206'],[false,true,'-0.0333333333'],[true,true,'-0.0333333333'],[true,false,'-40.6682539683']]){
   await page.locator(bootstrap?'[data-mode="bootstrap"]':'[data-mode="single"]').click()
   await page.locator(corrected?'[data-ratio="corrected"]':'[data-ratio="published"]').click()
   await page.locator('#turbo').click()
   await page.waitForFunction(value=>document.querySelector('[data-wheel]').textContent.replace('−','-')===value,expected,{timeout:8000})
   console.log('Verified',expected)
 }
 for(const view of ['cards','mill','tape','store','barrel']){
   await page.locator('#camera').selectOption(view)
   await page.waitForTimeout(400)
   await page.screenshot({path:'test-results/'+view+'.png'})
 }
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(400)
 await page.screenshot({path:'test-results/mobile-note.png',fullPage:true})
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
 await page.getByRole('button',{name:/Edit operation 4,/}).click()
 await page.locator('[name=left]').selectOption('4')
 await page.locator('[name=right]').selectOption('5')
 await page.getByText('Save card').click()
 await page.locator('#turbo').click()
 await page.waitForFunction(()=>document.querySelector('[data-wheel]').textContent==='-0.0333333333')
 await page.locator('#lab').click()
 await page.locator('#example').selectOption('1')
 await page.locator('#speed').selectOption('5')
 await page.locator('#play').click()
 await page.waitForFunction(()=>document.querySelector('#windows').textContent==='099999')
 assert.deepEqual(errors,[])
}finally{await server.close();await browser.close()}
