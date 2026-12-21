// Export the most recent complete run without rebuilding the model.
import {readFileSync,writeFileSync} from 'node:fs'

const run=JSON.parse(readFileSync('test-results/assembly.json','utf8'))
if(!run.complete||run.issues.length)throw Error('Run a clean assembly audit before exporting the inventory.')
const rows=[['Configuration','Mesh ID','Driven by','Three.js geometry','Home X mm','Home Y mm','Home Z mm','Observed motion or reason parked']]
for(const [configuration,parts] of Object.entries(run.inventory)){
  for(const part of parts){
    const status=part.body==='frame'?'Fixed obstacle':part.moved?'Travel or deformation measured':part.reason
    if(!status)throw Error('Missing coverage for '+part.id)
    rows.push([configuration,part.id,part.body,part.shape,...part.origin.split(','),status])
  }
}
const csv=rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n')
writeFileSync('test-results/assembly.csv',csv+'\r\n')
console.log(rows.length-1,'mesh records exported')
