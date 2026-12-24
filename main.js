import './style.css'
import {pilots as decisionPilots} from './core/decision.js'
import {branchNames} from './core/decoder-power.js'
import {tongueLap} from './core/pitch-lock.js'
import {instructions} from './core/barrel.js'
import { icon } from './ui/icons.js'
import {signPosition,stopDrive,zeroBar} from './core/outputs.js'
import {catchFrame} from './core/limits.js'
import {travel,delivered} from './core/card-drive.js'
import { Machine, readout, limitTrials } from './core/machine.js'
import { carriagePose } from './core/carriage.js'
import { viewport } from './geometry/viewport.js'
import { deck, cardText } from './ui/deck.js'
import {runAhead} from './core/ahead.js'
import {plates,size} from './core/address.js'
import {engaged,gear} from './core/backing.js'
import {flats} from './core/supervisor.js'
import {wheels,disc} from './core/countdown.js'
import {latches} from './core/command.js'
import {rails} from './core/spacers.js'
import {controls} from './core/program.js'
import { signRow } from './core/transmission.js'

const $=id=>document.getElementById(id)
const presets=[['099999','+','000001'],['100000','-','000001'],['009090','+','001010'],['123456','+','234321'],['000000','+','999999']]
const introductions=[$('intro').textContent,'Watch the reversing gear borrow through five places.','Two separate warnings lift two independent sectors.','Each source wheel trips its own rack at zero.','All six racks travel the full nine pitches.']
const trials={normal:{},jam:{jam:{cage:0,mm:3}},clutch:{remove:['outputClutch.0']},bridge:{remove:['bridge.1']},
  spring:{remove:['liftSpring']},key:{remove:['key.1']}}
let trial='normal'
const stages=[[0,'Engage clutches'],[60,'Transfer digits'],[180,'Sense carries'],[270,'Apply carriage'],[315,'Reset mechanism']]
let m,playing=false,dirty=true,last=0,scene
let note=false,range=360,barring=0
// Whether the whole programme has been measured, and what waits for that.
let measured=true,pending=null,opening=false
const original=Object.fromEntries(['camera','level','speed'].map(k=>[k,$(k).innerHTML]))
const editor=deck($('deck'),()=>{if(note)reset()},skip,()=>guide('primer').catch(fail))
// A list of pairs keeps its order. An object would put whole numbers first.
const optionList=items=>(Array.isArray(items)?items:Object.entries(items)).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
// The waiting sign: two brass wheels and what they wait for.
function wait(title,detail='',ahead=false){
  $('waiting').hidden=!title
  if(!title)return
  $('waiting').classList.toggle('ahead',ahead)
  $('waiting').querySelector('p').textContent=title
  $('waiting').querySelector('small').textContent=detail
}
// Let the sign appear, and its wheels start, before the page is busy.
const seen=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(done,30))))
// Do something once the measuring run has got far enough.
function whenAhead(ready,title,then){
  if(measured||ready()){then();return}
  pending={ready,title,then}
  wait(title,'',true)
}
async function exhibit(programme){
  if(note===programme||opening)return
  if(programme&&!scene.engine){
    opening=true
    pause()
    wait('Assembling the Engine','Cutting wheels, racks and cams')
    await seen()
    opening=false
  }
  note=programme
  $('lab').setAttribute('aria-pressed',!note);$('note').setAttribute('aria-pressed',note)
  $('deck').hidden=$('telemetry').hidden=$('turbo').hidden=!note
  $('inspector').hidden=note
  document.body.classList.toggle('note',note)
  $('camera').innerHTML=note?optionList({engine:'Full engine',steam:'Steam engine',shaft:'Main shaft',transfer:'Transfer cutaway',selector:'Fork & zero stop',returnDrive:'Return drive',mill:'The Mill',routing:'Mill clutches',headDrive:'Reader camshaft',compare:'Magnitude comparator',feeler:'Wheel feelers',beam:'Balance beam',counter:'Zero & nine',countWheel:'Counter wheels',countKey:'One-tooth stop',rearDrive:'Probe camshaft',signs:'Sign selector',differential:'Sign differential',guard:'Rounding guard',resultSign:'Result sign',outputDrive:'Stop cams',finishStops:'Output stops',resetGear:'Register reset',limits:'End catches',camTrain:'Crank cams',tripValve:'Steam trip',barring:'Barring wheel',accumulator:'Accumulator',millCarry:'Mill carriage',product:'Product & remainder',decade:'Decade selector',pickup:'Ingress pickup',controls:'Selector cams',coupling:'Drive clutch',takeup:'Cable tensioners',shuttle:'Ingress selector',store:'Store cutaway',barrel:'Barrel & comb',entry:'Barrel selector',barrelCams:'Barrel cams',faceDrive:'Index roller',ratioLever:'Signed ratio lever',decoder:'Instruction decoder',bankLever:'Bank rockers',decoderCams:'Decoder cams',gauge:'Address gauges',winders:'Winding gears',selectorCams:'Pilot cams',pilotDrive:'Pilot amplifiers',changeFork:'Pitch clutch',pitchLocks:'Pitch locks',lockTongue:'Lock tongue',distributor:'Decision rods',reels:'Setting differentials',barrelRods:'Comb & bolt drive',cardDrive:'Card camshaft',number:'Number card',numberStops:'Number stops',operation:'Operation card',keys:'Operation keys',variable:'Variable card',pins:'Sensing pins',address:'Address feelers',storeSelect:'Store selector',digitStops:'Digit stops',backing:'Loop gear',supervisor:'Supervising barrel',beams:'Mill keys',countdown:'Countdown wheels',printer:'Printer',cards:'Card prisms'}):original.camera
  $('transfer').hidden=true
  $('speed').innerHTML=note?optionList([['.25','¼ rev/s'],['1','1 rev/s'],['2','2 rev/s'],['3','3 rev/s'],['10','10 rev/s'],['100','100 rev/s'],['500','500 rev/s']]):original.speed
  $('level').innerHTML=note?original.level+optionList({card:'Operation'}):original.level
  $('level').value=note?'card':'tooth'
  $('speed').value=note?'2':'1'
  $('quality').querySelector('[value=simple]').hidden=!note
  if(!note&&$('quality').value==='simple')quality('full')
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
  pause()
  if(m.config.limitTrial||m.done||m.fault||m.card?.number>=number)reset()
  const point=()=>[...m.checkpoints.values()].find(c=>c.pc===number&&c.cycle>m.cycle)
  whenAhead(point,'Running ahead to card '+two(number),()=>guarded(()=>{
    if(point())m.seek(point().cycle*360)
    while(!m.done && m.card?.number!==number)m.step('cycle')
    if(m.done)throw Error('That operation was skipped by a branch')
  }))
}
// Go on to the next stroke which is `wanted`, or to the first one of the deck.
// The present card is stepped through. After it only a card which is `useful`
// is, so that the page does not stand still for the cards between. Returns
// whether the machine stands at the stroke.
function nextStroke(wanted,useful,title,again){
  const card=m.point?.cycle
  do m.step('cycle');while(!m.done&&!wanted()&&m.point?.cycle===card)
  if(!m.done&&wanted())return true
  const search=from=>{const p=[...m.checkpoints.values()];return p.find((c,i)=>c.cycle>=from&&c.pc&&useful(m.config.cards[c.pc-1],p[i+1]?.pc))}
  const later=()=>search(m.done?Infinity:m.cycle)
  if(!measured&&!later()){whenAhead(later,title,again);return false}
  const point=later()??search(0)
  if(!point)return false
  m.seek(point.cycle*360)
  while(!m.done&&!wanted())m.step('cycle')
  return !m.done
}
// The second machine has already turned through the deck. Go on from the last
// card it met, and make the final strokes here.
function finish(){
  pause()
  if(m.config.limitTrial){m.run();return}
  whenAhead(()=>false,'Running the whole programme',()=>{
    const last=[...m.checkpoints.values()].at(-1)
    if(last?.cycle>m.cycle)m.seek(last.cycle*360)
    m.run()
  })
}
const redraw=()=>{dirty=true}
function fail(err){
  if(m.fault){pause();$('error').textContent='Machine stopped · '+m.fault;$('error').hidden=false;redraw();return}
  playing=false;m.steam?.close();$('error').textContent=err.message;$('error').hidden=false
  console.error(err)
}
function reset(limitTrial){
  if(typeof limitTrial!=='string')limitTrial=undefined
  const [left,op,right]=presets[$('example').value]
  m=new Machine(note?{...editor.config(),limitTrial}:{mode:'carry',left,op,right,restore:$('restore').checked,...trials[trial]})
  $('failure').value=trial
  $('intro').textContent=trial==='normal'?introductions[$('example').value]:'Fault test · '+$('failure').selectedOptions[0].textContent
  $('legend').textContent=op==='+'?'Carry engaged':'Borrow engaged'
  range=360
  measured=true;pending=null
  // Obtain timeline bounds and safe checkpoints by running the same gears.
  // Displayed motion always resumes from a mechanical state.
  if(limitTrial){
    try{m.run()}catch(e){if(!m.fault)throw e}
    range=Math.max(360,m.position)
    m.seek(0)
  }else if(note){
    measured=false
    const mine=m
    runAhead(m,(position,all)=>{
      if(m!==mine)return
      range=Math.max(360,position,m.position);measured=all
      extent()
      if(pending&&(all||pending.ready())){const {then}=pending;pending=null;wait();guarded(then)}
      else if(pending)wait(pending.title,'Turn '+Math.floor(position/360).toLocaleString('en-GB'),true)
      redraw()
    })
  }
  extent()
  $('error').hidden=true
  pause();redraw()
}
function extent(){
  $('scrub').max=range
  $('extent').textContent=note?Math.ceil(range/360)+(measured?' rev':'+ rev'):'360°'
}
function pause(){
  playing=false;barring=0
  if(pending){pending=null;wait()}
  m.steam?.close()
  redraw() // the still picture is drawn at its best
  $('play').innerHTML=icon('play')+(m.done?'Replay':'Play')
}
function toggle(){
  if(m.steam?.tripped)return
  if(m.fault)reset()
  if(playing){pause();return}
  if(m.done) reset()
  last=performance.now();playing=true
  $('play').innerHTML=icon('pause')+'Pause'
}
function step(){
  if(m.fault)return
  pause();m.step($('level').value);redraw()
}
function seek(value){pause();$('error').hidden=true;m.seek(value);redraw()}
$('place').add(new Option('Auto place','auto'))
for(let i=signRow;i>=0;i--)$('place').add(new Option(i===signRow?'Sign':i===13?'Units':'10 ^ '+(i-13),i))
$('place').onchange=redraw
const watchingDecade=()=>['decade','pickup','controls','coupling','takeup','shuttle'].includes($('camera').value)
const numberView=()=>['number','numberStops'].includes($('camera').value)
const driveView=()=>['barrelCams','faceDrive','barrelRods','ratioLever','decoder','bankLever','decoderCams','gauge','reels','winders','distributor','pilotDrive','selectorCams','changeFork','pitchLocks','lockTongue'].includes($('camera').value)
const barrelView=()=>driveView()||['barrel','entry'].includes($('camera').value)
const addressView=()=>['address','storeSelect','digitStops'].includes($('camera').value)
// The card on which the barrel and the readers are shown: the first × or ÷
// of a programme, or operation 04 of Note G.
const shown=()=>{const {cards,numberCards}=m.config;return numberCards?(cards.find(c=>'*/'.includes(c.op))??cards[0]).number:4}
const two=n=>String(n).padStart(2,'0')
// ## stands for the number of the card which is shown.
const barrelButtons=['Seat key ##','Read studs']
const indexButtons=['Index ##','Late index']
const finishViews={address:['Next word','Feel pins'],storeSelect:['Enter plate','Press rod'],digitStops:['Bank in','Next number'],backing:['Next decision','Next landing'],supervisor:['Push rails','Turn drum'],beams:['Set blades','Rails go in'],countdown:['Next count','Wheel goes home'],printer:['Next line','Wind paper on'],cardDrive:['Index card ##','Press card ##'],decoderCams:['Lower bail','Change word'],winders:indexButtons,selectorCams:['Push fence','Lower tappet'],pilotDrive:indexButtons,changeFork:indexButtons,pitchLocks:['Enter scale','Seat blades'],lockTongue:['Tongue rising','Tongue clear'],distributor:indexButtons,gauge:indexButtons,reels:indexButtons,ratioLever:indexButtons,decoder:indexButtons,bankLever:indexButtons,barrelCams:indexButtons,faceDrive:indexButtons,barrelRods:['Pull bolt','Seat comb'],barrel:barrelButtons,entry:barrelButtons,number:['Read number','Set wheels'],numberStops:['Read number','Set wheels'],operation:['Read card ##','Withdraw'],keys:['Read card ##','Withdraw'],variable:['Read card ##','Lift old pins'],pins:['Read card ##','Lift old pins'],routing:['Add on return','Subtract on draw'],differential:['Direct J','Reverse J'],outputDrive:['Round cam','Minus cam'],rearDrive:['Read signs','Test zero'],signs:['Sign test','Opposed signs'],guard:['P guard','Q guard'],resultSign:['Zero test','Minus turn'],finishStops:['Round up','Minus stop']}
const watchingFinish=()=>finishViews[$('camera').value]?.map(t=>t.replace('##',two(shown())))
const watchingHeads=()=>$('camera').value==='headDrive'
const watchingCounters=()=>['counter','countWheel','countKey'].includes($('camera').value)
const watchingComparison=()=>['compare','beam','feeler'].includes($('camera').value)
const watchingMill=()=>['accumulator','millCarry','product'].includes($('camera').value)
const millDigits=Array.from({length:16},(_,i)=>{
  const button=document.createElement('button')
  button.title='Select place 10^'+(i-13)
  button.onclick=()=>{$('place').value=String(i);redraw()}
  $('mill-digits').prepend(button)
  return button
})
const tripView=()=>['limits','tripValve','barring'].includes($('camera').value)||$('camera').value==='camTrain'&&m.config.limitTrial
const resetView=()=>$('camera').value==='resetGear'||$('camera').value==='camTrain'&&!m.config.limitTrial
function nextMovement(relay=false){guarded(()=>{
  pause()
  if(tripView()){
    if(relay){reset();return}
    if(m.steam.tripped){
      const winding=m.phi<360
      $('camera').value=winding?'barring':'tripValve'
      scene.focus($('camera').value)
      barring=winding?360-m.phi:30-(m.stroke.recovery?.pull??0)
      return
    }
    reset($('limit-case').value)
    m.seek(range-range%360+255)
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if(m.done||m.fault)reset()
  if(addressView()){
    const view=$('camera').value
    const kinds=view==='digitStops'?['load']:view==='storeSelect'&&relay?['read','write']:['address']
    const wanted=()=>kinds.includes(m.stroke.kind)&&(view!=='storeSelect'||!relay||m.stroke.route?.store)
    const from=m.cycle
    do m.step('cycle');while(!m.done&&!wanted())
    // The number cards are all set before the first operation.
    if(m.done){m.seek(0);while(!m.done&&!wanted())m.step('cycle')}
    if(m.done)throw Error('No such stroke after turn '+from)
    m.advance(view==='address'?relay?195:105:view==='storeSelect'?relay?100:240:relay?200:90)
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if($('camera').value==='backing'){
    // A decision card has a hole which could turn or stop the chain.
    const deciding=()=>m.stroke.judge&&['exit','back','limit','stop'].some(k=>engaged(m.stroke.judge.tips,k))
    const landing=()=>m.stroke.landing&&m.backing.run&&!m.stroke.passing
    // A chain which turned away from the next card has a landing to make.
    const useful=(card,next)=>relay?next&&next!==card.number%m.config.cards.length+1:['exit','back','limit','stop'].some(k=>card.control.includes(k))
    if(!nextStroke(relay?landing:deciding,useful,relay?'Running ahead to a landing':'Running ahead to a decision',()=>nextMovement(relay))){
      if(pending)return
      throw Error('This deck has no such card')
    }
    m.advance(relay?330:150)
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if($('camera').value==='printer'){
    const printing=()=>m.stroke.print&&(relay?m.phi<240:m.phi<220)
    if(!printing()&&!nextStroke(printing,card=>card.control.includes('print'),'Running ahead to the next line',()=>nextMovement(relay))){
      if(pending)return
      throw Error('No card of this deck prints')
    }
    m.advance((relay?240:220)-m.phi)
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if($('camera').value==='countdown'){
    // Stop where a pawl has moved its wheel, or a click has let one go home.
    const ready=()=>{
      const c=m.view.counts,at=Object.keys(c).filter(k=>relay?c[k].clear&&c[k].from<wheels[k].start:c[k].step)
      return at.map(k=>(disc.laws[k][1]+disc.laws[k][2])/2).find(phi=>phi>m.phi+.01)
    }
    // Whether a wheel moves is known just before its cam rises.
    const next=()=>{for(const id of ['decade','row','place']){
      const before=disc.laws[id][0]-.5
      if(m.phi<before)m.advance(before-m.phi)
      const phi=ready();if(phi)return phi
    }}
    let phi=next()
    for(let i=0;!phi&&!m.done&&i<600;i++){m.step('cycle');if(!m.done)phi=next()}
    if(phi)m.advance(phi-m.phi)
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if($('camera').value==='beams'){
    // The plungers have set the blades, or the bails have let the rails in.
    const phi=relay?24:5
    if(m.phi>=phi-.01)m.step('cycle')
    for(let i=0;!m.done&&!Object.keys(m.stroke.plungers??{}).length&&i<600;i++)m.step('cycle')
    if(!m.done)m.advance(phi-m.phi)
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if($('camera').value==='supervisor'){
    // The rails of the next stroke, or the drum turning at the end of this.
    const phi=relay?341:7.5
    if(m.phi>=phi-.01)m.step('cycle')
    if(!m.done)m.advance(phi-m.phi)
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if(numberView()){
    const p=m.stroke.numberPress
    const example=Math.min(m.config.bootstrap?3:5,m.numbers.length)
    const n=relay?(m.position===0?example:p?.number??example):p?.seats?p.number%m.numbers.length+1:
      !p||m.position===0?example:p.number
    seek(720*(n-1)+(relay?540:330))
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  if(barrelView()||['variable','pins','operation','keys','cardDrive'].includes($('camera').value)){
    const met=()=>[...m.checkpoints.values()].filter(c=>c.pc===shown()),points=met()
    const later=()=>met().some(c=>c.cycle+(barrelView()?2:0)>=m.cycle)
    if(!measured&&!later()){whenAhead(later,'Running ahead to card '+two(shown()),()=>nextMovement(relay));return}
    // The barrel enters with the first operand, after the card and its address.
    const point=points.find(c=>c.cycle+(barrelView()?2:0)>=m.cycle)??points.at(-1)
    if(!point)throw Error('The deck stopped before card '+two(shown()))
    const entry=c=>{
      m.seek(c.cycle*360)
      while(!m.stroke.barrel?.entry)m.step('cycle')
      return m.cycle*360
    }
    if(driveView()){
      const rods=$('camera').value==='barrelRods'
      const active=m.card?.number===shown()?points.findLast(c=>c.cycle<=m.cycle):null
      const start=entry(active??point)
      const stops={decoderCams:[2.5,358],selectorCams:[5.75,7],pitchLocks:[13.75,16],lockTongue:[13.75,66]}[$('camera').value]
      if(stops)seek(start+stops[Number(relay)])
      else if(rods||!relay)seek(start+(rods?relay?232.5:45:120))
      else{
        // Stop on a genuine decision stroke. An equal leading digit
        // holds the same address and therefore has no roller travel.
        m.seek(start+720)
        while(!m.done&&m.card.number===shown()){
          if(m.stroke.barrel?.late){
            m.advance(300)
            if(m.view.barrel.moving)break
          }
          m.step('cycle')
        }
        if(!m.view.barrel.moving)throw Error('No late index on this card')
        redraw()
      }
    }else seek((barrelView()?entry(point):point.cycle*360)+(barrelView()?(relay?255:180):$('camera').value==='cardDrive'?relay?240:120:relay?['variable','pins'].includes($('camera').value)?30:330:270))
    $('level').value='tooth'
    $('speed').value='.25'
    return
  }
  const mill=watchingMill()
  const product=$('camera').value==='product'
  while(!m.done){
    m.step('cycle')
    if(m.done)break
    if(resetView()){
      const bank=$('reset-bank').value
      if(m.stroke.reset&&m.stroke.axis===(bank==='high'?'P':bank)){
        m.advance(180)
        break
      }
      continue
    }
    if(watchingFinish()){
      const {kind,reading:p,rounding}=m.stroke
      const view=$('camera').value
      if(view==='routing'&&m.stroke.mill?.route.direct&&kind===(relay?'subtract':'add')){
        m.advance(relay?75:135)
        break
      }else if(view==='rearDrive'&&kind===(relay?'zero':'signs')){
        m.advance(150)
        break
      }else if(view==='differential'&&kind==='signs'&&(p.op==='-')===relay){
        m.advance(270)
        break
      }else if(view==='signs'&&kind==='signs'){
        m.advance(270)
        if(!relay||p.left!==p.right)break
      }else if(view==='guard'&&kind==='guard'&&p.which===(relay?'Q':'P')){
        m.advance(180)
        break
      }else if(view==='resultSign'&&kind===(relay?'stamp':'zero')){
        m.advance(relay?145:180)
        break
      }else if(['finishStops','outputDrive'].includes(view)&&(relay?kind==='stamp':rounding)){
        m.advance(relay?85:65)
        break
      }
      continue
    }
    if(watchingHeads()){
      if(relay?m.stroke.kind==='sense'&&!m.stroke.counter.divisor:m.stroke.probe&&!m.stroke.width){
        m.advance(180)
        break
      }
      continue
    }
    if(watchingCounters()){
      const {kind,counter:c}=m.stroke
      const sense=$('camera').value==='counter'
      if(c&&!c.divisor&&c.axis===(relay?'Q':'J')&&kind===(sense?'sense':'count')){
        m.advance(sense?180:$('camera').value==='countKey'?14:relay?122.5:62.5)
        break
      }
      continue
    }
    if(watchingComparison()){
      const {probe,axis}=m.stroke
      if(probe&&!m.stroke.width&&axis===(relay?'I':'P')){
        m.advance(180)
        if(m.view.beam.decision||probe.place===0)break
      }
      continue
    }
    if(watchingDecade()){
      const s=m.stroke
      if(['pickup','shuttle'].includes($('camera').value)){
        if(s.axis==='P'&&s.mill&&s.driver===(relay?'J':'I')){
          m.advance($('camera').value==='shuttle'?10:18)
          break
        }
      }else if(relay?s.axis==='P'&&s.mill:s.kind==='shift'&&s.offset!==s.shift){
        m.advance($('camera').value==='coupling'?6.5:relay?105:165)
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
$('stroke').oninput=e=>guarded(()=>seek(Math.min(measured?range:Infinity,(m.cycle-Number(m.done))*360+Number(e.target.value))))
$('reset-bank').onchange=redraw
function transferPanel(){
  const mill=watchingMill()
  const decade=watchingDecade()
  const steam=['steam','shaft'].includes($('camera').value)
  const clearing=resetView(),limits=!!tripView()
  $('reset-bank').hidden=!clearing
  $('limit-case').hidden=!limits
  const cut=note&&(clearing||limits||watchingHeads()||watchingFinish()||watchingCounters()||watchingComparison()||mill||decade||steam||['transfer','selector','returnDrive'].includes($('camera').value))
  $('transfer').hidden=!cut
  if(!cut)return
  const s=m.stroke,t=m.view
  const product=$('camera').value==='product'
  $('next-transfer').hidden=steam
  $('next-transfer').disabled=!!barring
  if(clearing||limits){
    for(const id of ['place','mill-digits','product-digits'])$(id).hidden=true
    $('next-transfer').textContent=clearing?'Next reset':m.steam.tripped?
      (m.phi<360?'Bar to rest':'Lift pin'):'Run test'
    $('next-relay').hidden=clearing
    $('next-relay').textContent='Back to deck'
    const c=limits?catchFrame(s,m.phi,t):null
    const live=clearing?!!s.reset:!!c
    $('stroke').disabled=!live
    $('stroke').value=live?m.phi:0
    if(limits){
      if(s.recovery){
        $('stroke').disabled=true
        $('route').textContent=s.recovery.label+' · '+Math.floor(m.phi)+'° · Regulator closed'
        $('linkage').textContent=m.steam.tripped?'Steam cut off · '+(c.keeper?'Withdrawing keeper':'Dog clear'):
          'Valve reset · Failed operation stopped'
        return
      }
      const test=limitTrials[m.config.limitTrial]
      $('route').textContent=test?test.label:live?c.bank+' · Terminal wire':'Isolated test · Deck unchanged'
      $('linkage').textContent=!live?'Choose a limit and run the test':
        Math.floor(m.phi)+'° · '+(c.locked?'Keeper locked':c.lift?'Cap rising':'Catch open')+
        (m.fault?' · Stopped':' · '+c.lift.toFixed(2)+' mm')
      if(live&&$('camera').value==='tripValve'){
        $('linkage').textContent=Math.floor(m.phi)+'° · '+(m.steam.tripped?'Steam cut off':c.locked?'Dog engaged':'Dog clear')+
          ' · '+c.cutoff.toFixed(2)+' mm'
      }
      return
    }
    if(!live){
      $('route').textContent='Choose a register to follow its reset'
      $('linkage').textContent='The clutch opens before the return'
      return 13
    }
    const lo=s.axis==='P'&&$('reset-bank').value==='high'?16:0
    const end=s.axis==='P'?lo+16:t.rows.length
    const rows=t.rows.slice(lo,end)
    const index=lo+Math.max(0,rows.findLastIndex(r=>r.stop))
    const r=t.rows[index]
    const label=index===16&&s.reset.signed?' sign':'['+index+']'
    $('route').textContent=s.axis+label+' · '+r.stop+' → 0 · '+Math.floor(m.phi)+'°'
    $('linkage').textContent=t.label+' · '+Math.abs(r.dx).toFixed(2)+' mm'
    if($('camera').value==='camTrain')$('linkage').textContent='Comb travel · '+(12.5-t.drive.tip).toFixed(2)+' mm'
    return index
  }
  if(watchingFinish()){
    for(const id of ['place','mill-digits','product-digits'])$(id).hidden=true
    $('next-relay').hidden=false
    const [first,second]=watchingFinish()
    $('next-transfer').textContent=first
    $('next-relay').textContent=second
    const view=$('camera').value,p=s.reading,f=t.test
    const operatorView=view==='operation'||view==='keys'
    const cardView=operatorView||['variable','pins','cardDrive'].includes(view)
    const live=view==='supervisor'||view==='countdown'?true:view==='beams'?!!s.plungers:view==='printer'?s.print:view==='backing'?s.judge||s.landing:addressView()?view==='digitStops'?s.setting:view==='address'?s.kind==='address':s.kind==='address'||s.route?.store:barrelView()?s.barrel:numberView()?s.numberPress:cardView?s.reader:view==='routing'?s.mill||s.stamp:view==='differential'?s.kind==='signs':view==='outputDrive'?s.stamp||s.rounding:view==='rearDrive'?s.kind==='signs'||s.kind==='zero':view==='finishStops'?s.stamp||s.rounding:view==='resultSign'?s.stamp||s.kind==='zero':s.kind===view
    $('stroke').disabled=!live
    $('stroke').value=live?m.phi:0
    let title,detail
    if(numberView()){
      $('next-transfer').textContent=live?.seats?'Next number':!live||m.position===0?
        m.config.bootstrap?'Read V3':'Read V22':'Read number'
    }
    const selection=op=>['Add +','Subtract −','Multiply ×','Divide ÷']['+-*/'.indexOf(op)]
    if(barrelView()){
      const b=t.barrel,turn=s.barrel
      const name=id=>instructions[id][0]
      const driver=turn?.entry?selection('+-*/'[turn.lane-1])+' key':name(m.barrel.command)
      title=turn?driver+' → '+(turn.to===null?'Await test':name(turn.to)):
        m.barrel.command?driver+' held':'Barrel at home'
      detail=turn?b.label+' · '+(b.seat===1?b.bits.toString(2).padStart(15,'0'):
        'Bolt '+(4*b.bolt).toFixed(1)+' mm · '+(b.position*11.25).toFixed(1)+'°'):
        m.barrel.command?'Waiting for the second operand':'Choose Seat key '+two(shown())+' to follow the selector'
      if(driveView()){
        const d=b.drive
        if(!turn)detail='Choose '+first+' to follow the drive'
        else if(view==='decoderCams'){
          const r=b.register
          detail='Tray '+r.back.toFixed(2)+' mm · '+(r.open?'Releasing':'Clamped')+' · Bail '+r.depth.toFixed(2)+' mm'
        }else if(view==='winders'){
          const i=d.bank===1?4:3,t=d.gear.trains[i]
          detail=(i===4?'Late':'Early')+' · Rack '+t.lift.toFixed(2)+' mm · Cable '+t.travel.toFixed(2)+' mm'
        }else if(view==='selectorCams'){
          const {press,tap}=d.valve.power
          detail='Fence cam '+press.toFixed(3)+' mm · Tappet cam '+tap.toFixed(3)+' mm'
        }else if(view==='pilotDrive'){
          const {source,signal,radius}=d.valve
          detail=source<0?'Awaiting Mill decision':decisionPilots[source]+' pilot · Pull '+signal.toFixed(2)+' mm · Radius '+radius.toFixed(2)+' mm'
        }else if(view==='changeFork'){
          const {seat,shift}=d.valve.power.clutch
          detail=(seat<0?'Neutral':seat?'Late pitch':'Early pitch')+' · Fork '+shift.toFixed(3)+' mm'
        }else if(view==='pitchLocks'){
          const {blades,errors}=d.locks,[high,low]=blades[d.bank]
          detail=(d.lock===1?'Seated':high?'Entering':'Clear')+' · Blades '+high.toFixed(2)+' and '+low.toFixed(2)+' mm · Slides out '+
            errors[d.bank].map(e=>Math.abs(e).toFixed(3)).join(' and ')+' mm'
        }else if(view==='lockTongue'){
          const lift=d.locks.tongue
          detail='Tongue '+lift.toFixed(2)+' mm · '+(lift<tongueLap?'Yoke blocked':'Yoke free')+' · Disc '+d.outputs.clutch.toFixed(2)+' mm'
        }else if(view==='distributor'){
          const source=decisionPilots[d.valve.source]
          detail=d.engage===1?branchNames[d.field]+' · '+source+' pilot · Rod '+d.dogs[d.field].toFixed(2)+' mm':
            d.engage?'Moving tappet':source?'Tappet clear':'Awaiting Mill decision'
        }else if(view==='gauge'){
          const field=d.field
          detail=d.engage===1?branchNames[field]+' · Stop '+d.target.toFixed(2)+' mm · Travel '+d.drive.toFixed(1)+' mm':
            field<0?'Awaiting branch decision':d.engage?'Moving selector':'Gauges parked'
        }else if(view==='reels')detail='Datum '+d.datum.toFixed(3)+' mm · Shoe '+d.pickup.toFixed(3)+' mm'
        else if(view==='decoder'){
          const r=b.register
          detail=r.depth===0?'Fences lifted · Changing slides':
            'Command '+r.drops[0]+' · Next '+r.drops[1]+' · Alternate '+(r.drops[2]<0?'none':r.drops[2])
        }else if(view==='ratioLever')detail='Pickup '+d.pickup.toFixed(3)+' mm · Beam '+(d.tilt*180/Math.PI).toFixed(1)+'° · Radius '+d.radius.toFixed(3)+' mm'
        else if(view==='bankLever')detail='Early '+d.rails[0].toFixed(2)+' mm · Late '+d.rails[1].toFixed(2)+' mm'
        else if(view==='barrelRods')detail='Comb '+d.outputs.comb.toFixed(2)+' mm · Bolt '+d.outputs.bolt.toFixed(2)+' mm'
        else detail=(turn.late?'Late':'Early')+' · '+(d.pressed?'Driving':'Open')+' · Radius '+d.radius.toFixed(3)+' mm'
      }
    }else if(operatorView&&!live&&m.operation){
      title='Mill · '+selection(m.operation.locked)+' held'
      detail='Pins clear · Selector locked for this operation'
    }else if(!live){
      title='Choose a stroke to inspect'
      detail='The machine will pause at the selected contact'
    }else if(view==='rearDrive'){
      title=s.kind==='zero'?'Accumulator · 16 fingers':'I and J · Sign probes'
      detail=f.label+' · '+f.travel.toFixed(2)+' mm'
    }else if(numberView()){
      const p=s.numberPress,f=t.number
      const fields=p.seats?.map(x=>(x-1)/2)
      const value=fields?.slice(3).join('')
      title=fields?'V'+(10*fields[0]+fields[1])+' · '+(fields[2]?'−':'+')+
        value.slice(0,3)+'.'+value.slice(3):'Number '+p.number+' · '+f.label
      detail=s.setting?'Store '+s.axis+' · '+f.label:
        (f.locked?'Locked':'Released')+' · '+(fields?f.label:'Rail '+f.rail.toFixed(2)+' mm')
    }else if(operatorView){
      const r=s.operation,frame=t.operation
      const phase=m.phi<30?'Lift latch':m.phi<60?'Reset keys':m.phi<255?frame.label:
        m.phi<270?'Lock key':m.phi<285?'Latched':m.phi<330?'Withdraw pins':'Pins clear'
      title='Card '+String(r.number).padStart(2,'0')+' · '+(r.locked?selection(r.locked)+' held':phase)
      detail=phase+' · Key travel '+Math.max(...frame.keys).toFixed(2)+' mm'
    }else if(view==='backing'){
      const f=t.backing,way=x=>x>.01?'ahead':x<-.01?'back':'centred',holes=controls.filter(k=>f.pull[k]===gear.wire)
      title='Card '+String(m.card.number).padStart(2,'0')+' · '+(s.judge?f.label:s.passing?'Passing '+way(f.run):m.backing.run?'Landing':'Next card')
      detail='Holes '+(holes.join(' ')||'none')+(s.judge?' · Last result '+(f.set?'not zero':'zero'):f.set>0?' · Latch resetting':' · Latch ready')+' · Rocker '+way(f.run)+(f.trip?' · Steam trip '+f.trip.toFixed(1)+' mm':'')
    }else if(view==='supervisor'){
      const f=t.supervisor,n=Math.round(f.position),on=Object.keys(f.rails).join(' ')
      const drum=f.index>0&&f.index<1?'Drum turning'+(f.moved<0?' back':''):f.finger>0&&f.index===0?'Fingers lifted':
        f.cradle===0?'Studs home':f.cradle<1?'Drum swinging':f.moved===0&&f.index===1?'Drum held':'Drum clear'
      title='Flat '+String(f.flat+1).padStart(2,'0')+' · '+(flats[f.flat]?.id??'spare')
      detail='Rails '+(on||'none')+' · '+drum+(f.index===1&&n!==f.flat?' · Next '+(flats[(n+20)%20]?.id??'spare'):'')
    }else if(view==='beams'){
      const q=latches(m.work),on=Object.keys(s.rails??{}).filter(k=>s.rails[k]&&(rails[k].bail!=='bolts'||s.rails[k]==='armed'))
      title='Rails '+(m.phi>=22&&on.join(' ')||'none')
      detail='Signs '+(q.opposed?'differ':'agree')+(q.less?' · J is larger':'')+' · Plungers '+(Object.keys(s.plungers??{}).join(' ')||'none')
    }else if(view==='countdown'){
      const c=t.counts,names={decade:'Decade',row:'Row',place:'Place'},moving=Object.keys(c).filter(k=>c[k].lift>.01&&(c[k].step||c[k].clear))
      title=Object.keys(names).map(k=>names[k]+' '+Math.round(c[k].tooth)).join(' · ')
      detail=moving.map(k=>names[k]+' wheel '+(c[k].step?'counts down':'goes home')).join(' · ')||'Wheels held by their clicks'
    }else if(view==='printer'){
      const f=t.printer,{lines,at}=m.printer,last=lines.at(-1)?.trim()
      title=f?t.label+' · line '+(at+1):lines.length?'Last line '+last:'Blank paper'
      detail=f?'Carriage '+f.near.toFixed(2)+' mm · Paper '+(f.paper*8).toFixed(2)+' mm'+(f.struck?' · '+f.struck.trim():''):lines.length+(lines.length===1?' line':' lines')+' printed'
    }else if(addressView()){
      const f=t.address,column=f.inside.length?'V'+plates[f.inside[0]].column:null
      if(view==='digitStops'){
        title='Store '+s.axis+' · '+(delivered('nmStops','load',m.phi)>.9?'Stops in the racks':'Stops clear')
        detail='Figures '+t.number.slides.slice(3).map(x=>Math.max(0,Math.round((x-1)/2))).join('').replace(/^.../,x=>x+'.')
      }else if(view==='address'){
        title=f.label+' · word '+Math.round(f.carriage)
        detail='Holes '+f.probe.map(x=>x>size.near+size.slack?'●':'○').join(' ')+' · Feelers '+Math.max(...f.probe).toFixed(2)+' mm'
      }else{
        title=s.kind==='address'?f.label+(column?' · '+column:''):column+' · '+(f.press?'Rod pressed':'Rod free')
        detail='Plate '+f.depth.toFixed(2)+' mm · Bars '+Object.values(f.shifts).map(x=>x.toFixed(1)).join(' ')
      }
    }else if(cardView){
      const reader=t.reader,moved=reader.moved
      title='Card '+String(s.reader.number).padStart(2,'0')+' · '+(s.passing?reader.label:cardText(m.card))
      detail=(reader.locked?'Locked':'Released')+' · '+reader.label+' · '+reader.drive.toFixed(2)+' mm'
      if(s.passing)title='Card '+String(s.reader.number).padStart(2,'0')+' · Passing back'
      if(view==='cardDrive')detail='Rack '+(travel.index*moved.rack).toFixed(2)+' · Lock '+(travel.detent*moved.detent).toFixed(2)+
        ' · Press '+(travel.press*moved.press).toFixed(2)+' mm'
    }else if(view==='routing'){
      const train=s.mill?.route.train
      const draw=train?.face==='draw'
      const gate=s.choice?.order??s.counter?.order
      const order=gate?(s.choice?.order?'I':'P')+(gate.notch>0?' > ':gate.notch<0?' < ':' = ')+'J':''
      const driver=s.driver??(s.stamp?'Minus':s.rounding?'Round':'Count')
      title=(draw?'Draw':'Return')+' · '+driver+' → '+s.axis+(order?' · '+order:'')
      detail='Receiver '+(t.targetPlate*.3).toFixed(2)+' mm · '+(t.targetPlate===1?'Seated':t.targetPlate?'Moving':'Open')
    }else if(view==='differential'){
      const d=signPosition(s,t,f)
      title=(p.op==='-'?'Reverse J':'Direct J')+' · '+(d.seat===1?
        Math.abs(d.difference)>.375?'Opposed signs':'Matching signs':'Shoes clear')
      detail='J '+d.direct.toFixed(2)+' → '+(p.op==='-'?d.reverse:d.direct).toFixed(2)+' mm · Δ '+d.difference.toFixed(2)+' mm'
    }else if(view==='outputDrive'){
      const drive=stopDrive(s,t.phi,!!s.stamp)
      title=(s.stamp?'Minus cam':'Round cam')+' · '+(drive.gate===1?'Coupled':drive.gate?'Releasing':'Clear')
      detail='Cam '+drive.lift.toFixed(2)+' mm · Bolt '+drive.travel.toFixed(2)+' mm'
    }else if(view==='signs'){
      const symbol=d=>d?'−':'+'
      title='I '+symbol(p.start[0])+' · J '+symbol(p.start[1])+(p.op==='-'?' · Reverse J':'')
      detail=f.slides.map(x=>x.toFixed(2)).join(' / ')+' mm · '+(!p.read?f.label:
        p.op==='*'||p.op==='/'?p.opposed?'Negative':'Positive':p.opposed?'Compare magnitudes':'Add magnitudes')
    }else if(view==='guard'){
      title=p.which+(p.which==='P'?'[12]':'[0]')+' · Guard digit '+p.start[0]
      detail=f.slides[0].toFixed(2)+' mm · '+(!p.read?f.label:p.raise?'Round up one place':'Keep magnitude')
    }else if(s.kind==='zero'){
      title='Accumulator · 16 zero pins · Bar '+zeroBar(f.slides).toFixed(2)+' mm'
      detail=p.read?p.empty?'Zero · Keep plus':s.signRequest<0?'Nonzero · Set minus':'Nonzero · Keep plus':f.label
    }else{
      title=s.stamp?'Set minus · '+(36*t.signSteps).toFixed(1)+'°':'Round up · One tooth'
      detail=(s.stamp?t.rows[16]:t.rows[0]).dx.toFixed(2)+' mm · '+(s.rounding&&m.phi<=105?'Draw one tooth':t.label)
    }
    $('route').textContent=title
    $('linkage').textContent=live?Number(m.phi.toFixed(1))+'° · '+detail:detail
    return
  }
  if(watchingHeads()){
    for(const id of ['place','mill-digits','product-digits'])$(id).hidden=true
    $('next-relay').hidden=false
    $('next-transfer').textContent='Compare'
    $('next-relay').textContent='Counter'
    const b=t.beam,f=t.counter
    $('stroke').disabled=!(b||f)
    $('stroke').value=b||f?m.phi:0
    if(!b&&!f){
      $('route').textContent='Reader camshaft · Choose a stroke'
      $('linkage').textContent='Compare two places or test a counter pin'
      return
    }
    const drum=b?b.drive.drums[s.probe.a.bank]:f.drive.drum
    const reading=b?s.axis+'['+s.probe.place+']':s.counter.axis+'['+s.counter.row+']'
    const phase=b?b.label:s.kind!=='count'?f.label:m.phi<210?'Count one tooth':m.phi<240?'Release slides':'Park head'
    $('route').textContent=reading+' · '+phase+' · '+Number(m.phi.toFixed(1))+'°'
    $('linkage').textContent='Lift '+(drum.y-drum.home).toFixed(1)+' mm · Clamp '+Math.round((b??f).clamp*100)+'%'
    return
  }
  if(watchingCounters()){
    for(const id of ['place','mill-digits','product-digits'])$(id).hidden=true
    $('next-relay').hidden=false
    const action=$('camera').value==='counter'?'test':'count'
    $('next-transfer').textContent='Next J '+action
    $('next-relay').textContent='Next Q '+action
    const p=s.counter,f=t.counter
    $('stroke').disabled=!p
    $('stroke').value=p?m.phi:0
    if(!p){
      $('route').textContent='J counts down · Q counts up'
      $('linkage').textContent='Choose a '+action+' to follow the selected wheel'
      return
    }
    const j=p.axis==='J',reading=f.state
    const label=p.axis+'['+p.row+'] · '+p.digit
    const verdict=!reading?f.label:p.divisor?reading.zero?'Zero':'Divisor present':
      j?reading.zero?'Zero · Skip':'Allow addition':reading.nine?'Nine · Halt':'Allow subtraction'
    const counting=s.kind==='count'
    $('route').textContent=counting?label+' → '+(p.digit+(j?-1:1))+' · '+(36*t.rows[p.row].moved).toFixed(1)+'°':
      label+' · '+verdict
    $('linkage').textContent=Number(m.phi.toFixed(1))+'° · '+(counting?
      f.bolt===1?'Pitch stop raised':f.bolt?'Pitch stop moving':f.clamp?'Pitch stop clear · Reading held':'Release & park':
      s.kind==='sense'?f.label+' · '+f.slides.map(x=>x.toFixed(1)).join(' / ')+' mm':'Reading held during '+s.kind)
    return
  }
  if(watchingComparison()){
    for(const id of ['place','mill-digits','product-digits'])$(id).hidden=true
    $('next-relay').hidden=false
    $('next-transfer').textContent='Next division test →'
    $('next-relay').textContent='Next I vs J'
    const b=t.beam,p=s.probe
    $('stroke').disabled=!b
    $('stroke').value=b?m.phi:0
    if(!b){
      $('route').textContent='Choose a comparison to inspect the beam'
      $('linkage').textContent='Each turn tests one place, highest first'
      return
    }
    const i=s.axis==='I',d=b.decision
    const left=s.axis+'['+p.place+']'
    const right=p.b.blank?'zero stop':'J['+p.b.row+']'
    const verdict=d==null?'':!d&&p.place?'Test next place':
      i?(d<0?'Swap inputs':'Keep order'):(d<0?'Shift divisor':'Subtract')
    const contact=d==null?' vs ':' '+m.axes[s.axis].digits[p.place]+
      (d<0?' < ':d>0?' > ':' = ')+(p.b.blank?0:m.axes.J.digits[p.b.row])+' '
    $('route').textContent=left+contact+right+(i?'':' · Offset '+p.offset)+(verdict?' · '+verdict:'')
    $('linkage').textContent=b.label+' · '+Math.floor(t.phi)+'° · '+(32*Math.tan(b.angle)).toFixed(2)+' mm'
    return
  }
  if(steam){
    for(const id of ['place','next-relay','mill-digits','product-digits'])$(id).hidden=true
    const d=m.steam
    $('stroke').disabled=false
    $('stroke').value=m.phi
    $('route').textContent='Steam '+(d.valve?'open':'shut')+' · Pressure '+Math.round(d.pressure*100)+'% · '+Math.floor(m.phi)+'°'
    $('linkage').textContent=d.lift?'Relief valve venting · Spring compressed':
      d.valve?'Quartered cranks · 1∶1 spindle drive':d.firing?'Admission closed · Pressure rising':'Shaft held · Play to admit steam'
    return
  }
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
// The carriage exhibit turns once in eight seconds at 1×.
const turning=()=>playing&&Number($('speed').value)/(note?1:8)
function update(dt){
  if(note){
    scene.draw(m,dt,transferPanel(),turning())
    $('phase').textContent=String(m.cycle)
    if(m.position>range){range=m.position;extent()}
    $('scrub').value=m.position
    $('scrub').style.setProperty('--progress',m.position/range*100+'%')
    $('telemetry').lastChild.textContent=(driveView()?Number(m.phi.toFixed(3)):Math.floor(m.phi))+'°'
    $('play').disabled=m.steam.tripped
    $('step').disabled=$('turbo').disabled=m.done||!!m.fault
    editor.update(m)
    if(playing&&m.done)pause()
    if(!playing)$('play').innerHTML=icon('play')+(m.done?'Replay':'Play')
    return
  }
  $('play').disabled=false
  const t=carriagePose(m)
  scene.draw(t,dt,0,turning())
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
  if(playing&&scene&&!scene.due(now)){requestAnimationFrame(animate);return}
  const dt=Math.max(0,now-last);last=now
  if(playing||dirty||barring||m.steam?.active){
    dirty=false
    try{
      if(barring){
        const amount=Math.min(barring,Math.min(dt,200)*(m.phi<360 ? .05 : .02))
        try{m.rearm(amount)}catch(e){barring=0;throw e}
        barring-=amount
        if(barring<1e-8)barring=0
        if(!m.steam.tripped)$('error').hidden=true
      }
      if(note&&(playing||m.steam.active)){
        m.drive(Math.min(playing?150:400,dt)/1000,Number($('speed').value),playing)
      }
      else if(playing)guarded(()=>m.advance(Math.min(150,dt)*.045*Number($('speed').value)))
      update(dt)
      if(!opening&&!pending&&!$('waiting').hidden)wait()
    }catch(e){wait();fail(e)}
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
for(const [id,engine] of [['lab',false],['note',true]])$(id).onclick=()=>exhibit(engine).catch(e=>{wait();fail(e)})
$('turbo').onclick=()=>guarded(finish)
$('deck').addEventListener('click',()=>{if($('deck').querySelector('dialog[open]'))pause()})
$('camera').onchange=e=>{
  if(m.config.limitTrial&&!tripView())reset()
  if(note&&['steam','shaft'].includes(e.target.value)&&Number($('speed').value)>3)$('speed').value='1'
  scene.focus(e.target.value)
}
// The choice of picture is remembered for the next visit.
function quality(name){
  $('quality').value=name
  if($('quality').selectedIndex<0)$('quality').value='full'
  scene.setQuality($('quality').value)
}
$('quality').onchange=e=>{
  quality(e.target.value)
  try{localStorage.setItem('babbage.picture',e.target.value)}catch{}
}
$('home').onclick=()=>{ if(m.config.limitTrial)reset();$('camera').selectedIndex=0;scene.focus($('camera').value) }
$('expand').onclick=()=>document.body.classList.toggle('expanded')
$('zoomin').onclick=()=>scene.zoom(.82);$('zoomout').onclick=()=>scene.zoom(1/.82)
// The guides are fetched when somebody opens one. A lesson can put its own
// programme on the Engine.
async function guide(id){
  pause()
  const {openGuide}=await import('./ui/guide.js')
  await openGuide($(id),programme=>{
    for(const open of document.querySelectorAll('dialog[open]'))open.close()
    editor.load(programme)
    $('error').hidden=true
    exhibit(true).catch(fail)
  })
}
for(const [button,id] of [['help','guide'],['learn','primer']])$(button).onclick=()=>guide(id).catch(fail)
for(const button of document.querySelectorAll('.guide-close'))button.onclick=()=>button.closest('dialog').close()
// What each column of the Mill is for.
const purpose={I:'First number of the sum',J:'Second number of the sum',A:'Accumulator, where every result appears first',
  P:'Product, or what is left of a division. It has 32 figures, and the point is not shown',Q:'Quotient, built up during a division'}
$('telemetry').onclick=()=>{
  pause()
  const s=m.stroke
  const drive=s.from??s.driver
  const t=m.view
  const plate=v=>v===1?'seated':v?'moving':'open'
  $('movement').textContent=m.done?'Programme complete':
    'Turn '+(m.cycle+1)+' at '+Number(m.phi.toFixed(1))+'° · '+t.label+(s.route||s.reset||s.mill?' · '+(drive?drive+' → ':'')+s.axis:'')+
    (s.route?' · '+(s.restore?'Restore':'Clear')+' · Source '+plate(t.sourcePlate)+' · Receiver '+plate(t.targetPlate):'')
  const value=(id,axis)=>id==='P'?axis.digits.toReversed().join(''):readout(axis,id==='Q'?14:13)
  const axes=Object.entries(m.axes),store=id=>/^V/.test(id)
  $('registers').textContent=axes.filter(([id])=>store(id)).map(([id,axis])=>id.padEnd(4)+value(id,axis).padStart(18)).join('\n')
  $('mill-registers').innerHTML=axes.filter(([id])=>!store(id)).map(([id,axis])=>
    '<tr><th scope="row">'+id+'</th><td>'+purpose[id]+'</td><td>'+value(id,axis)+'</td></tr>').join('')
  $('history').textContent=m.trace.map(row=>'n='+row.n+'  '+String(row.number).padStart(2,'0')+'  '+row.expression+'  = '+row.result).join('\n')||'No completed operations yet.'
  $('sheet').textContent=m.printer?.lines.map(x=>x.trim()).join('\n')||'Nothing printed yet.'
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
try{
  scene=viewport($('canvas'),redraw)
  let picture;try{picture=localStorage.getItem('babbage.picture')}catch{}
  quality(picture&&picture!=='simple'?picture:'full')
  requestAnimationFrame(animate)
}catch(err){fail(err)}
