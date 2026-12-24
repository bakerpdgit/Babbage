// [CONCEIVED] Two outward-facing racks on a single translating frame per
// place. The Mill is on the opposite side of its pitch line to the Store.
import {columns} from './program.js'
import {pitch,tooth,rackPreload,rackContact} from './contact.js'
import {MechanicalFault} from './fault.js'
import {controls,slide,joined} from './transfer-drive.js'
import {stopTeeth} from './number.js'

export const store={x:0,z:-96,side:1,teeth:145}
export const mill={x:-228,z:44,side:-1,teeth:67}
export const crossbars=[-306,-150]
export const guides=[-375,-226,-80]
export const footWidth=13,guideWidth=5
export const radius=pitch/tooth
export const stations=[
  ...columns.map((v,i)=>({id:'V'+v,x:48*(i-8),bank:store})),
  ...['I','J','A','P','Q'].map((id,i)=>({id,x:-364+56*(i===4?5:i),bank:mill}))
].map(p=>({...p,z:p.bank.z-p.bank.side*radius}))
export const height=i=>10+16*i
export const signRow=16
const ports=new Map(stations.map(p=>[p.id,p]))
// Each loose pinion is clocked separately because the column spacing is
// not a whole number of pitches. A seated clutch transmits changes in angle.
export function pinionAngle({bank,x},dx){
  return tooth/2+bank.side*(bank.x+dx-x)/radius
}
const nearInteger=x=>Math.abs(x-Math.round(x))<1e-9?Math.round(x):x

// A rigid frame travels on X alone. The worst end coverage and distance
// to an upright occur at the stroke limits. All 17 levels share the cut.
export function inspectTransmission(preload=rackPreload,ports=stations,posts=guides){
  const stroke=9*pitch
  const clearance=(part,mate,gap)=>{
    if(!(gap>0))throw new MechanicalFault(0,part,mate,'Insufficient sweep clearance','collision',gap)
  }
  for(const post of posts){
    for(const x of crossbars)clearance('tie '+x,'guide '+post,
      Math.abs(post-x)-stroke-(guideWidth+footWidth)/2)
    for(const bank of [store,mill])clearance('guide '+post,'rack end',
      bank.teeth*pitch/2-Math.abs(post-bank.x)-stroke-guideWidth/2)
  }
  for(const port of ports){
    const {id,x,z,bank}=port
    clearance(id,'rack end',bank.teeth*pitch/2-Math.abs(bank.x-x)-stroke-Math.sqrt(12**2-8**2))
    // Pinion angle and rack travel are affine with equal pitch velocity,
    // so both normal gaps are constant over the entire stroke.
    const gaps=rackContact(pinionAngle(port,0),bank.side*(bank.x-x),Math.abs(bank.z-z),preload)
    for(const gap of Object.values(gaps))if(!(Math.abs(gap)<1e-8))
      throw new MechanicalFault(0,id,'split pinion',gap<0?'Tooth interference':'Lost flank contact',
        gap<0?'collision':'missing',gap)
  }
}

// `state` is the Store selector as the last address left it.
export function selectTransfer(from,to,restore,remove=[],state=null){
  const input=ports.get(from),output=ports.get(to)
  if(!input||!output||input.bank===output.bank||
    (input.bank===mill && from!=='A')||(output.bank===mill && !['I','J'].includes(to)))
    throw new MechanicalFault(0,from,to,'Invalid transfer selection','selector')
  return {input,output,from,restore,remove,...(state?{store:{state,kind:input.bank===store?'read':'write'}}:{})}
}

export function millRoute(driver,direction,remove=[],axis='A'){
  // P/Q and the rounding impulse use indexed stops. Only I and J have
  // their destructive read and restoration on the shared transfer rods.
  const direct=axis==='A'&&(driver==='I'||driver==='J')
  const input=direct?ports.get(driver):{id:driver??'round',bank:mill}
  return {input,output:ports.get(axis),from:direct?driver:null,restore:true,mill:direction,direct,remove}
}

export function transferFrame(s,t){
  const {input,output,restore,remove}=s.route
  const {phi}=t
  const drive=controls(s.route,t)
  const sourcePlate=drive.source.seat,targetPlate=drive.receiver.seat
  let active=0
  const rows=[]
  for(let i=0;i<=signRow;i++){
    const initial=i===signRow?(s.sign<0?5:0):s.origin[i]
    const row=slide(s.route,drive,i,initial)
    const {dx,outward,stop}=row
    const rotation=(port,distance)=>nearInteger((pinionAngle(port,distance)-pinionAngle(port,0))/tooth)
    // A wheel which is not coupled stays where it is.
    const from=joined(remove,input.id,i)
    const forward=joined(remove,output.id,i)?rotation(output,outward):0
    const spent=from?-rotation(input,outward):0
    const restored=restore&&from?rotation(input,dx-outward):0
    const source=nearInteger(stop-spent+restored)
    if(!remove.length&&(source<0||forward<0||forward>stop)||Math.abs(dx)>9*pitch+1e-8)
      throw new MechanicalFault(phi,input.id,output.id,'Slide beyond stop','interlock')
    if((drive.forward&&!row.stopped)||(drive.back&&!row.home))active++
    rows.push({...row,forward,spent,restored,source})
  }
  const digits=rows.slice(0,signRow)
  const label=phi<30?'Select '+input.id+' → '+output.id:phi<60?'Seat clutches':
    phi<180?'Read to zero':phi<210?'Release receiver':phi<255?'Hold at stop':
    phi<315?(restore?'Restore '+input.id:'Return uncoupled'):'Relock'
  return {...t,label,rows,drive,sourcePlate,targetPlate,offset:s.offset,active,load:active,
    rack:digits.map(r=>Math.abs(r.dx)),dest:digits.map(r=>r.forward),source:digits.map(r=>r.source)}
}

// [CONCEIVED] The Store racks run out against the stops of the number card.
// A rack with no stop runs on to the end of its frame.
export function settingRoute(axis,remove=[],state=null){
  const output=ports.get(axis)
  if(output?.bank!==store)throw new MechanicalFault(0,'number',axis,'Invalid number receiver')
  return {setting:true,output,from:null,remove,restore:false,...(state?{store:{state,kind:'load'}}:{})}
}
export function settingFrame(s,t){
  const route=s.setting,port=route.output
  const drive=controls(route,t)
  const rows=[]
  for(let i=0;i<=signRow;i++){
    // From 180 degrees the friction bars hold each rack where it stopped.
    const stop=stopTeeth(s.numberPress,i,Math.min(180,Math.max(60,t.phi)))??9
    const r=slide(route,drive,i,stop,pitch*stop)
    const forward=joined(route.remove,port.id,i)?nearInteger((pinionAngle(port,r.outward)-pinionAngle(port,0))/tooth):0
    if(forward<0||forward>stop||!Number.isFinite(forward)||port.id!==s.axis)
      throw new MechanicalFault(t.phi,'number',s.axis,'Invalid setting travel')
    rows.push({...r,forward})
  }
  const active=rows.filter(r=>drive.forward&&!r.stopped||drive.back&&!r.home).length
  return {...t,drive,rows,offset:s.offset,active,load:active,targetPlate:drive.receiver.seat,
    dest:rows.slice(0,signRow).map(r=>r.forward),signSteps:rows[signRow].forward,rack:rows.map(r=>r.dx)}
}
