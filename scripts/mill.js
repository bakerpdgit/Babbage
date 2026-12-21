import {mkdirSync,writeFileSync} from 'node:fs'
import {auditMill} from '../audit/mill.js'

mkdirSync('test-results',{recursive:true})
const step=Number(process.argv[2]??.5)
const path='test-results/mill.json'
try{
  const report={step,...auditMill(step),complete:true}
  writeFileSync(path,JSON.stringify(report,null,2)+'\n')
  console.log(report)
}catch(error){
  writeFileSync(path,JSON.stringify({step,complete:false,reason:error.message})+'\n')
  throw error
}
