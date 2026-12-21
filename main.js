import './style.css'
import { icon } from './ui/icons.js'
import { Machine, readout } from './core/machine.js'
import { carriagePose } from './core/carriage.js'
import { viewport } from './geometry/viewport.js'
import { deck } from './ui/deck.js'
import { signRow } from './core/transmission.js'

const $=id=>document.getElementById(id)
const presets=[['099999','+','000001'],['100000','-','000001'],['009090','+','001010'],['123456','+','234321'],['000000','+','999999']]
const introductions=[$('intro').textContent,'Watch the reversing gear borrow through five places.','Two separate warnings lift two independent sectors.','Each source wheel trips its own rack at zero.','All six racks travel the full nine pitches.']
const trials={normal:{},jam:{jam:{cage:0,mm:3}},clutch:{remove:['outputClutch.0']},bridge:{remove:['bridge.1']},
  spring:{remove:['liftSpring']},key:{remove:['key.1']}}
let trial='normal'
const stages=[[0,'Engage clutches'],[60,'Transfer digits'],[180,'Sense carries'],[270,'Apply carriage'],[315,'Reset mechanism']]
let m,playing=false,dirty=true,last=0,scene
let note=false,range=360
const original=Object.fromEntries(['camera','level','speed'].map(k=>[k,$(k).innerHTML]))
const editor=deck($('deck'),()=>{if(note)reset()},skip)
const optionList=items=>Object.entries(items).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
function exhibit(programme){
  if(note===programme)return
  note=programme
  $('lab').setAttribute('aria-pressed',!note);$('note').setAttribute('aria-pressed',note)
  $('deck').hidden=$('telemetry').hidden=$('turbo').hidden=!note
  $('inspector').hidden=note
  document.body.classList.toggle('note',note)
  $('camera').innerHTML=note?optionList({engine:'Full engine',transfer:'Transfer cutaway',selector:'Fork & zero stop',returnDrive:'Return drive',mill:'The Mill',accumulator:'Accumulator',millCarry:'Mill carriage',product:'Product & remainder',decade:'Decade selector',pickup:'Ingress pickup',controls:'Selector cams',coupling:'Drive clutch',takeup:'Cable tensioners',shuttle:'Ingress selector',store:'Store cutaway',barrel:'Barrel & comb',cards:'Card prisms',tape:'Output tape'}):original.camera
  $('transfer').hidden=true
  $('speed').innerHTML=note?optionList({'.25':'¼ rev/s',1:'1 rev/s',10:'10 rev/s',100:'100 rev/s',500:'500 rev/s'}):original.speed
  $('level').innerHTML=note?original.level+optionList({card:'Operation'}):original.level
  $('level').value=note?'card':'tooth'
  $('speed').value=note?'100':'1'
  $('scrub').setAttribute('aria-label',note?'Programme timeline':'Shaft angle')
  scene.setMode(note);reset()
}
function guarded(action){
  try{action();redraw()}catch(e){
    pause();$('error').textContent='Machine stopped · '+e.message
    $('error').hidden=false;redraw()
  }
}
function skip(number){
  guarded(()=>{
    pause()
    if(m.done||m.fault||m.card?.number>=number)reset()
    while(!m.done && m.card?.number!==number)m.step('cycle')
    if(m.done)throw Error('That operation was skipped by a branch')
  })
}
const redraw=()=>{dirty=true}
function fail(err){
  playing=false;$('error').textContent=err.message;$('error').hidden=false
  console.error(err)
}
function reset(){
  const [left,op,right]=presets[$('example').value]
  m=new Machine(note?editor.config():{mode:'carry',left,op,right,restore:$('restore').checked,...trials[trial]})
  $('failure').value=trial
  $('intro').textContent=trial==='normal'?introductions[$('example').value]:'Fault test · '+$('failure').selectedOptions[0].textContent
  $('legend').textContent=op==='+'?'Carry engaged':'Borrow engaged'
  range=360
  if(note){
    // Obtain timeline bounds and safe checkpoints by running the same gears.
    // Displayed motion always resumes from a mechanical state.
    try{m.run()}catch(e){if(!m.fault)throw e}
    range=Math.max(360,m.position)
    m.seek(0)
  }
  $('scrub').max=range
  $('extent').textContent=note?Math.ceil(range/360)+' rev':'360°'
  $('error').hidden=true
  pause();redraw()
}
function pause(){
  playing=false
  $('play').innerHTML=icon('play')+(m.done?'Replay':'Play')
}
function toggle(){
  if(m.fault)reset()
  if(playing){pause();return}
  if(m.done) reset()
  last=performance.now();playing=true
  $('play').innerHTML=icon('pause')+'Pause'
}
function step(){
  pause();m.step($('level').value);redraw()
}
function seek(value){pause();$('error').hidden=true;m.seek(value);redraw()}
$('place').add(new Option('Auto place','auto'))
for(let i=signRow;i>=0;i--)$('place').add(new Option(i===signRow?'Sign':i===13?'Units':'10 ^ '+(i-13),i))
$('place').onchange=redraw
const watchingDecade=()=>['decade','pickup','controls','coupling','takeup','shuttle'].includes($('camera').value)
const watchingMill=()=>['accumulator','millCarry','product'].includes($('camera').value)
const millDigits=Array.from({length:16},(_,i)=>{
  const button=document.createElement('button')
  button.title='Select place 10^'+(i-13)
  button.onclick=()=>{$('place').value=String(i);redraw()}
  $('mill-digits').prepend(button)
  return button
})
function nextMovement(relay=false){guarded(()=>{
  pause()
  if(m.done||m.fault)reset()
  const mill=watchingMill()
  const product=$('camera').value==='product'
  while(!m.done){
    m.step('cycle')
    if(m.done)break
    if(watchingDecade()){
      const s=m.stroke
      if(['pickup','shuttle'].includes($('camera').value)){
        if(s.axis==='P'&&s.mill&&s.driver===(relay?'J':'I')){
          m.advance($('camera').value==='shuttle'?4:18)
          break
        }
      }else if(relay?s.axis==='P'&&s.mill:s.kind==='shift'&&s.offset!==s.shift){
        m.advance($('camera').value==='coupling'?1.5:relay?105:165)
        break
      }
      continue
    }
    if(mill&&m.stroke.mill&&m.stroke.axis===(product?'P':'A')&&m.stroke.kind!=='write'){
      m.advance(255)
      if(relay?m.view.rows[16].latched:product||m.view.rows.some(r=>r.latched))break
    }
    if(!mill&&m.stroke.route){m.advance(60);break}
  }
  $('level').value='tooth'
  $('speed').value='.25'
  if(mill)$('place').value='auto'
})}
$('next-transfer').onclick=()=>nextMovement()
$('next-relay').onclick=()=>nextMovement(true)
$('stroke').oninput=e=>guarded(()=>seek(m.cycle*360+Number(e.target.value)))
function transferPanel(){
  const mill=watchingMill()
  const decade=watchingDecade()
  const cut=note&&(mill||decade||['transfer','selector','returnDrive'].includes($('camera').value))
  $('transfer').hidden=!cut
  if(!cut)return
  const s=m.stroke,t=m.view
  const product=$('camera').value==='product'
  $('next-relay').textContent=decade?'Next stops':'Next relay'
  $('next-transfer').textContent=decade?'Next shift →':product?'Next stroke →':mill?'Next carriage →':'Next transfer →'
  $('mill-digits').hidden=!mill||product
  $('product-digits').hidden=!product
  $('next-relay').hidden=!product&&!decade
  $('place').hidden=product||decade
  $('place').options[1].disabled=mill
  if(decade){
    const shift=t.selector,bank=t.bank
    $('stroke').disabled=!shift&&!bank
    $('stroke').value=shift||bank?m.phi:0
    const view=$('camera').value
    if(view==='shuttle'){
      $('next-transfer').textContent='Next I →'
      $('next-relay').textContent='Next J'
      const d=bank?.cam.drive
      $('stroke').disabled=!bank
      $('route').textContent=d?'Ingress '+(d.branch??'neutral')+' · Slide '+d.slide.toFixed(2)+' mm':'Select a pickup stroke'
      $('linkage').textContent=bank?'Seat '+bank.cam.seat.toFixed(2)+' mm · Blade '+bank.cam.blade.toFixed(2)+' mm':'Both plungers released'
      return
    }
    if(view==='coupling'){
      const d=(shift??bank)?.cam.drive
      $('next-relay').textContent='Next pickup'
      $('route').textContent=(d?.lower?'Lower · Index drive':d?.upper?'Upper · Pickup drive':'Neutral')+' · '+m.phi.toFixed(1)+'°'
      $('linkage').textContent=d?'Fork '+d.fork.toFixed(2)+' mm · Cam '+d.phase.toFixed(1)+'°':'Both faces open'
      return
    }
    if(view==='takeup'){
      const lines=Object.entries((shift??bank)?.cam.lines??{})
      const peak=lines.sort((a,b)=>b[1].travel-a[1].travel)[0]
      $('route').textContent=peak?peak[0].toUpperCase()+' · Travel '+peak[1].travel.toFixed(2)+' mm':'Select a drive to inspect preload'
      $('linkage').textContent=peak?'Tension '+peak[1].tension.toFixed(2)+' N · Return margin '+peak[1].reaction.toFixed(2)+' N':'Forces are model estimates'
      return
    }
    if(view==='pickup'){
      $('next-transfer').textContent='Next I →'
      $('next-relay').textContent='Next J'
      const p=bank?.probe
      const live=p?.port
      $('stroke').disabled=!live
      $('route').textContent=live?'Ingress '+live+' · '+(m.phi<36?t.label:'Decade '+s.offset)+' · '+Math.floor(m.phi)+'°':'Select an ingress read'
      $('linkage').textContent=live?'Key travel '+Math.max(...bank.keys).toFixed(1)+' mm · '+(p.clamp===1?'Keys clamped':p.clamp?'Clamp moving':'Clamp open'):
        'I sets the dividend or factor · J sets the divisor'
      return
    }
    if($('camera').value==='controls'){
      $('route').textContent=shift?'Index cams · '+shift.label:bank?'Pickup cams · '+t.label:'Camshafts parked'
      $('linkage').textContent=shift?'Bolt '+(shift.locked?'locked':'withdrawn')+' · Index rise '+shift.cam.index.toFixed(2)+' mm':
        bank?'Gate '+bank.cam.gate.toFixed(2)+' mm · Clamp '+bank.cam.clamp.toFixed(2)+' mm':
        'Choose a shift or a stop setting'
      return
    }
    $('route').textContent=shift?'Decade '+s.offset+' → '+s.shift+' · '+shift.label:
      'Decade '+s.offset+(bank?' · '+(s.kind==='count'?'Count '+s.axis:s.driver+' → P'):' · Parked')
    $('linkage').textContent=shift?shift.lift.toFixed(2)+' mm · Bolt '+(shift.locked?'locked':'withdrawn')+' · '+Math.floor(t.phi)+'°':
      bank?'Bail '+bank.bail.toFixed(1)+' mm · '+(bank.lock===1?'Stops locked':'Locks open')+' · '+Math.floor(t.phi)+'°':
      'Choose a shift or inspect the rack stops'
    return
  }
  if(product){
    const live=s.axis==='P'&&s.mill
    const digits=m.axes.P.digits.toReversed().join('')
    $('product-digits').textContent='High  '+digits.slice(0,16)+'\nLow   '+digits.slice(16)
    $('stroke').disabled=!live
    $('stroke').value=live?m.phi:0
    $('route').textContent=live?(s.kind==='write'?'Load':s.kind==='add'?'Multiply':'Divide')+
      ' · Shift '+s.shift+' · '+t.label:m.done?'Programme complete':'P · 32 working places'
    $('linkage').textContent=live?t.rows.filter(r=>r.latched).length+' latched · Relay '+
      (t.rows[16].incoming?'raised':'down')+' · '+Math.floor(t.phi)+'°':'Choose a stroke or a carry across banks'
    return
  }
  if(mill){
    if($('place').value==='16')$('place').value='auto'
    const live=s.mill&&s.axis==='A'
    const rows=live?t.rows:[]
    const selected=rows.filter(r=>r.latched)
    const focus=selected[Math.floor(selected.length/2)]??rows.find(r=>r.tripped)
    const place=$('place').value==='auto'?(focus?rows.indexOf(focus):7):Number($('place').value)
    millDigits.forEach((b,i)=>{
      b.textContent=m.axes.A.digits[i]
      b.className=[rows[i]?.latched?'raised':'',rows[i]?.warning?'warned':'',i===place?'chosen':''].join(' ')
    })
    $('stroke').disabled=!live
    $('stroke').value=live?m.phi:0
    const kind=s.rounding?'Round':s.kind==='subtract'?'Subtract':s.kind==='write'?'Set A':'Add'
    $('route').textContent=live?kind+' · '+t.label+' · '+Math.floor(t.phi)+'°':
      m.done?'Programme complete':'Choose Next carriage to inspect a stroke'
    $('linkage').textContent=live?rows.filter(r=>r.warning).length+' warnings · '+selected.length+
      ' latched · Wires '+(t.wires?'raised':'clear'):'A · Select a digit to follow its cage'
    return place
  }
  const auto=t.rows?.slice(0,signRow).findLastIndex(r=>r.stop)
  const place=$('place').value==='auto'?(auto>=0?auto:13):Number($('place').value)
  $('stroke').disabled=!s.route
  $('stroke').value=s.route?m.phi:0
  const unit=place===signRow?'Sign':place===13?'Units':'10^'+(place-13)
  const r=s.route?t.rows[place]:null
  const plate=v=>v===1?'seated':v?'moving':'open'
  $('linkage').textContent=!r?'':$('camera').value==='returnDrive'?
    'Drawbar '+t.drive.x.toFixed(2)+' mm · Slip '+r.slip.toFixed(2)+' mm':
    'Fork '+plate(t.sourcePlate)+' · '+(r.caught?'Pin stopped':t.drive.tip===12.5?'Catch clear':'Catch in path')+
    ' · '+(s.restore?'Restore':'Clear')
  $('route').textContent=s.route?
    s.from+' → '+s.axis+' · '+unit+' · '+t.rows[place].dx.toFixed(2)+' mm · '+t.label:
    m.done?'Programme complete · Start again':m.fault?'Drive stopped':'Choose Next transfer to follow a read'
  return place
}
function update(dt){
  if(note){
    const {gap,active,load}=scene.draw(m,dt,transferPanel())
    $('phase').textContent=String(m.cycle)
    $('scrub').value=m.position
    $('scrub').style.setProperty('--progress',m.position/range*100+'%')
    $('telemetry').textContent=Math.floor(m.phi)+'° · '+active+' active · '+gap.toFixed(3)+' mm · load '+load
    $('step').disabled=$('turbo').disabled=m.done||!!m.fault
    editor.update(m)
    if(!playing||m.done)pause()
    return
  }
  const t=carriagePose(m)
  scene.draw(t,dt)
  $('phase').textContent=Math.floor(t.phi)+'°'
  $('scrub').value=t.phi
  $('scrub').style.setProperty('--progress',t.phi/3.6+'%')
  const str=readout(m.axes.A,0)
  for(let i=0;i<6;i++){
    $('windows').children[i].textContent=str[i]
    $('signals').children[i].classList.toggle('on',!!t.rows[5-i].carry)
  }
  const current=stages.findLastIndex(([start])=>t.phi>=start)
  $('counter').textContent=m.done?'Complete':(current+1)+' / 5'
  ;[...$('stages').children].forEach((el,i)=>{
    el.className=m.done||i<current?'past':i===current?'now':''
    if(i===2)el.querySelector('span').textContent=t.reverse?'Sense borrows':'Sense carries'
  })
  $('source').textContent=readout(m.axes.I,0)
  $('lock').textContent=m.fault?'Stopped':m.done?'Result':!t.phi?'Ready':t.engaged?'In drive':t.sectors?(t.reverse?'Borrowing':'Carrying'):'Detent'
  $('diagnostic').classList.toggle('fault',!!m.fault)
  $('health').textContent=m.fault?'Drive stopped':trial!=='normal'?'Fault test':t.inspection.contacts+' contact checks'
  $('step').disabled=m.done||!!m.fault
  if(!playing||m.done) pause()
}
function animate(now){
  const dt=Math.max(0,now-last);last=now
  if(playing||dirty){
    dirty=false
    try{
      if(playing)guarded(()=>m.advance(Math.min(150,dt)*(note ? .36 : .045)*Number($('speed').value)))
      update(dt)
    }catch(e){fail(e)}
  }
  requestAnimationFrame(animate)
}
$('windows').innerHTML='<div>0</div>'.repeat(6)
$('signals').innerHTML='<i></i>'.repeat(6)
$('stages').innerHTML=stages.map(([start,label],i)=>'<button data-i="'+i+'"><i></i><span>'+label+'</span><small>'+start+'–'+(stages[i+1]?.[0]??360)+'°</small></button>').join('')
$('stages').onclick=e=>{
  const el=e.target.closest('button')
  if(el)guarded(()=>seek([30,120,255,292.5,337.5][el.dataset.i]))
}
$('example').onchange=()=>{trial='normal';reset()}
$('restore').onchange=reset
$('diagnostic').onclick=()=>{
  pause()
  const t=m.view,{minimum,closest,contacts}=t.inspection
  const plate=amount=>amount===1?'seated':amount?'moving':'open'
  $('drive-state').classList.toggle('fault',!!m.fault)
  $('drive-state').textContent=m.fault||Number(t.phi.toFixed(2))+'° · Input clutch '+plate(t.inputClutch)+' · Output clutch '+plate(t.outputClutch)
  $('readings').replaceChildren()
  t.rows.forEach((r,i)=>{
    const row=$('readings').insertRow()
    for(const v of [10**i,(-r.travel).toFixed(2),r.stopped?'Set':'Free',r.wire.toFixed(2),
      r.carry===1?'Seated':r.carry?'Moving':'Clear',r.locked?'Locked':'Driven'])row.insertCell().textContent=v
  })
  $('drive-clearance').textContent=contacts+' contact checks at '+Number(t.phi.toFixed(2))+'°. Smallest positive gap '+minimum.toPrecision(3)+' mm between '+closest.join(' and ')+'.'
  $('cam-readings').replaceChildren()
  for(const cam of Object.values(t.control.cams)){
    const row=$('cam-readings').insertRow()
    for(const value of [cam.name,cam.travel.toFixed(3),(cam.pressure*180/Math.PI).toFixed(1)+'°',
      t.removed.includes(cam.name+'Spring')?'Absent':cam.preload.force.toFixed(2)])row.insertCell().textContent=value
  }
  $('reserve').textContent='Selector force remaining after the return springs oppose it · '+t.inspection.reserve.toFixed(2)+' N'
  $('failure').value=trial
  $('drive').showModal()
}
$('trial').onclick=()=>{
  trial=$('failure').value
  $('drive').close()
  if(trial!=='normal')$('example').value='0'
  reset();toggle()
}
$('play').onclick=toggle;$('reset').onclick=reset;$('step').onclick=()=>guarded(step)
$('scrub').oninput=e=>guarded(()=>{$('error').hidden=true;seek(Number(e.target.value))})
$('lab').onclick=()=>exhibit(false)
$('note').onclick=()=>exhibit(true)
$('turbo').onclick=()=>guarded(()=>{pause();m.run()})
$('deck').addEventListener('click',()=>{if($('deck').querySelector('dialog[open]'))pause()})
$('camera').onchange=e=>scene.focus(e.target.value)
$('home').onclick=()=>{ $('camera').selectedIndex=0;scene.focus($('camera').value) }
$('expand').onclick=()=>document.body.classList.toggle('expanded')
$('zoomin').onclick=()=>scene.zoom(.82);$('zoomout').onclick=()=>scene.zoom(1/.82)
$('help').onclick=()=>{ pause();$('guide').showModal() }
$('close').onclick=()=>$('guide').close()
$('telemetry').onclick=()=>{
  pause()
  const s=m.stroke
  const drive=s.from??s.driver
  const t=m.view
  const plate=v=>v===1?'seated':v?'moving':'open'
  $('movement').textContent=m.done?'Programme complete':
    'Revolution '+(m.cycle+1)+' · '+t.label+' · '+(drive?drive+' → ':'')+s.axis+
    (s.route?' · '+(s.restore?'Restore':'Clear')+' · Source '+plate(t.sourcePlate)+' · Receiver '+plate(t.targetPlate):'')
  $('registers').textContent=Object.entries(m.axes).map(([id,axis])=>{
    const precision=id==='P'?26:id==='Q'?14:13
    const value=id==='P'?axis.digits.toReversed().join(''):readout(axis,precision)
    return id.padEnd(4)+value.padStart(18)
  }).join('\n')
  $('history').textContent=m.trace.map(row=>'n='+row.n+'  '+String(row.number).padStart(2,'0')+'  '+row.expression+'  = '+row.result).join('\n')||'No completed operations yet.'
  $('inspect').showModal()
  $('history').scrollTop=$('history').scrollHeight
}
$('dismiss').onclick=()=>$('inspect').close()
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.body.classList.remove('expanded')
  if(document.querySelector('dialog[open]') || e.target.matches('input,select,button'))return
  if(e.code==='Space'){e.preventDefault();toggle()}
  if(e.key==='ArrowRight'){e.preventDefault();guarded(step)}
})
reset()
try{scene=viewport($('canvas'),redraw); requestAnimationFrame(animate)}catch(err){fail(err)}
