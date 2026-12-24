import {review} from '../audit/feasibility.js'
import {mkdirSync,writeFileSync} from 'node:fs'
const report=review(Number(process.argv[2]??1))
mkdirSync('test-results',{recursive:true})
writeFileSync('test-results/feasibility.json',JSON.stringify(report,null,2)+'\n')
console.table(report.strokes)
console.table(report.winders)
console.table(report.slides)
console.table(report.approaches.flatMap(({id,fastest,hardest})=>[{id,case:'fastest',...fastest},{id,case:'hardest stop',...hardest}]))
console.log(report.pressureDegrees)
