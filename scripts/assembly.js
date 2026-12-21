import {mkdirSync,writeFileSync} from 'node:fs'
import {Bench} from '../core/bench.js'
import {sweep} from '../audit/sweep.js'
import {resolve} from '../audit/contacts.js'
import {gap} from '../audit/scene.js'
import assert from 'node:assert/strict'

// Run from the repository root. Every moving-vs-fixed and relative-motion
// pair goes through the sweep. Leave a traceable inventory even on failure.
const step=Number(process.argv[2]??.5)
const jobs=[
  ['099999','+','000001'],['100000','-','000001'],
  ['009090','+','001010'],['123456','+','234321'],
  ['000000','+','999999'],['999999','-','999999'],
  ['099999','+','111111'],['600000','-','111111'],
  ['999999','+','000001'],['000000','-','000001'],
  ['900000','+','100000'],['000000','-','100000']
]
const report={step,runs:[],inventory:{},issues:[],complete:false}
const paths=new Map()
mkdirSync('test-results',{recursive:true})
const write=()=>writeFileSync('test-results/assembly.json',JSON.stringify(report,null,2)+'\n')
try{
  for(const [left,op,right] of jobs)for(const restore of [false,true]){
    const expected=Number(left)+(op==='+'?1:-1)*Number(right)
    const limit=expected>999999?'overflow':expected<0?'underflow':null
    const config={left,op,right,restore}
    const mode=op==='+'?'add':'subtract'
    let frame
    const stats={...config,limit,poses:0,contacts:0,teeth:0,profile:0,follower:0,linked:0,overlap:0,unresolved:0}
    const parts=sweep(config,{
      step,until:limit?315-.00005:360,
      observe(solids,f){
        frame=f
        stats.poses++
        stats.contacts+=f.inspection.contacts
      },
      visit(a,b,from,to,f,A,B,a0,b0){
        const method=resolve(a,b,f,a0,b0)
        stats[method]++
        if(method!=='overlap'&&method!=='unresolved')return
        const id=[mode,a.id,b.id,method].join('/')
        if(!paths.has(id)){
          const issue={...config,from,to,method,a:a.id,b:b.id,firstGap:gap(a0,b0),lastGap:gap(a,b),sweptGap:gap(A,B)}
          paths.set(id,issue);report.issues.push(issue)
          if(paths.size<10)console.error(issue)
        }
      }
    })
    if(limit){
      assert.equal(frame.phi,314.9999)
      assert.throws(()=>new Bench(config).solve(315),e=>e.kind==='limit'&&e.message.includes(limit))
    }else{
      assert.equal(frame.phi,360)
      const read=key=>frame.rows.map(r=>r[key]).reverse().join('')
      assert.equal(read('outputDigit'),String(expected).padStart(6,'0'))
      assert.equal(read('inputDigit'),restore?right:'000000')
      assert.ok(frame.rows.every(r=>r.locked&&!r.latched&&!r.travel&&!r.carry))
    }
    const inventory=report.inventory[mode]??=[]
    for(const s of parts){
      const entry=inventory[s.index]??={id:s.id,body:s.body,shape:s.shape,origin:s.origin,moved:false}
      assert.equal(entry.id,s.id)
      assert.equal(entry.body,s.body)
      entry.moved||=!!s.moved
    }
    report.runs.push(stats)
    console.log(left,op,right,restore?'restore':'clear',stats.poses+' poses',stats.overlap+' overlaps',stats.unresolved+' unresolved',limit??'')
  }
  for(const [mode,parts] of Object.entries(report.inventory)){
    const moving=parts.filter(s=>s.body!=='frame')
    const parked=moving.filter(s=>!s.moved)
    for(const s of parked){
      if(s.body==='belt')s.reason='Belt circulates on a fixed path'
      else if(s.id.startsWith('trunnion.0#'))s.reason='Concentric journal on the units sector'
      else if(['key.0','return.0','carrier.0'].includes(s.body))s.reason='No incoming carry below the units deck'
      else throw new Error('Unexercised part '+s.id)
    }
    console.log(mode,parts.length,'meshes,',moving.length,'assigned to moving bodies,',parked.length,'stationary envelopes')
    console.log([...new Set(parked.map(s=>s.body))].join(' '))
  }
  report.complete=true
}finally{
  write()
}
if(report.issues.length)throw Error(report.issues.length+' open pairs. See test-results/assembly.json.')
