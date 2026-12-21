// [CONCEIVED] Independent transform checks for the selector installed
// between the two Mill racks. All contacts below use rendered dimensions.
import {fixture,inventory} from './transmission.js'
import {candidates,gap} from './scene.js'
import {setStroke} from './mill.js'
import {shiftFrame,shiftStops} from '../core/decade.js'
import {millStops} from '../core/mill.js'
import {pitch,rackPreload,tooth} from '../core/contact.js'

const eps=.00005
function near(a,b,id){
  if(!(Math.abs(a-b)<eps))throw Error(id+' expected '+b+', got '+a)
}

// In the common Z interval the vertical separation of two rigid sheared
// webs is affine. It must keep the same sign and clear both thicknesses.
export function separate(a,b){
  const lo=Math.max(a.z-a.c,b.z-b.c),hi=Math.min(a.z+a.c,b.z+b.c)
  const y=(p,z)=>p.y+(p.shear??0)*(z-p.z)/(2*p.c)
  const h=p=>p.b-Math.abs(p.shear??0)/2
  const limit=h(a)+h(b)-eps
  const x=y(a,lo)-y(b,lo),u=y(a,hi)-y(b,hi)
  return Math.min(x,u)>=limit||Math.max(x,u)<=-limit
}

export function inspectDecade(parts,t,report){
  const groups=new Map(),zone=[]
  for(const p of parts){
    if(p.motion==='decade'||p.z+p.c>=39&&p.z-p.c<=88&&p.x+p.a>=-100&&p.x-p.a<=71){
      zone.push(p)
      if(!groups.has(p.name))groups.set(p.name,[])
      groups.get(p.name).push(p)
    }
  }
  const at=(name,i=0)=>groups.get('Decade '+name)[i]
  const rack=at('lift rack'),lift=rack.y-84
  near(lift,t.offset*8,rack.id)
  const plate=at('driver'),driven=at('driven plate')
  near(plate.z-plate.c-driven.z-driven.c,1-(t.selector?.clutch??0),plate.id)
  for(let i=0;i<2;i++){
    const p=at('pinion',i)
    near(rack.x-p.x,11.25,p.id)
    if(rack.b-Math.abs(rack.y-p.y)<12)throw Error('Lift rack uncovered')
    const phase=p.angle-tooth/2-(2*i-1)*rackPreload-(rack.y-p.y)/10
    near(Math.sin(phase),0,p.id)
    near(Math.cos(phase),1,p.id)
    near(p.bore,at('spindle').r,p.id)
    near(p.z-rack.z,(2*i-1)*.76,p.id)
    report.mesh++
  }
  const bolt=at('bolt')
  near(bolt.x-bolt.a,-12+(t.selector?.withdrawn??0),bolt.id)
  if(bolt.x-bolt.a< -8){
    const n=16-Math.round(lift/8)
    near(bolt.y-bolt.b,at('index teeth',n).y+2.5,bolt.id)
    near(bolt.y+bolt.b,at('index teeth',n+1).y-2.5,bolt.id)
  }
  const bail=at('return bail')
  near(bail.x+bail.a,4+(t.bank?.bail??60),bail.id)
  for(let i=0;i<16;i++){
    const k=at('keys',i)
    near(k.y,14+8*i+lift,k.id)
    near(k.x+k.a,4+(t.bank?.keys[i]??0),k.id)
  }
  for(let i=0;i<32;i++){
    const shoe=at('shoes',i),web=at('fans',i),heel=at('heels',i),rod=at('stop rods',i)
    const upper=i>=16,side=upper?1:-1
    const rail=groups.get((upper?'Product':'Mill')+' rack '+i%16)[0]
    const face=shoe.x-shoe.a
    near(face,4+(t.bank?.limits[i]??60),shoe.id)
    near(shoe.y,14+8*i,shoe.id)
    near(web.x,shoe.x,web.id)
    near(heel.x,web.x,heel.id)
    near(rod.x+rod.a,heel.x+heel.a,rod.id)
    near(web.y-side*web.shear/2,shoe.y,web.id)
    near(web.y+side*web.shear/2,heel.y,web.id)
    near(heel.y,rod.y,heel.id)
    near(rod.y,rail.y,rod.id)
    near(side*(web.z-shoe.z),shoe.c+web.c,web.id)
    near(side*(heel.z-web.z),web.c+heel.c,heel.id)
    near(side*(rod.z-heel.z),heel.c+rod.c,rod.id)
    const clearance=rod.x-rod.a-rail.x-rail.a
    if(clearance< -eps)throw Error('Rack beyond '+rod.id)
    if(t.bank?.lock===1){
      const k=i-Math.round(lift/8)
      const rest=k>=0&&k<16?at('keys',k):at('zero rail')
      near(face,rest.x+rest.a,shoe.id)
      const tooth=at('lock teeth',10*i+Math.round((face-4)/pitch))
      near(tooth.x-tooth.a,shoe.x+shoe.a,tooth.id)
      near(tooth.y,shoe.y,tooth.id)
      if(t.rows[i]?.stopped&&t.drive.forward){
        near(clearance,0,rod.id)
        report.contacts++
      }
      report.locked++
    }
  }
  candidates(zone,(a,b)=>{
    if(a.motion!=='decade'&&b.motion!=='decade'||gap(a,b)>=-eps)return
    if((a.shear||b.shear)&&separate(a,b))return
    if(a.name==='Decade lift rack'&&b.name==='Decade pinion')return
    throw Error(a.id+' / '+b.id+' at '+t.phi+'° gap '+gap(a,b))
  })
  report.poses++
}

export function auditDecade(step=.5){
  if(!Number.isFinite(step)||step<=0||step>30)throw RangeError('Invalid audit step')
  const {engine,m}=fixture()
  const report={step,poses:0,mesh:0,contacts:0,locked:0,positions:0,routes:0,samples:0}
  const phases=stops=>{
    const angles=new Set(stops)
    for(let i=0;i<360;i+=step)angles.add(i)
    return [...angles].sort((a,b)=>a-b)
  }
  const travel=phases(shiftStops),work=phases(millStops)
  function inspect(phi){
    m.phi=phi
    engine.update(m,true,'engine')
    inspectDecade(inventory(engine),m.view,report)
  }
  for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){
    const s={kind:'shift',axis:'P',direction:1,shift:j,lift:i*8,counts:Array(32).fill(0)}
    for(const phi of travel){
      const f=shiftFrame(s,phi)
      if(phi===360)near(f.lift,j*8,'target')
      if(f.lift<0||f.lift>128)throw Error('Lift beyond stops')
      report.samples++
    }
    report.routes++
    if(Math.abs(i-j)===16){
      m.lift=s.lift
      m.sequence=[s].values()
      m.next()
      for(const phi of travel)inspect(phi)
    }
  }
  for(let i=0;i<=16;i++){
    const subtract=i%2===1
    setStroke(m,subtract?'9'.repeat(32):'0','9876543210987654',subtract,'P',i)
    for(const phi of (i===0||i===7||i===16?work:millStops))inspect(phi)
    report.positions++
  }
  return report
}
