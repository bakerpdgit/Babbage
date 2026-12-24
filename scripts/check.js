// Run only the checks a change needs, and record exactly what each covered.
//   node scripts/check.js quick barrel         tests for one mechanism and one Note G run
//   node scripts/check.js stage barrel         that mechanism, its neighbours, sweeps and frame rate
//   node scripts/check.js sweeps [groups]      installed-geometry sweeps only
//   node scripts/check.js full                 everything, from a frozen copy of the sources
//   node scripts/check.js failed               only the jobs whose last run failed
//   node scripts/check.js job browser smoke    named jobs, as listed by status
//   node scripts/check.js status               current, failed and out-of-date results
// Options: --sweeps adds coarse sweeps to quick, --jobs N, --dry lists the jobs,
// --frozen runs any level from a copy, so the sources can change meanwhile.
import {createHash} from 'node:crypto'
import {spawn,execFileSync} from 'node:child_process'
import {copyFileSync,existsSync,mkdirSync,openSync,closeSync,readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs'
import {availableParallelism,constants,freemem,setPriority} from 'node:os'
import {dirname,join,relative,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {sweeps} from './sweep.js'

const home=resolve(dirname(fileURLToPath(import.meta.url)),'..')
// Nearly every file imports core/machine.js, so imports cannot choose the
// relevant checks. These lists do; a new test or sweep must join one.
const groups={
  barrel:{near:['cards','readers'],tests:['barrel','barrel-drive','decoder','decoder-power','gearing','actuator','pitch-lock'],sweeps:['barrel'],scripts:['feasibility']},
  cards:{near:['barrel','store','readers'],tests:['variable','operation','number','card-drive','address','backing','supervisor','printer'],sweeps:['variable','operation','number','card-drive','address','backing','supervisor','printer']},
  mill:{near:['barrel','store'],tests:['mill','decade','pickup','rigging','finish','outputs','rear','routing','countdown','keys','spacers'],sweeps:['mill','decade','pickup','finish','outputs','rear','routing','countdown','keys','spacers']},
  store:{near:['cards','mill','drive'],tests:['transmission','transfer-drive','engine-clearance','reset'],sweeps:['reset'],scripts:['transmission']},
  readers:{near:['cards','barrel'],tests:['heads','comparator','counter','spacers'],sweeps:['heads','comparator','counter','spacers']},
  drive:{near:['store'],tests:['steam','train','limits','rear'],sweeps:['steam','train','limits','rear']},
  carriage:{near:[],tests:['bench-assembly','bench-drive','cams','carriage','gears','whole-assembly'],scripts:['audit','assembly']},
  core:{near:[],tests:['machine','snapshot','replay','sleeves','reference']},
  parts:{near:[],tests:['ablation'],scripts:['parts']},
  drawing:{near:[],tests:['drawing','picture','programmes','guides']}
}
const vite=join(home,'node_modules/vite/bin/vite.js')
const app=['index.html','main.js']
// Degrees between the samples of a coarse sweep. These three need finer steps than 30°.
const steps={mill:'15',printer:'5',steam:'10'}
function jobsFor(name,coarse){
  const {tests=[],sweeps:s=[],scripts=[]}=groups[name]
  return {
    tests:tests.map(t=>({id:'test:'+t,args:['--test','test/'+t+'.test.js'],entry:['test/'+t+'.test.js']})),
    sweeps:[...s.map(n=>({id:(coarse?'coarse:':'sweep:')+n,args:['scripts/sweep.js',n,coarse?steps[n]??'30':'.5'],
      entry:['scripts/sweep.js','audit/'+n+'.js'],weight:['barrel','card-drive','address','backing','supervisor','countdown','keys','spacers'].includes(n)?4:n==='printer'?3:1})),
    ...(coarse?[]:scripts.map(n=>({id:'script:'+n,args:['scripts/'+n+'.js'],entry:['scripts/'+n+'.js'],
      then:n==='assembly'?['scripts/inventory.js']:null})))]
  }
}
const golden=names=>({id:'golden:'+(names[0]??'all'),args:['scripts/golden.js',...names],entry:['scripts/golden.js']})
// Build the site, open it on the real graphics card and time the animation.
const smoke={id:'smoke',args:[vite,'build'],then:['scripts/smoke.mjs'],entry:['scripts/smoke.mjs',...app],alone:true}
const browser={id:'browser',args:['scripts/browser.mjs'],entry:['scripts/browser.mjs',...app],weight:3,alone:true}

const everyJob=()=>Object.keys(groups).flatMap(n=>{const j=jobsFor(n);return [...j.tests,...j.sweeps]}).concat(smoke,browser)
function plan(level,names){
  if(level==='job'){
    const known=everyJob(),wrong=names.filter(n=>!known.some(j=>j.id===n))
    if(!names.length||wrong.length)throw Error('Unknown job '+wrong.join(', ')+'. See: node scripts/check.js status')
    return known.filter(j=>names.includes(j.id))
  }
  if(level==='failed'){const past=readLedger();return everyJob().filter(j=>past[j.id]?.ok===false)}
  if(level==='full'||level==='sweeps'&&!names.length)names=Object.keys(groups)
  else if(!names.length)throw Error('Name a group: '+Object.keys(groups).join(', '))
  for(const n of names)if(!groups[n])throw Error('Unknown group '+n+'. Choose from: '+Object.keys(groups).join(', '))
  if(level==='quick'){
    const jobs=names.map(n=>jobsFor(n,true))
    return [golden(['published']),...jobs.flatMap(j=>j.tests),...(flags.has('--sweeps')?jobs.flatMap(j=>j.sweeps):[])]
  }
  if(level==='sweeps')return names.flatMap(n=>jobsFor(n).sweeps)
  if(level==='stage')names=[...new Set([...names,...names.flatMap(n=>groups[n].near),'core','drawing'])]
  const jobs=names.map(n=>jobsFor(n))
  return [...jobs.flatMap(j=>[...j.tests,...j.sweeps]),smoke,...(level==='full'?[browser]:[])]
}

// Hash the entry files, everything they import and the installed packages.
// Line endings are ignored so a git export and a Windows checkout agree.
const hashOf=text=>createHash('sha256').update(text).digest('hex').slice(0,12)
function closure(root,entry){
  const files=new Set(['package-lock.json']),queue=entry.map(f=>join(root,f))
  while(queue.length){
    const path=queue.pop(),id=relative(root,path).replaceAll('\\','/')
    if(files.has(id)||!statSync(path,{throwIfNoEntry:false})?.isFile())continue
    files.add(id)
    if(!/\.(m?js|html|css)$/.test(id))continue
    const text=readFileSync(path,'utf8')
    for(const [,a,b] of text.matchAll(/(?:from|import|new URL\(|import\()\s*['"](\.[^'"]+)['"]|(?:src|href)=["']\/?([^"':#]+)["']/g))
      queue.push(a?resolve(dirname(path),a):join(root,b))
  }
  return [...files].sort()
}
function fingerprint(root,job){
  return hashOf(closure(root,job.entry).filter(f=>existsSync(join(root,f)))
    .map(f=>f+'\n'+readFileSync(join(root,f),'latin1').replaceAll('\r\n','\n')).join('\n'))
}

const reports=join(home,'test-results'),ledgerFile=join(reports,'ledger.json')
const readLedger=()=>existsSync(ledgerFile)?JSON.parse(readFileSync(ledgerFile,'utf8')):{}
function note(id,entry){
  const ledger=readLedger()
  ledger[id]=entry
  writeFileSync(ledgerFile,JSON.stringify(ledger,Object.keys(ledger).sort().concat('hash','ok','seconds','at','reason'),1)+'\n')
}
function status(){
  const ledger=readLedger(),all=everyJob()
  const rows=all.map(job=>{
    const e=ledger[job.id]
    const state=!e?'never run':e.hash!==fingerprint(home,job)?'out of date':e.ok?'passed':'FAILED'
    return {id:job.id,state,seconds:e?.seconds??'',at:e?.at??''}
  })
  for(const r of rows)console.log(r.state.padEnd(12),r.id.padEnd(24),String(r.seconds).padStart(5),r.at)
  const count=s=>rows.filter(r=>r.state===s).length
  console.log(['passed','FAILED','out of date','never run'].map(s=>count(s)+' '+s).join(', '))
}

// Copy tracked and new files, so edits made meanwhile cannot reach the run.
function freeze(){
  const files=execFileSync('git',['ls-files','-co','--exclude-standard'],{cwd:home,encoding:'utf8'})
    .split('\n').filter(f=>f&&existsSync(join(home,f)))
  const name=hashOf(files.map(f=>f+hashOf(readFileSync(join(home,f)))).join())
  const root=join(reports,'frozen',name)
  for(const f of files){
    mkdirSync(dirname(join(root,f)),{recursive:true})
    copyFileSync(join(home,f),join(root,f))
  }
  return root
}

function start(job,root){
  const log=join(reports,'logs',job.id.replace(':','-')+'.log'),out=openSync(log,'w')
  const before=fingerprint(root,job),began=Date.now()
  const launch=args=>new Promise(done=>{
    const child=spawn(process.execPath,args,{cwd:root,stdio:['ignore',out,out]})
    // Leave the computer responsive while checks run.
    try{setPriority(child.pid,constants.priority.PRIORITY_BELOW_NORMAL)}catch{}
    child.on('error',e=>done({ok:false,reason:e.message}))
    child.on('exit',code=>done({ok:code===0,reason:code===0?undefined:'exit '+code}))
  })
  return launch(job.args).then(r=>r.ok&&job.then?launch(job.then):r).then(result=>{
    closeSync(out)
    if(fingerprint(root,job)!==before)result={ok:false,reason:'sources changed during the run'}
    const seconds=Math.round((Date.now()-began)/1000)
    note(job.id,{hash:before,...result,seconds,at:new Date().toISOString().slice(0,16)+'Z'})
    console.log(result.ok?'pass':'FAIL',job.id.padEnd(24),(seconds+' s').padStart(6),result.reason?result.reason+' — see '+relative(home,log):'')
    return result.ok
  })
}
async function run(jobs,root,limit){
  mkdirSync(join(reports,'logs'),{recursive:true})
  // Longest first, by the last recorded time. The browser runs by itself
  // because its waits are real time.
  const past=readLedger(),time=j=>past[j.id]?.seconds??60
  const queue=jobs.toSorted((a,b)=>!!a.alone-!!b.alone||time(b)-time(a))
  const running=new Set(),failed=[]
  let load=0
  while(queue.length||running.size){
    // Wait for a job to end when memory is short, whatever its weight.
    const room=!running.size||freemem()>2**31
    const i=room?queue.findIndex(j=>j.alone?!running.size:!load||load+(j.weight??1)<=limit):-1
    if(i>=0&&![...running].some(r=>r.job.alone)){
      const [job]=queue.splice(i,1),weight=Math.min(job.weight??1,limit),slot={job}
      load+=weight
      slot.done=start(job,root).then(ok=>{load-=weight;running.delete(slot);if(!ok)failed.push(job.id)})
      running.add(slot)
    }else await Promise.race([...running].map(r=>r.done))
  }
  return failed
}

const words=process.argv.slice(2),flags=new Set(words.filter(w=>w.startsWith('--')))
const jobsAt=words.indexOf('--jobs')
const limit=jobsAt<0?Math.max(2,Math.floor(availableParallelism()/2)):Number(words[jobsAt+1])
const [level,...names]=words.filter((w,i)=>!w.startsWith('--')&&(jobsAt<0||i!==jobsAt+1))
const listed=new Set(Object.values(groups).flatMap(g=>g.tests??[])),swept=new Set(Object.values(groups).flatMap(g=>g.sweeps??[]))
const missing=[...readdirSync(join(home,'test')).filter(f=>f.endsWith('.test.js')).map(f=>f.slice(0,-8)).filter(t=>!listed.has(t)),
  ...Object.keys(sweeps).filter(s=>!swept.has(s))]
if(missing.length)throw Error('Add to a group in scripts/check.js: '+missing.join(', '))
if(!(limit>=1))throw Error('--jobs needs a number')

if(level==='status')status()
else if(['quick','stage','sweeps','failed','job','full'].includes(level)){
  const jobs=plan(level,names)
  if(flags.has('--dry'))for(const j of jobs)console.log(j.id)
  else{
    const root=level==='full'||flags.has('--frozen')?freeze():home,began=Date.now()
    console.log(jobs.length+' jobs, '+limit+' at a time'+(root===home?'':', from '+relative(home,root)))
    const failed=await run(jobs,root,limit)
    if(root!==home&&existsSync(join(root,'test-results')))for(const f of readdirSync(join(root,'test-results')))
      if(/\.(json|csv|png)$/.test(f))copyFileSync(join(root,'test-results',f),join(reports,f))
    console.log(failed.length?'FAILED: '+failed.join(', '):'All '+jobs.length+' passed',Math.round((Date.now()-began)/1000)+' s')
    if(failed.length)process.exitCode=1
  }
}else{
  console.log('Use quick, stage, sweeps, failed, job, full or status. Groups: '+Object.keys(groups).join(', '))
  process.exitCode=1
}
