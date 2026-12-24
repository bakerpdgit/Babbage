// Run one installed sweep and leave its report in test-results/.
//   node scripts/sweep.js <name> [degrees between samples]
// The default 0.5° is the recorded coverage. Coarser development sweeps
// keep every event angle and write to test-results/coarse/ instead.
import {mkdirSync,writeFileSync} from 'node:fs'
import {freemem} from 'node:os'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'

export const sweeps={barrel:'Barrel',number:'Number',operation:'Operation',variable:'Variable',routing:'Routing',
  outputs:'Outputs',rear:'Rear',heads:'Heads',train:'Train',reset:'Reset',finish:'Finish',counter:'Counters',
  comparator:'Comparator',steam:'Steam',mill:'Mill',decade:'Decade',pickup:'Pickup','card-drive':'CardDrive',address:'Address',backing:'Backing',supervisor:'Supervisor',countdown:'Countdown',keys:'Keys',spacers:'Spacers',limits:'Limits',printer:'Printer'}
const load=async name=>{
  const audit=await import('../audit/'+name+'.js')
  return {audit:audit['audit'+sweeps[name]],merge:audit['merge'+sweeps[name]],shares:audit.shares??[...'+-*/'],room:audit.room??2**31}
}
// Independent shares of one sweep, such as the barrel's four entry keys.
const share=(name,step,only)=>new Promise((resolve,reject)=>{
  new Worker(new URL(import.meta.url),{workerData:{name,step,only}}).once('message',resolve).once('error',reject)
})
// Each share holds the whole engine, up to 1.5 GB. Start another only while
// a third of that would still be left over. An audit of a small region names
// the room it needs itself.
async function run(name,step){
  const {audit,merge,shares,room}=await load(name)
  if(!merge)return audit(step)
  const parts=Array(shares.length),running=new Set()
  for(const [i,part] of shares.entries()){
    while(running.size>=4||running.size&&freemem()<room)await Promise.race(running)
    const job=share(name,step,part).then(r=>{parts[i]=r;running.delete(job)})
    running.add(job)
  }
  await Promise.all(running)
  return merge(parts)
}

if(!isMainThread){
  const {audit}=await load(workerData.name)
  parentPort.postMessage(audit(workerData.step,workerData.only))
}else if(process.argv[1]?.endsWith('sweep.js')){
  const name=process.argv[2],step=Number(process.argv[3]??.5)
  if(!sweeps[name]||!(step>0))throw Error('Choose a sweep: '+Object.keys(sweeps).join(', '))
  const folder='test-results/'+(step>.5?'coarse/':'')
  mkdirSync(folder,{recursive:true})
  const save=report=>writeFileSync(folder+name+'.json',JSON.stringify(report,null,2)+'\n')
  try{
    const report={step,...await run(name,step),complete:true}
    save(report)
    console.log(report)
  }catch(e){
    save({step,complete:false,reason:e.message})
    throw e
  }
}
