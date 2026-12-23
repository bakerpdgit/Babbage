// [CONCEIVED] Derive all three readings again from installed faces.
// Reject a missing or displaced tooth even if its fence was blocked.
import {near} from './variable.js'
import {rowY} from '../core/barrel.js'

export function installDecoder(v){
  const get=n=>v.parts.get(n)
  const bank=[]
  for(let j=0;j<3;j++)for(let id=0;id<29;id++){
    const n=j+'.'+id
    const teeth=Array.from({length:5},(_,i)=>{
      const t=get('Tooth '+n+'.'+i),c=get('Crook '+n+'.'+i)
      near(t.position.x,140+id+(j%2?.2:-.2),'Fence spacing')
      near(t.scale.y,4.3,'Tooth reach')
      near(t.position.y+2.15,c.position.y-.3,'Bent tooth')
      near(c.position.z-c.scale.z/2,t.position.z,'Tooth attachment')
      near(c.position.z+c.scale.z/2,get('Fence '+n).position.z-.5,'Crook joint')
      return t
    })
    bank.push({j,id,teeth,spine:get('Fence '+n),lug:get('Lug '+n),bail:get('Bail '+j)})
  }
  return bank
}

export function inspectDecoder(engine,f,bank,stats){
  const parts=engine.barrelDrive.parts,r=f.register,d=f.drive
  const at=n=>parts.get(n).position
  const slides=[]
  const back=at('Gate guide 0').z-125
  near(back,r.back,'Tray travel')
  near(137-at('Retainer').x,r.open,'Code lock')
  for(let i=0;i<16;i++){
    const slide=at('Code slide '+i),anvil=at('Anvil '+i)
    const tail=engine.readers.barrel.parts.get('Tail '+i).matrixWorld.elements
    near(anvil.x,tail[12],'Anvil line')
    near(slide.y,tail[13],'Slide row')
    near(anvil.z+4.5,slide.z-.5,'Slide attachment')
    if(!back)near(anvil.z-4.5,tail[14]+5.75,'Tail reading')
    near(slide.z-120-back,r.slides[i],'Slide displacement')
    slides.push(slide.z)
  }
  const admitted=[-1,-1,-1]
  for(const {j,id,teeth,spine,lug,bail} of bank){
    const y=rowY(j*5)
    const drop=y+17-spine.position.y
    near(spine.position.z,124+back,'Fence plane')
    near(lug.position.y,y+11-drop,'Lug height')
    near(bail.position.y,y+10-r.depth,'Bail motion')
    let clear=true
    for(let i=0;i<5;i++){
      const tooth=teeth[i].position
      near(tooth.y,y+6*i+2.65-drop,'Fence alignment')
      near(tooth.z,120+back+((id>>i)&1?0:2.5),'Fence cut')
      if(Math.abs(tooth.z-slides[5*j+i])<.85)clear=false
    }
    near(drop,clear?r.depth:0,'Blocked or lost fence')
    if(drop>1e-6){
      near(lug.position.y-.5,bail.position.y+.5,'Bail seat')
      if(admitted[j]!==-1)throw Error('Two admitted fences')
      admitted[j]=id
    }
  }
  if(r.depth>1e-6)admitted.forEach((id,j)=>near(id,r.drops[j],'Installed decoding'))
  for(const [k,name] of ['early','late'].entries()){
    const rail=at('Selector rail '+name),pivot=at('Bank pivot '+name)
    const input=at('Bank input '+name),output=at('Bank output '+name)
    const pull=26-rail.y
    if(pull>1e-6){
      const dog=at('Dog '+admitted[0])
      near(dog.y-1.5,rail.y+.5,'Command rail seat')
      if(Math.abs(dog.z-rail.z)>3.50001)throw Error('Missed bank rail')
    }
    near(at('Bank rod '+name).y-131.5,rail.y+.5,'Rail coupling')
    near(input.y,290-pull,'Input pin')
    const slope=(pivot.y-input.y)/(pivot.x-input.x)
    near(Math.tan(parts.get('Rocker '+name+' 1').rotation.z),slope,'Bank lever')
    near(pivot.y-output.y,slope*(pivot.x-output.x),'Bank leverage')
    const beam=at('Bank beam '+name),lift=parts.get('Bank lift '+name)
    near(lift.position.y-lift.scale.y/2,output.y+.5,'Lift pin')
    near(lift.position.y+lift.scale.y/2,beam.y-.5,'Bank beam')
    near(2*pull,d.rails[k],'Bank draw')
    for(const [i,id] of ['fork','comb','bolt','clutch'].entries()){
      const x=40+18*i+(k?3:-3),foot=at('Gate foot '+x)
      const gate=at('Spacer '+id+'.'+name),stem=parts.get('Gate stem '+x)
      near(beam.y-.5,at('Gate web '+x).y+1.5,'Gate jaw')
      near(foot.y+.5,at('Gate roof '+x).y-.5,'Tee roof')
      near(foot.y-.5,stem.position.y+stem.scale.y/2,'Tee contact')
      near(foot.z,gate.z,'Gate slide')
      near(stem.position.y-stem.scale.y/2,gate.y+1,'Spacer contact')
    }
  }
  const pivot=at('Trunnion'),inPin=at('Input pin'),pin=at('Pickup')
  near(pivot.x,157,'Beam pivot')
  near(pivot.y,359.5,'Beam centre')
  near(inPin.y,at('Command').y,'Input wrist')
  near(inPin.x,at('Command').x,'Plunger line')
  const slope=(inPin.y-pivot.y)/(inPin.x-pivot.x)
  near(Math.tan(parts.get('Walking beam').rotation.z),slope,'Signed lever')
  near(at('Moving datum').x-pivot.x,d.datum,'Scale datum')
  near(pin.x,at('Travelling shoe').x,'Pickup guide')
  near(pin.x-pivot.x,d.pickup,'Pickup setting')
  near(pin.y-pivot.y,(pin.x-pivot.x)*slope,'Inclined slot')
  near(pin.y,at('Lift bridge').y,'Lift slot')
  near(pin.y-at('Lift heel').y,44,'Lift arm')
  near(at('Lift heel').y-at('Ratio slide').y,-32.5,'Heel seat')
  // An upper blade holds the old datum. The lower blade holds
  // the travelling shoe at the addressed notch on the same rack.
  for(const k of [0,1])for(const side of [-1,1]){
    const blade=parts.get('Lock '+k+' '+side)
    const depth=blade.scale.y-.5
    near(depth,d.bank===k?.6*d.lock:0,'Lock depth')
    near(blade.position.x,side===1?pivot.x:pin.x,'Lock centre')
    near(blade.position.y+side*blade.scale.y/2,396+1.5*side,'Blade socket')
    if(depth>.1){
      const i=24+Math.round((blade.position.x-at('Moving datum').x)/(k?1.25:.46875))
      const strip='Scale '+k+' '+side+' '
      const left=parts.get(strip+(i-1)),right=parts.get(strip+i)
      near(left.position.x+left.scale.x/2,blade.position.x-.12,'Left scale jaw')
      near(right.position.x-right.scale.x/2,blade.position.x+.12,'Right scale jaw')
      near(left.position.z,blade.position.z,'Scale row')
    }
  }
  if(stats){
    stats.fenceReadings+=bank.length
    if(r.depth===4)stats.bankContacts++
    if(r.depth===2&&back===0)stats.retainedReadings++
  }
}
