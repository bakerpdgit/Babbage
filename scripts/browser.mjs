import {chromium} from 'playwright'
import {chromePath} from './chrome.js'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:chromePath(),args:['--enable-unsafe-swiftshader']})
const server=await createServer({server:{fs:{strict:false},host:'127.0.0.1',port:0,watch:null}})
try{
 await server.listen()
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 // Software WebGL and the concurrent headless sweeps share CPU time.
 page.setDefaultTimeout(120000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 // The brass wheels turn until the carriage has been drawn.
 await page.addInitScript(()=>{window.signs=[];addEventListener('DOMContentLoaded',()=>{
   const sign=document.querySelector('#waiting'),note=()=>window.signs.push(sign.hidden?'':sign.querySelector('p').textContent)
   note();new MutationObserver(note).observe(sign,{attributes:true,subtree:true,childList:true})
 })})
 await page.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'})
 await page.waitForFunction(()=>document.querySelector('#waiting').hidden)
 assert.equal(await page.evaluate(()=>window.signs[0]),'Assembling the carriage')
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
 await page.waitForFunction(()=>document.body.classList.contains('note')&&document.querySelector('#waiting').hidden)
 assert.ok((await page.evaluate(()=>window.signs)).includes('Assembling the Engine'))
 await page.waitForTimeout(1200)
 await page.screenshot({path:'test-results/note.png'})
 await page.locator('#camera').selectOption('steam')
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Steam shut'))
 assert.equal(await page.locator('#speed').inputValue(),'.25')
 // Every choice of the picture menu draws, and the page remembers the last one.
 assert.equal(await page.locator('#quality').inputValue(),'full')
 await page.locator('#play').click()
 for(const [name,samples] of [['fine',2],['light',0],['simple',4],['full',4]]){
   await page.locator('#quality').selectOption(name)
   await page.waitForFunction(n=>document.querySelector('#canvas').picture.samples===n,samples)
   assert.equal(await page.evaluate(()=>localStorage['babbage.picture']),name)
 }
 await page.locator('#play').click()
 await page.locator('#reset').click()
 // The box above the Engine opens the state of the machine.
 assert.match(await page.locator('#telemetry').innerText(),/^Machine state\s*0°$/)
 await page.locator('#telemetry').click()
 assert.equal((await page.locator('#registers').textContent()).split('\n').length,17)
 assert.match(await page.locator('#mill-registers').textContent(),/Accumulator, where every result appears first/)
 await page.screenshot({path:'test-results/state.png'})
 await page.locator('#dismiss').click()
 await page.locator('#play').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Steam open'))
 await page.locator('#play').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Steam shut'))
 const held=await page.locator('#stroke').inputValue()
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('venting'))
 assert.equal(await page.locator('#stroke').inputValue(),held)
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Shaft held'))
 await page.screenshot({path:'test-results/steam.png'})
 await page.locator('#camera').selectOption('shaft')
 await page.locator('#level').selectOption('cycle')
 await page.locator('#step').click()
 await page.waitForFunction(()=>document.querySelector('#stroke').value==='0')
 await page.screenshot({path:'test-results/shaft.png'})
 await page.locator('#level').selectOption('card')
 await page.locator('#reset').click()
 await page.locator('#camera').selectOption('resetGear')
 for(const [bank,axis] of [['high','P'],['Q','Q']]){
   await page.locator('#reset-bank').selectOption(bank)
   await page.locator('#next-transfer').click()
   await page.waitForFunction(id=>document.querySelector('#route').textContent.startsWith(id+'['),axis)
   assert.equal(await page.locator('#stroke').inputValue(),'180')
   assert.match(await page.locator('#linkage').textContent(),/Release clutch/)
   await page.screenshot({path:'test-results/reset-'+bank+'.png'})
   await page.locator('#stroke').evaluate(slider=>{
     slider.value=315
     slider.dispatchEvent(new Event('input'))
   })
   await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Lock at zero'))
 }
 await page.locator('#camera').selectOption('limits')
 for(const [trial,part,angle] of [['carry','A',315],['product','width',315],['quotient','quotient',315]]){
   await page.locator('#limit-case').selectOption(trial)
   await page.locator('#next-transfer').click()
   await page.waitForFunction(()=>document.querySelector('#error').hidden&&document.querySelector('#linkage').textContent.includes('Keeper locked'))
   assert.equal(await page.locator('#stroke').inputValue(),'255')
   assert.equal(await page.locator('[data-keeper]').textContent(),'Locked')
   assert.equal(await page.locator('[data-exact]').isVisible(),false)
   await page.screenshot({path:'test-results/reset-'+trial+'.png'})
   if(trial==='carry'){
     await page.locator('#camera').selectOption('camTrain')
     await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Keeper locked'))
     await page.screenshot({path:'test-results/crank-cams.png'})
   }
   await page.locator('#camera').selectOption('tripValve')
   await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Dog engaged'))
   await page.locator('#turbo').click()
   await page.waitForFunction(id=>!document.querySelector('#error').hidden&&document.querySelector('#error').textContent.includes('limit.'+id),part)
   await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Steam cut off'))
   assert.equal(await page.locator('#stroke').inputValue(),String(angle))
   if(trial==='carry')await page.screenshot({path:'test-results/steam-cutoff.png'})
   assert.equal(await page.locator('#play').isDisabled(),true)
   await page.locator('#next-transfer').click()
   await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Lift pin · 360°'))
   assert.equal(await page.locator('#camera').inputValue(),'barring')
   assert.equal(await page.locator('[data-keeper]').textContent(),'Open')
   if(trial==='carry')await page.screenshot({path:'test-results/barring.png'})
   await page.locator('#next-transfer').click()
   await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Valve reset'))
   assert.equal(await page.locator('#camera').inputValue(),'tripValve')
   assert.equal(await page.locator('#step').isDisabled(),true)
   await page.locator('#camera').selectOption('limits')
 }
 await page.locator('#next-relay').click()
 await page.locator('#error').waitFor({state:'hidden'})
 await page.locator('[data-exact]').waitFor({state:'visible'})
 for(const [view,button,angle,label] of [
   ['rearDrive','next-transfer',150,'I and J'],
   ['rearDrive','next-relay',150,'16 fingers'],
   ['signs','next-transfer',270,'I + · J +'],
   ['guard','next-transfer',180,'P[12]'],
   ['guard','next-relay',180,'Q[0]'],
   ['finishStops','next-transfer',65,'Round up'],
   ['resultSign','next-transfer',180,'16 zero pins'],
   ['resultSign','next-relay',145,'180.0°'],
   ['differential','next-transfer',270,'Direct J'],
   ['differential','next-relay',270,'Reverse J'],
   ['outputDrive','next-transfer',65,'Round cam'],
   ['outputDrive','next-relay',85,'Minus cam'],
   ['routing','next-transfer',135,'Return ·'],
   ['routing','next-relay',75,'Draw ·'],
   ['number','next-transfer',330,'V22 · −000.0333333333333'],
   ['numberStops','next-relay',180,'V22 · −000.0333333333333'],
   ['operation','next-transfer',270,'Divide ÷ held'],
   ['keys','next-transfer',270,'Divide ÷ held'],
   ['keys','next-relay',330,'Divide ÷ held'],
   ['entry','next-transfer',180,'Divide ÷ key → Divide signs'],
   ['barrel','next-relay',255,'Divide ÷ key → Divide signs'],
   ['barrelCams','next-transfer',120,'Divide ÷ key'],
   ['faceDrive','next-relay',300,'Test divisor'],
   ['ratioLever','next-transfer',120,'Divide ÷ key'],
   ['decoder','next-relay',300,'Test divisor'],
   ['decoderCams','next-transfer',2.5,'Divide ÷ key'],
   ['decoderCams','next-relay',358,'Divide ÷ key'],
   ['gauge','next-relay',300,'Test divisor'],
   ['selectorCams','next-transfer',5.75,'Divide ÷ key'],
   ['selectorCams','next-relay',7,'Divide ÷ key'],
   ['pilotDrive','next-transfer',120,'Divide ÷ key'],
   ['changeFork','next-relay',300,'Test divisor'],
   ['pitchLocks','next-transfer',13.75,'Divide ÷ key'],
   ['pitchLocks','next-relay',16,'Divide ÷ key'],
   ['lockTongue','next-relay',66,'Divide ÷ key'],
   ['winders','next-transfer',120,'Divide ÷ key'],
   ['distributor','next-relay',300,'Test divisor'],
   ['reels','next-transfer',120,'Divide ÷ key'],
   ['bankLever','next-transfer',120,'Divide ÷ key'],
   ['barrelRods','next-transfer',45,'Divide ÷ key'],
   ['variable','next-transfer',270,'V5ᶜ ÷ V4ᶜ'],
   ['pins','next-transfer',270,'V5ᶜ ÷ V4ᶜ'],
   ['pins','next-relay',30,'V5ᶜ ÷ V4ᶜ'],
   ['backing','next-transfer',150,'Order held'],
   ['backing','next-relay',330,'Landing'],
   ['supervisor','next-transfer',7.5,'Flat'],
   ['supervisor','next-relay',341,'Flat'],
   ['beams','next-transfer',5,'Rails none'],
   ['beams','next-relay',24,'Rails signs'],
   ['countdown','next-transfer',314,'Decade'],
   ['countdown','next-relay',314,'Decade'],
   ['printer','next-transfer',220,'Impression'],
   ['printer','next-relay',240,'Wind the paper on']
 ]){
   if(['differential','outputDrive','routing','beams','countdown'].includes(view))await page.locator('#reset').click()
   await page.locator('#camera').selectOption(view)
   await page.locator('#'+button).click()
   // Adjacent views can keep the same command label during a seek.
   // Wait for the stroke control to reflect the new frame as well.
   await page.waitForFunction(([text,phi])=>document.querySelector('#route').textContent.includes(text)&&
     document.querySelector('#stroke').value===String(phi),[label,angle],{timeout:45000}).catch(async()=>{
     throw Error([view,button,'wanted',label,angle,'· shows',await page.locator('#route').textContent(),
       await page.locator('#stroke').inputValue(),await page.locator('#error').textContent()].join(' '))
   })
   assert.equal(await page.locator('#stroke').inputValue(),String(angle))
   if(view==='barrelCams')assert.match(await page.locator('#linkage').textContent(),/Early · Driving · Radius 1\.875 mm/)
   if(view==='ratioLever')assert.match(await page.locator('#linkage').textContent(),/Pickup 1\.875 mm · Beam 45\.0° · Radius 1\.875 mm/)
   if(view==='decoderCams')assert.match(await page.locator('#linkage').textContent(),angle===358?/Releasing · Bail 0\.00/:/Tray 2\.50 mm · Clamped · Bail 3\.00/)
   if(view==='gauge')assert.match(await page.locator('#linkage').textContent(),/Next · Stop 185\.00 mm · Travel 36\.5 mm/)
   if(view==='selectorCams')assert.ok((await page.locator('#linkage').textContent()).includes(
     angle===7?'Fence cam 0.500 mm · Tappet cam 0.125 mm':'Fence cam 0.250 mm · Tappet cam 0.000 mm'))
   if(view==='pilotDrive')assert.ok((await page.locator('#linkage').textContent()).includes('entry pilot · Pull 3.00 mm · Radius 24.00 mm'))
   if(view==='changeFork')assert.ok((await page.locator('#linkage').textContent()).includes('Late pitch · Fork 0.300 mm'))
   if(view==='pitchLocks')assert.match(await page.locator('#linkage').textContent(),
     angle===16?/Seated · Blades 0\.60 and 0\.60 mm · Slides out 0\.000 and 0\.000 mm/:/Entering/)
   if(view==='lockTongue')assert.match(await page.locator('#linkage').textContent(),/Tongue 1\.80 mm · Yoke free/)
   if(view==='winders')assert.match(await page.locator('#linkage').textContent(),/Rack 1\.52 mm · Cable 36\.50 mm/)
   if(view==='distributor')assert.match(await page.locator('#linkage').textContent(),/Next · counter pilot · Rod 2\.00 mm/)
   if(view==='reels')assert.match(await page.locator('#linkage').textContent(),/Datum 0\.000 mm · Shoe 1\.875 mm/)
   if(view==='decoder')assert.match(await page.locator('#linkage').textContent(),/Command 15 · Next 16 · Alternate 16/)
   if(view==='bankLever')assert.match(await page.locator('#linkage').textContent(),/Early 4\.00 mm · Late 0\.00 mm/)
   if(view==='faceDrive')assert.match(await page.locator('#linkage').textContent(),/Late · Driving · Radius -1\.250 mm/)
   if(view==='barrelRods')assert.match(await page.locator('#linkage').textContent(),/Comb 5\.00 mm · Bolt 2\.00 mm/)
   await page.screenshot({path:'test-results/'+view+'-'+button+'.png'})
   if(view==='keys'){
     const detail=await page.locator('#linkage').textContent()
     assert.match(detail,angle===270?/Latched.*2\.80 mm/:/Pins clear.*2\.80 mm/)
   }
   if(view==='guard'){
     await page.locator('#stroke').evaluate(slider=>{
       slider.value=270
       slider.dispatchEvent(new Event('input'))
     })
     await page.waitForFunction(()=>/Round up|Keep magnitude/.test(document.querySelector('#linkage').textContent))
   }
 }
 await page.locator('[data-ratio="corrected"]').click()
 await page.locator('#camera').selectOption('variable')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('V4ᶜ ÷ V5ᶜ'))
 await page.locator('[data-ratio="published"]').click()
 await page.locator('#reset').click()
 await page.locator('#camera').selectOption('counter')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Zero · Skip'))
 assert.equal(await page.locator('#stroke').inputValue(),'180')
 await page.screenshot({path:'test-results/counter.png'})
 await page.locator('#next-relay').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Allow subtraction'))
 await page.locator('#camera').selectOption('countWheel')
 await page.locator('#next-relay').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('0 → 1 · 18.0°'))
 await page.screenshot({path:'test-results/countWheel.png'})
 await page.locator('#camera').selectOption('countKey')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Pitch stop raised'))
 assert.equal(await page.locator('#stroke').inputValue(),'14')
 await page.screenshot({path:'test-results/countKey.png'})
 await page.locator('#camera').selectOption('countWheel')
 await page.locator('#stroke').evaluate(slider=>{
   slider.value=65
   slider.dispatchEvent(new Event('input'))
 })
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('36.0°'))
 await page.locator('#reset').click()
 await page.locator('#camera').selectOption('headDrive')
 for(const control of ['next-transfer','next-relay']){
   await page.locator('#'+control).click()
   await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Clamp 100%'))
   assert.equal(await page.locator('#stroke').inputValue(),'180')
   await page.screenshot({path:'test-results/headDrive-'+control+'.png'})
   await page.locator('#reset').click()
 }
 await page.locator('#camera').selectOption('compare')
 await page.locator('#next-transfer').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.includes('Shift divisor'))
 assert.equal(await page.locator('#stroke').inputValue(),'180')
 await page.screenshot({path:'test-results/compare.png'})
 await page.locator('#camera').selectOption('feeler')
 await page.waitForTimeout(400)
 await page.screenshot({path:'test-results/feeler.png'})
 await page.locator('#camera').selectOption('beam')
 await page.locator('#stroke').evaluate(slider=>{
   slider.value=270
   slider.dispatchEvent(new Event('input'))
 })
 await page.waitForFunction(()=>document.querySelector('#linkage').textContent.includes('Test latch'))
 assert.match(await page.locator('#route').textContent(),/Shift divisor/)
 await page.screenshot({path:'test-results/beam.png'})
 await page.locator('#next-relay').click()
 await page.waitForFunction(()=>document.querySelector('#route').textContent.startsWith('I['))
 await page.locator('#reset').click()
 await page.locator('#level').selectOption('card')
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
 // Both operations start as published. The blue circle explains them.
 for(const name of ['ratio','sign'])assert.equal(await page.locator('[data-'+name+'="published"]').getAttribute('aria-pressed'),'true')
 await page.locator('[data-about]').click()
 assert.match(await page.locator('.deck-about').innerText(),/Operation 24 leaves out a minus sign on purpose/)
 await page.screenshot({path:'test-results/note-about.png'})
 await page.locator('.deck-about [data-cancel]').click()
 // The last answer is -181271/630. Its tenth place is one higher here, because
 // the Engine works to thirteen places and small errors add up.
 for(const [bootstrap,ratio,sign,expected] of [[false,false,false,'-0.2206349206'],[false,true,false,'0.0333333333'],[false,true,true,'-0.0333333333'],
   [true,true,true,'-0.0333333333'],[true,false,true,'-40.6682539683'],[true,false,false,'-287.7317460318']]){
   await page.locator(bootstrap?'[data-mode="bootstrap"]':'[data-mode="single"]').click()
   await page.locator('[data-ratio="'+(ratio?'corrected':'published')+'"]').click()
   await page.locator('[data-sign="'+(sign?'corrected':'published')+'"]').click()
   await page.locator('#turbo').click()
   await page.waitForFunction(value=>document.querySelector('[data-wheel]').textContent.replace('−','-')===value,expected,{timeout:180000})
   console.log('Verified',expected)
 }
 for(const view of ['cards','mill','printer','store','barrel']){
   await page.locator('#camera').selectOption(view)
   await page.waitForTimeout(400)
   await page.screenshot({path:'test-results/'+view+'.png'})
 }
 // The programme library: an example, a programme typed in, and its return
 // from the browser's own store.
 const programme=page.locator('[name=programme]')
 await page.locator('#camera').selectOption('engine')
 await programme.selectOption({label:'Fibonacci numbers'})
 await page.locator('#turbo').click()
 await page.waitForFunction(()=>document.querySelector('[data-active]').textContent==='Complete',null,{timeout:60000})
 const printed=async()=>(await page.locator('.deck-sheet li b').allTextContents()).map(x=>Number(x.replace('−','-')))
 assert.deepEqual(await printed(),[1,1,2,3,5,8,13,21,34,55,89,144,233,377,610,987])
 await page.screenshot({path:'test-results/library.png'})
 await page.locator('[data-cards]').click()
 assert.equal(await page.locator('.deck-chain .punched').count(),3+2*4)
 await page.locator('.deck-chain [data-cancel]').click()
 await page.locator('[data-new]').click()
 const words=page.locator('[name=programme-text]')
 await words.fill('Name: Twice\nNumbers\nV1 = 3\nCards\nV1 + V2 → V1 ; print\nV1 + V1 → V4 ; print, stop')
 assert.match(await page.locator('.deck-verdict').textContent(),/Line 5: V1 receives the result/)
 await words.fill('Name: Twice\nNumbers\nV1 = 3\nCards\nV1c + V2 → V1 ; print\nV1 + V1 → V4 ; print, stop')
 assert.match(await page.locator('.deck-verdict').textContent(),/Prints 2 lines, the last 6\.0/)
 await page.locator('.deck-writer [type=submit]').click()
 await page.locator('#turbo').click()
 await page.waitForFunction(()=>document.querySelector('[data-active]').textContent==='Complete',null,{timeout:60000})
 assert.deepEqual(await printed(),[3,6])
 await programme.selectOption('note')
 await programme.selectOption({label:'Twice'})
 assert.equal(await page.locator('.deck-table tbody tr').count(),2)
 await page.locator('#learn').click()
 const lesson=page.locator('#prog-first .prog-run')
 await lesson.locator('[data-do=run]').click()
 assert.equal(await lesson.locator('output').textContent(),'7')
 assert.match(await lesson.locator('.prog-said').textContent(),/Card 01 put 7 in V4.*card 02/)
 await page.locator('#prog-skip [data-do=run]').click()
 assert.match(await page.locator('#prog-skip .prog-said').textContent(),/result is zero, so the marker skips to card 03/)
 await page.screenshot({path:'test-results/primer.png'})
 await page.locator('#prog-total [data-do=load]').click()
 await page.waitForFunction(()=>document.querySelector('.note-deck h1').textContent==='Lesson 6 · Running total')
 assert.equal(await page.locator('#primer').isVisible(),false)
 await page.locator('#turbo').click()
 await page.waitForFunction(()=>document.querySelector('[data-active]').textContent==='Complete',null,{timeout:60000})
 assert.deepEqual(await printed(),[10])
 await page.locator('[data-text]').click()
 assert.match(await words.inputValue(),/V2 = 4 {2}# The next number to add/)
 await page.locator('.deck-writer [data-cancel]').click()
 await page.locator('#help').click()
 assert.equal(await page.locator('#guide nav button').count(),await page.locator('#guide article section').count())
 await page.locator('#guide nav').getByText('Could this actually be built?').click()
 await page.waitForFunction(()=>document.querySelector('#guide nav [aria-current]')?.textContent==='Could this actually be built?')
 await page.screenshot({path:'test-results/guide.png'})
 await page.locator('#guide .guide-close').click()
 await programme.selectOption('note')
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(400)
 await page.screenshot({path:'test-results/mobile-note.png',fullPage:true})
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390)
 await page.locator('#learn').click()
 assert.ok(await page.locator('#primer article').evaluate(e=>[...e.querySelectorAll('p,td,h3,.prog-buttons')].every(x=>x.getBoundingClientRect().right<=391)))
 await page.screenshot({path:'test-results/mobile-primer.png'})
 await page.locator('#primer .guide-close').click()
 // Correct operation 24 with its switch and operation 4 by hand.
 await page.locator('[data-mode="single"]').click()
 await page.locator('[data-ratio="published"]').click()
 await page.locator('[data-sign="corrected"]').click()
 const operation4=page.getByRole('button',{name:/Edit operation 4,/})
 await operation4.scrollIntoViewIfNeeded()
 await operation4.click()
 await page.locator('#deck dialog[open]').waitFor()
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
