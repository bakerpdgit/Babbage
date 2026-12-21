import {mkdirSync,writeFileSync} from 'node:fs'
import {fixture,inventory,inspect,verifyPose,verifyMates} from '../audit/transmission.js'
import {columns} from '../core/program.js'
import {readStops} from '../core/kinematics.js'
import {selectTransfer} from '../core/transmission.js'
import {pitch} from '../core/contact.js'

const {engine,m}=fixture()
const home=inventory(engine)
const report={...inspect(home),solids:home.length,groups:{},poses:0,rendered:0,routes:0,complete:false}
for(const p of home)report.groups[p.motion]=(report.groups[p.motion]??0)+1
mkdirSync('test-results',{recursive:true})
const fields=['id','motion','x','y','z','a','b','c','r','bore']
writeFileSync('test-results/transmission.csv',[fields,...home.map(p=>fields.map(f=>p[f]))].map(r=>r.join(',')).join('\n')+'\n')
const phaseSet=new Set([...readStops,15,45,195,352.5])
for(let i=0;i<=720;i++)phaseSet.add(i/2)
const phases=[...phaseSet].sort((a,b)=>a-b)
const render=new Set([0,15,45,60,120,180,195,225,255,285,315,330,352.5,360])
try{
  if(report.issues.length)throw Error(JSON.stringify(report.issues.slice(0,5)))
  verifyMates(home)
  for(const n of columns)for(const [from,axis] of [['V'+n,'I'],['V'+n,'J'],['A','V'+n]])for(const restore of [false,true]){
    const route=selectTransfer(from,axis,restore)
    const origin=Array.from({length:16},(_,i)=>(i+report.routes)%10)
    m.stroke={...m.stroke,from,axis,route,origin,restore,sign:report.routes%4<2?-1:1}
    report.routes++
    for(const phi of phases){
      m.phi=phi
      const t=m.view
      for(const row of t.rows){
        const x=row.dx
        if(Math.abs(x)>9*pitch+1e-8||Math.abs(row.slip)>9*pitch+1e-8||
          x<t.drive.jaws[0]+4.5+306-1e-8||x>t.drive.jaws[1]-4.5+306+1e-8)
          throw Error('Home stop or shoe interference')
        if(row.source<0||row.source>9||row.caught&&row.source!==0)
          throw Error('Pin beyond zero blade')
        if(phi===360&&(x||row.source!==(restore?row.stop:0)||row.forward!==row.stop))
          throw Error('Incomplete stroke')
      }
      report.poses++
      if(render.has(phi)){
        engine.update(m,true,'engine')
        verifyPose(home,inventory(engine),m)
        report.rendered++
      }
    }
  }
  report.complete=true
} catch(error){
  report.failure={from:m.stroke.from,to:m.stroke.axis,phi:m.phi,reason:error.message}
  throw error
} finally {
  writeFileSync('test-results/transmission.json',JSON.stringify(report,null,2)+'\n')
  console.log(report)
}
