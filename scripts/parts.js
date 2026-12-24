// Remove every registered part in turn and publish the ledger.
//   node scripts/parts.js            all parts, about half an hour
//   node scripts/parts.js --sample   one of each kind
// Writes test-results/parts.json, and docs/parts.md after a complete run.
import {mkdirSync,writeFileSync} from 'node:fs'
import {availableParallelism} from 'node:os'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {Machine} from '../core/machine.js'
import {programmes,asked,remove,outcome,stopped} from '../audit/ablation.js'

const kind=id=>id.replace(/\d+/g,'#')
if(!isMainThread){
  const {task,config,points,results}=workerData
  const near=cycle=>points.findLast(p=>p.cycle<=Math.max(0,cycle-1))
  const resume=p=>p.start?null:p
  parentPort.on('message',job=>{
    if(!job){parentPort.close();return}
    if(task==='ask'){
      parentPort.postMessage([...asked(config,resume(points[job.i]),points[job.i+1]?.cycle)])
      return
    }
    const [id,cycle]=job.part,m=new Machine(config)
    m.reset(resume(near(cycle)))
    const last=Math.max(0,cycle-1)
    while(m.cycle<last)m.step('cycle')
    parentPort.postMessage(remove(m,id,cycle,job.limit,results))
  })
}else await main()

function pool(task,{config,points,results:right},jobs){
  const width=Math.min(jobs.length,Math.max(1,Math.min(6,availableParallelism()-2)))
  const results=Array(jobs.length)
  let next=0
  return Promise.all(Array.from({length:width},()=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{task,config,points,results:right}})
    let i
    const send=()=>{
      if(next>=jobs.length){w.postMessage(null);resolve();return}
      i=next++;w.postMessage(jobs[i])
    }
    w.on('message',r=>{results[i]=r;send()})
    w.on('error',e=>reject(Error('Trial '+JSON.stringify(jobs[i])+': '+e.message,{cause:e})))
    send()
  }))).then(()=>results)
}
async function main(){
  const sample=process.argv.includes('--sample'),started=Date.now()
  const {parts,obstructions}=await import('../core/parts.js')
  // A part which one programme does not miss is tried again in the next.
  const found=new Map(),results=new Map(),only=process.argv.find(a=>a.startsWith('--only='))?.slice(7).split(',')
  const clock=()=>((Date.now()-started)/1000).toFixed(0)+' s',runs=[]
  const keep=(run,list)=>{for(const r of list){
    if(r.effect==='silent'&&r.done&&r.trace?.length&&r.trace.join()!==run.reference)Object.assign(r,{effect:'acts',why:'Wrong result'})
    // Turning longer than it should is a fault as well.
    if(r.effect==='silent'&&run.ends&&r.done&&r.cycle!==run.turns)Object.assign(r,{effect:'acts',why:'Wrong number of turns'})
    delete r.trace
    if(r.effect!=='silent')found.set(r.id,run.programme)
    results.set(r.id,{...r,programme:run.programme})
  }}
  // First the 300 turns after a part is first needed, in every programme.
  for(const [programme,config] of Object.entries(programmes)){
    const m=new Machine(config)
    try{m.run()}catch(e){if(!stopped(e,config))throw e}
    const points=[{cycle:0,start:true},...m.checkpoints.values()]
    const run={programme,config,points,results:m.trace.map(r=>r.result),reference:outcome(m).join(),turns:m.cycle,ends:m.done,open:[]};runs.push(run)
    const lists=await pool('ask',run,points.map((_,i)=>({i})))
    const first=new Map()
    for(const list of lists)for(const [id,cycle] of list)if(!first.has(id)&&(!only||only.includes(id)))first.set(id,cycle)
    const alien=[...first.keys()].filter(id=>!parts.has(id)&&!obstructions.has(id))
    if(alien.length)throw Error('Unregistered parts: '+alien.join(', '))
    let jobs=[...first].filter(([id])=>parts.has(id)&&!found.has(id))
    if(sample){
      const seen=new Set()
      jobs=jobs.filter(([id])=>!seen.has(kind(id))&&seen.add(kind(id)))
    }
    const quick=await pool('remove',run,jobs.map(part=>({part,limit:part[1]+300})))
    keep(run,quick)
    run.open=jobs.filter((_,i)=>quick[i].effect==='silent'&&!quick[i].done)
    console.log(programme,jobs.length+' parts',run.open.length+' unnoticed so far',clock())
  }
  // Then whole programmes, the short ones first, for the parts which nothing
  // has missed yet. A run which goes on for twice its length never ends.
  for(const run of runs.sort((a,b)=>a.turns-b.turns)){
    const open=run.open.filter(([id])=>!found.has(id))
    const slow=await pool('remove',run,open.map(part=>({part,limit:2*run.turns+300})))
    for(const r of slow)if(r.effect==='silent'&&!r.done)Object.assign(r,{effect:'acts',why:'The programme never ends'})
    keep(run,slow)
    console.log(run.programme+' to its end',open.length+' parts',slow.filter(r=>r.effect==='silent').length+' unnoticed',clock())
  }
  const idle=[...parts].filter(id=>!results.has(id)),all=[...results.values()]
  const report={complete:!sample&&!only,parts:parts.size,tried:all.length,
    acts:all.filter(r=>r.effect==='acts').length,named:all.filter(r=>r.effect==='named').length,
    silent:all.filter(r=>r.effect==='silent').map(r=>r.id),idle,results:all}
  mkdirSync('test-results',{recursive:true})
  writeFileSync('test-results/parts'+(only?'-only':sample?'-sample':'')+'.json',JSON.stringify(report)+'\n')
  console.log({...report,results:undefined,silent:[...new Set(report.silent.map(kind))].join(' '),idle:idle.length+(only?'':' · '+[...new Set(idle.map(kind))].join(' '))})
  if(report.complete){
    const {ledger}=await import('../audit/ledger.js')
    writeFileSync('docs/parts.md',await ledger(report))
  }
}
