// Finds the length of a programme without holding up the page. A worker turns
// a second machine through the whole deck. Decks which have been run already
// are remembered.
const known=new Map(),kept=6
let worker=null

const merge=(m,points)=>{
  // Card boundaries stay in the order of the run, whoever found them.
  const all=new Map(m.checkpoints)
  for(const [cycle,p] of points)all.set(cycle,p)
  m.checkpoints=new Map([...all].sort(([a],[b])=>a-b))
}
// `heard` gets the turns measured so far, in degrees, and whether that is all.
export function runAhead(m,heard){
  worker?.terminate();worker=null
  const key=JSON.stringify(m.config),before=known.get(key)
  if(before){merge(m,before.points);heard(before.position,true);return}
  const points=[]
  const mine=worker=new Worker(new URL('./ahead-worker.js',import.meta.url),{type:'module'})
  const alone=()=>{
    // Without a worker, run the programme here and return to the start.
    mine.terminate()
    if(worker!==mine)return
    worker=null
    const at=m.position
    try{m.run()}catch(e){if(!m.fault)throw e}
    const end=m.position
    m.seek(at);heard(end,true)
  }
  mine.onerror=alone
  mine.onmessage=({data})=>{
    if(worker!==mine)return
    if(data.problem){alone();return}
    points.push(...data.points);merge(m,data.points)
    if(data.ended){
      mine.terminate();worker=null
      known.set(key,{points,position:data.position})
      if(known.size>kept)known.delete(known.keys().next().value)
    }
    heard(data.position,data.ended)
  }
  mine.postMessage(m.config)
}
