import { Machine,display10 } from '../core/machine.js'
const args=process.argv.slice(2)
const m=new Machine({bootstrap:args.includes('--bootstrap'),corrected:args.includes('--corrected'),negate:!args.includes('--literal')}).run()
for(const {n,number,expression,left,right,result,cycle} of m.trace)
  console.log('n='+n,String(number).padStart(2),expression.padEnd(25),left,right,'=>',result,'@',cycle)
console.log('V24',display10(m.axes.V24),m.cycle,'cycles')
