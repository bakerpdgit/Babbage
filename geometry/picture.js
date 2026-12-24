// Draw as finely as the graphics card can manage in time. A 60 Hz screen
// shows a 20 ms picture for one tick, then the next for two, and the eye sees
// the motion stumble. So every picture stays up for the same number of ticks.
// At 2 rev/s and above that is one tick, and the engine gives up smooth edges
// first and sharpness second to keep to it. At slow speeds the detail matters
// more. A picture may then stay up for two or three ticks before anything is
// given up. A still picture is always drawn at its best.
import * as T from 'three'

// Samples for each pixel, pixels for each point of the page, ticks for each picture.
const smooth=[[4,1,1],[2,1,1],[0,1,1],[0,.85,1],[0,.72,1],[0,.6,1]]
const slow=[[4,1,1],[4,1,2],[2,1,2],[0,1,2],[0,.85,2],[0,.72,2],[0,.6,2]]
const close=[[4,1,1],[4,1,2],[2,1,2],[4,1,3],[2,1,3],[0,1,3],[0,.8,3]]
export const best=smooth[0]
// Turns of the main shaft each second decide what matters more.
export const ladder=speed=>speed<=.5?close:speed<=1.25?slow:smooth
const ladders=[close,slow,smooth]

// Chooses a step of the ladder from the gaps between pictures. Each view and
// each ladder keeps its own.
export function pacer(){
  const views=new Map(),recent=[]
  let at,steps=smooth,view=null,seen=0,shown=0
  const fresh=step=>({step,pace:null,held:0,raised:-Infinity,wait:30000,until:0})
  // The shortest gap is one tick of the screen, unless every one is late.
  const tick=()=>Math.min(20.5,Math.max(16.7,Math.min(...recent)))
  return {
    get step(){return at?.step??0},
    get grade(){return steps[at?.step??0]},
    // A change of view, speed or size starts a new measurement. A new view
    // begins where the last one stood on the same ladder.
    look(name,again,speed=2){
      const next=ladder(speed),key=name+' '+ladders.indexOf(next)
      if(key===view&&!again)return
      const from=next===steps?at?.step??0:0
      view=key;steps=next;recent.length=0
      if(!views.has(key))views.set(key,fresh(from))
      at=views.get(key);at.pace=null;at.held=0
      if(again)at.until=0
    },
    // Asked at every tick of the screen: is it time for the next picture?
    due(now){
      const gap=now-seen
      seen=now
      if(gap>0&&gap<300){recent.push(gap);if(recent.length>90)recent.shift()}
      const ticks=steps[at?.step??0][2]
      if(ticks>1&&recent.length&&now-shown<(ticks-.4)*tick())return false
      shown=now
      return true
    },
    frame(dt,now){
      if(!(dt>0&&dt<300)||!recent.length)return
      const unit=tick(),ticks=steps[at.step][2],last=steps.length-1
      at.pace=at.pace===null?unit*(ticks+.07):at.pace+(dt-at.pace)*.05
      const late=at.pace>unit*(ticks+.1)&&at.step<last,spare=at.pace<unit*(ticks+.05)&&at.step>0&&now>=at.until
      at.held=late?Math.max(0,at.held)+1:spare?Math.min(0,at.held)-1:0
      if(at.held>24){
        // Leave some time before a finer picture is tried again, and twice as
        // long whenever such a try has failed.
        const failed=now-at.raised<15000
        at.until=now+(failed?at.wait:10000)
        if(failed)at.wait*=2
        at.step++
      }else if(at.held<-150){at.step--;at.raised=now}
      else return
      at.held=0;at.pace=null
    }
  }
}

export function picture(renderer){
  const sharpest=Math.min(2,devicePixelRatio),size=new T.Vector2()
  const copy=new T.ShaderMaterial({uniforms:{seen:{value:null}},depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false,
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform sampler2D seen;varying vec2 at;void main(){gl_FragColor=texture2D(seen,at);}'})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),copy),flat=new T.Camera()
  quad.frustumCulled=false
  let target=null
  return {draw(scene,camera,[samples,scale]=best){
    const ratio=sharpest*scale
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
    if(!samples){renderer.render(scene,camera);return}
    renderer.getDrawingBufferSize(size)
    if(target?.samples!==samples||target.width!==size.x||target.height!==size.y){
      target?.dispose()
      target=new T.WebGLRenderTarget(size.x,size.y,{samples,colorSpace:T.SRGBColorSpace,internalFormat:'RGBA8'})
      // Finished colours, exactly as the page itself would receive them.
      target.isXRRenderTarget=true
      copy.uniforms.seen.value=target.texture
    }
    renderer.setRenderTarget(target);renderer.render(scene,camera)
    renderer.setRenderTarget(null);renderer.render(quad,flat)
  }}
}
