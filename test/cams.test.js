import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cuts,camRim,rad,follower,feel,sweepTrip,spring} from '../core/cams.js'
import {tooth} from '../core/kinematics.js'
import {audit,MechanicalFault} from '../core/assembly.js'
import {layout,Bench,crossing} from '../core/bench.js'
import {Machine} from '../core/machine.js'

const config={left:'099999',op:'+',right:'1'}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)

test('the lower flange trips at 9½ from either side and the zero follower trips at zero',()=>{
  for(let i=0;i<10;i++){
    assert.equal(feel(i*tooth).atStop,i===0)
    assert.ok(feel((i+.5)*tooth).stroke<1e-8)
    assert.equal(sweepTrip((i+.5)*tooth,(i+1.5)*tooth).atStop,i===9)
    assert.equal(sweepTrip((i+.5)*tooth,(i-.5)*tooth).atStop,i===0)
  }
  for(const [left,op] of [['099999','+'],['100000','-']]){
    const b=new Bench({left,op,right:'1'})
    const first=crossing(Math.PI)
    assert.ok(!b.solve(first-.01).rows[0].warningSet)
    assert.ok(b.solve(first).rows[0].warningSet)
    assert.ok(b.solve(first+1).rows[0].warningSet)
    assert.ok(!b.solve(360).rows[0].warningSet)
  }
})

// Independent nearest-edge sweep on the same polygon as the Three solid.
// Only local edges can touch: even the largest roller at the smallest
// pitch radius subtends < 2.3 degrees. Include the normal offset too.
test('all cut profiles clear their roller within one micron including between rim vertices',()=>{
  const tracks=[...cuts(false,false),...cuts(true,true).filter(c=>['bail','input'].includes(c.name))]
  for(const c of tracks){
    const rim=camRim(c)
    for(let n=0;n<7200;n++){
      const angle=n/20
      const f=follower(c,angle)
      const x=f.centre*Math.cos(angle*rad),y=-f.centre*Math.sin(angle*rad)
      const cos=Math.cos(angle*rad),sin=Math.sin(angle*rad)
      let nearest=Infinity
      const index=Math.floor(n/2)+rim.length
      for(let j=index-42;j<=index+42;j++){
        const [a,b]=rim[j%rim.length], [u,v]=rim[(j+1)%rim.length]
        // Verify the crosshead and pushrod as well as the round roller.
        // Bound the edge, not just its endpoints, in the follower frame.
        const y1=a*sin+b*cos,y2=u*sin+v*cos
        if(Math.min(y1,y2)<=.6&&Math.max(y1,y2)>=-.6)
          assert.ok(Math.max(a*cos-b*sin,u*cos-v*sin)<f.centre+1.25,'cam fouls crosshead')
        const dx=u-a,dy=v-b
        const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)))
        nearest=Math.min(nearest,(x-a-t*dx)**2+(y-b-t*dy)**2)
      }
      const gap=Math.sqrt(nearest)-c.roller
      assert.ok(gap>=0&&gap<.001,c.name+' at '+angle+' gap '+gap)
      assert.ok(f.preload.force>0&&f.preload.clearance>0)
    }
  }
})

test('the fixed ledge retains the keys while the rods drop and the selector returns',()=>{
  const bench=new Bench(config)
  const sensed=bench.solve(240),latched=bench.solve(265),reset=bench.solve(330)
  for(let i=1;i<=5;i++){
    close(sensed.rows[i].plunger,2)
    close(latched.rows[i].plunger,0)
    close(latched.rows[i].keyLift,2)
    close(latched.rows[i].returnSpring.length,5)
    close(reset.rows[i].keyLift,0)
    close(reset.rows[i].returnSpring.length,10)
  }
  close(latched.inspection.reserve,1.7)
  assert.equal(latched.rows[0].carry,0)
})

test('a disconnected actuator cannot silently finish a stroke',()=>{
  for(const id of ['inputCam','outputRoller','liftSpring','selectorRod','bailCam','insertCam','releaseRod',
    'warningCatch.0','tripPin.0','probe.1','tripSpring.0','dropRail.0','key.1','ledge.1','return.1','bridge.1']){
    const m=new Machine({...config,mode:'carry',remove:[id]})
    assert.throws(()=>m.run(),e=>e instanceof MechanicalFault&&e.part===id,id)
    assert.ok(!m.done&&!m.trace.length)
  }
})

test('shaft, roller, belt, actuator load and both spring limits are independently checked',()=>{
  const b=new Bench(config)
  const disturb=(change,match)=>{
    const f=b.solve(255)
    change(f.control)
    assert.throws(()=>audit(layout,f),match)
  }
  disturb(c=>c.beltTravel+=.05,/belt.*shaft/)
  disturb(c=>c.cams.lift.centre+=.03,/liftCam.*liftRoller/)
  disturb(c=>c.cams.output.z=c.cams.input.z,/inputCam.*outputCam/)
  disturb(c=>c.cams.selector.preload.force=1,/insufficient static preload/)
  disturb(c=>c.cams.input.z=44.9,/inputCam.*belt/)
  assert.throws(()=>spring('trial',0,10,3,3,1),/coil bind/)
  assert.throws(()=>spring('trial',0,10,3,10,1),/lost preload/)
})
