// The register of removable parts. `config.remove` accepts these names and
// no others, so a misspelt part cannot pass as one that does not matter.
// The parts audit compares this list with every name the solver asks about.
import {columns} from './program.js'
import {studs} from './barrel.js'
import {flats} from './supervisor.js'
import {lugs} from './command.js'

// {0-15} counts, {a,b} lists, {V} is any Store column. A space separates names.
const patterns=`
steam: regulator manifold rearRod frontRod crank bearings flywheel shaft cones spindle indexer
number: {pin,spring}.{0-182} link.{0-7} drive detent withdrawal guide prism rail latch return slide.{0-18} lift bank {stop,pinion,line}.{0-16}
variable: {pin,spring}.{0-119} link.{0-7} drive detent withdrawal guide prism latch return
cards: {cam,tappet,spacer,lever,rod,spring}.{index,opDetent,opPress,opRelease,opReset,varDetent,varPress,varTrip,numIndex,numDetent,numPress,railDown,railUp,pressTrip,railTrip,adBail,adStep,adFeel,nmBail,nmStops,stPress,stHold,bkJudge,bkLand,prPress}
cards: takeoff shaft journals reverse gate.{card,number,load,address,transfer,read,judge,land,printer} {rack,pawl}.{forward,back,number} {ratchet,chain}.{card,number} catch.{press,rail,pins}
address: bail pressBar pressBail restoreLug snail follower kick pawl {pawl,rack}.word homeTrip homeSpring {plate,plateSpring}.{0-40}
supervisor: shaft chain drum bail bailPin reverse reverseSpring {cam,lever,spring}.{cradle,clamp,index,finger} {rack,shoe}.{forward,back}
supervisor: finger.{always,print,long,divide,sweep,number} bolt.{print,long,divide,sweep,number} boltSpring.{print,long,divide,sweep} {rail,railSpring}.{card,number,load,address,transfer,judge,printer,mill,entry,I,J,A,clearI,clearJ,clearP,clearQ,clearV6,clearV7,clearV11,repeatRun,repeatMill,backMore,backNumber}
supervisor: line.{card,number,load,address,transfer,judge,printer,mill,entry,I,J,A,clearI,clearJ,clearP,clearQ,clearV6,clearV7,clearV11,land,read,end,hold,reverse} wire.{print,long,divide,sweep,number,run,mill,more} beam.{run,mill,more,number} keySpring.{run,mill,more} plateSpring.{mill,entry}
supervisor: {bar,barSpring}.{hold,reverse} {feeler,feelSpring}.{run,mill} sector homeDisc yoke.{long,divide,sweep} deck deckSpring deckClick clickSpring endHook
print: type.{0-16} point anvil line carriage spring.{0,1} platen ratchet pawl pawlSpring detent detentSpring paper cloth {roll,spool,cord}.{paper,cloth}
command: {rail,line,spring,return}.{signs,compare,write,pick,subtract,test,count,shift,guardP,guardQ,zero,I,J,P,Q,operand,second,divisor,width,up,top,down}
count: {cam,tappet,spring,step,clear,wheel,pawl,pawlSpring,click,clickSpring,returnSpring,riser}.{decade,row,place} back.{step,clear}.{decade,row,place} cord.{decade,row} cord.place.{0-3} cord.comb.{J,Q,scan} wire.{down,top,signs,divisor,digit,compare,order,I,width} {pin,feeler,feelerSpring}.{end,I,width} wireSpring.{I,width} comb.{drum,cord,spring} stopSpring.{decade,row} stopSpring.place.{0-3} stopSpring.comb.{J,Q,scan} buffer.{compare,divisor} rocker.{row,place} finger fingerSpring
backing: judgeBar landBar rocker runClick latch latchClick latchLever wedge haltBar sweepBar lifter valve reverseLine line.{exit,back,landF,landB,sweep,limit,stop,home,latch,trip,pawls} nose.{exit,back,landF,landB,sweep,limit,stop} pin.{exit,back,home}
address: feeler.{0-5} line.{0-5} line.{tens,units} {bar,barSpring}.{code.0,code.1,code.2,code.3,code.4,index,turns,tens,units}
operation: {pin,spring}.{0-9} link.{0-7} drive detent withdrawal guide prism latch return release reset guides keeper {wing,key,output}.{0-3}
{selector,rod}: {V} {I,J,P,upper,A,Q}
catchRail: {V} {I,J,A}
{clutch,fork,groove}: {{V},I,J,A,Q}.{0-16} P.{0-31}
{catch,zeroPin}: {{V},I,J,A}.{0-16}
{bridge,shoe,drawbar}: {0-16}
: crosshead drivePinion homeJaw returnDrive
barrel: retainer bail bank.{0-1} scale datum crossSlide trunnion inputPin pickup beam crosshead slide.{0-15} fence.{0-2}.{0-28}
barrel: shaft drive comb keeper bolt index return key.{0-3} lug.{0-3} finger.{0-15} branch
barrel: takeoff journals camshaft selector plate roller spline spindle crown brake forkBox
barrel: {cam,knife,gate,spring}.{fork,comb,bolt,clutch}.{early,late} {yoke,cable,receiver}.{fork,comb,bolt,clutch} step.{fork,comb}
barrel: {press,tap}{0-1}.{cam,knife,spacer} {press,tap}.{crosshead,cable,return} hinge tappet fenceSpring clutchBeam clutchYoke
barrel: bankPull.{0-1} forkRing.{0-3} outletReturn.{0-3} trayLink clampLink bailLink gate datumLine shoeLine differential pitchSleeve
barrel: {profile,stylus,winder,bias,line,rack,spur0,spur1,spur2}.{tray,clamp,lift,ordinary,conditional}
barrel: gauge.{0-3} signal.{0-3} reference search gaugeReturn selectedLine zeroBuffer gaugeBuffer.{0-3} reel.{origin,selected,zero}
barrel: {datum,shoe}.{sun0,sun1,planet0,planet1,carrier,change0,change1} distributor keyGauge entryPin.{0-3}
barrel: {socket,rocker,slider,pilot}.{entry,advance,counter,decade,width,guard,minus,sign,order,service}
barrel: lock{0-1}.{cam,knife,spacer,crosshead,lever,line,rocker,return,driver,bail} lock{0-1}.{blade,spring,leaf}.{0-1}
barrel: proofBar.{0-1} proofBeam tongueLine tongue tongueSpring
train: shaft bearing capA capP bellA bellP pointer fence {sense,receiver}{A,P} dog valve seat valveSpring rim tripPin pinGuide pinSpring keeperReturn
train: {cam,shoe,gate,line,return,buffer}.{I,J,P,upper,Q,V6,V7,V11,width,quotient,keeperA,keeperP} {cam,shoe,line,return,buffer}.close
train: {cam,shoe,return}.feel feelBail {feeler,feelSpring,limitKey,limitLine,limitSpring}.{width,quotient}
heads: takeoff shaft bearings scan bail.{left,right} pin brake centering
heads: carrier.{J,Q} rod.{J,Q}.{0-1} pawl.{J,Q} {drum,cord,detent}.{J,Q,scan0,scan1,scan2,scan3}
spacers: {cam,lever,plate,bailSpring}.{early,late,probes,bolts}
spacers: {rail,railSpring}.{compare,finished,testJ,releaseJ,countJ,testQ,countQ,Isource,Jsource,Adraw,Areturn,Pdraw,Preturn,signs,zero,guardP,guardQ,round,minus}
spacers: {cam,finger,plunger,spring}.{index.0,index.1,index.2,index.3,home.0,home.1,home.2,home.3,read.left,read.right,beamLock,withdraw,centre}
spacers: {cam,finger,plunger,spring}.{J,Q}.{index,touch.0,touch.1,trip,countUnlock,countRetract,countPark} {cam,finger,plunger,spring}.J.{park,unlock,retract}
spacers: {cam,finger,plunger,spring}.{I,J,P,Q,A}.{approach,capture,unclamp,erase} {cam,finger,plunger,spring}.{round,minus}
spacers: {cam,finger,plunger,spring}.{I.source,J.source,J.draw,A.draw,A.return,P.draw,P.return,Q.return}
rear: flex shaft journals {lift,brake}.{I,J,P,Q,A} pawl.{I,J,P,Q} spring.{I,J,P,Q}.0 spring.A.{0-15}
finish: drive clamp return signs I J P Q difference reverse zero zero.{0-15} minus round stop
output: I J shuttle beam pivot fork direct reverse {guard,line}.{P,Q} selector bar toe.{0-15} signLine
output: zeroReturn zeroLine veto {round,minus}{Trip,Core,Lug}
counter: head zero nine clamp return bolt dog Q.{0-16}
compare: drive left right pivot pin clamp return trip zero {0-3}.{0-15}
keys: blade.{compare,test,J,count,Q,subtract,I,write,operand,signs,zero,guardP,guardQ,draw,parity,release,home}
keys: {beam,spring}.{draw,parity,release,pack,port} spring.home arm.{second,divisor,I,subtract,shift} wire.{opposed,less,digit,home,pack,port}
route: pack fork bank shuttle left right index datum sign reverser balance dog port.{I,J} line.{I,J,P,Q,A,upper}
drive: input fork collar index pickup shuttle I J
control: shaft {cam,follower,link}.{clutch,bolt,index,gate,seat,blade,draw,clamp,bail,lock}
{cable,spring,tensioner,adjuster}: {clutch,bolt,index,gate,seat,blade,draw,clamp,bail,lock}
pulley: {clutch,bolt,gate,draw,clamp,bail}.{0-5} {index,seat,blade}.{0-4} lock.{0-6} blade.{I,J}.0
decade: clutch bolt shaft pinion rack carrier bail lock zero counter shoe.{0-31} key.{0-15}
buffer: {seat,blade}.{I,J}
pickup: gate clamp {stud,dog,fan,tongue,pushrod}.{0-15}
mill: upperDrive {upperRack,upperBar,upperShoe}.{0-15} lift bail relay {probe,pin,warning,wire,key,sector,bridge}.A.{0-15} {probe,pin,warning,wire,key,sector,bridge}.P.{0-31}
limit: P A cap keeper trip wire width quotient
reset: P upper Q {blade,pin}.P.{0-31} blade.Q.{0-16}
`
// Faults which add an obstruction instead of taking a part away.
const jams=`
number: {stuck,block}.{0-182} withdraw
variable: {stuck,block}.{0-119} withdraw
operation: {stuck,block}.{0-9} withdraw
`
function expand(text){
  // Resolve the innermost braces first, so a list may contain {V}.
  const m=text.match(/\{([^{}]*)\}/)
  if(!m)return [text]
  const range=m[1].match(/^(\d+)-(\d+)$/)
  const list=m[1]==='V'?columns.map(id=>'V'+id):range?
    Array.from({length:range[2]-range[1]+1},(_,i)=>i+Number(range[1])):m[1].split(',')
  const [head,tail]=[text.slice(0,m.index),text.slice(m.index+m[0].length)]
  if(head.includes('{')&&head.lastIndexOf('{')>head.lastIndexOf('}'))return expand(head+list.join()+tail)
  return list.flatMap(v=>expand(head+v+tail))
}
const read=text=>new Set(text.trim().split('\n').flatMap(line=>{
  const [group,list]=line.split(/: /)
  return list.split(' ').flatMap(name=>expand(group.replace(/:$/,'')?group+'.'+name:name))
}))
export const parts=read(patterns)
// Only the studs which the pattern calls for are fitted.
for(const [id,bits] of studs.entries())for(let i=0;i<16;i++)if(bits&(1<<i))parts.add('barrel.stud.'+id+'.'+i)
flats.forEach((f,i)=>f.rails.forEach(r=>parts.add('supervisor.stud.'+i+'.'+r)))
lugs.forEach((list,id)=>list.forEach(r=>parts.add('command.lug.'+id+'.'+r)))
export const obstructions=read(jams)
export function checkNames(names){
  if(names===undefined)return
  if(!Array.isArray(names))throw TypeError('List the parts to remove')
  for(const id of names)if(!parts.has(id)&&!obstructions.has(id))throw RangeError('Unknown part '+id)
}
