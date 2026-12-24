// Draw as finely as the graphics card can manage in time. A 60 Hz screen
// shows a 20 ms picture for one tick, then the next for two, and the eye sees
// the motion stumble. So every picture stays up for the same number of ticks.
// At 2 rev/s and above that is one tick, and the engine gives up smooth edges
// first and sharpness second to keep to it. At slow speeds the detail matters
// more. A picture may then stay up for two or three ticks before anything is
// given up. A still picture is always drawn at its best.
import * as T from 'three'
import {keepStill,moving,settling,still} from './still.js'

// Samples for each pixel, pixels for each point of the page, ticks for each picture.
const smooth=[[4,1,1],[2,1,1],[0,1,1],[0,.85,1],[0,.72,1],[0,.6,1]]
const slow=[[4,1,1],[4,1,2],[2,1,2],[0,1,2],[0,.85,2],[0,.72,2],[0,.6,2]]
const close=[[4,1,1],[4,1,2],[2,1,2],[4,1,3],[2,1,3],[0,1,3],[0,.8,3]]
export const best=smooth[0]
// The other choices of the picture menu keep one quality at every speed. When
// that takes too long, each picture stays up for more ticks instead. The
// simplified engine is as sharp as the full render, but has fewer parts.
const steady=(samples,scale)=>[1,2,3,4].map(ticks=>[samples,scale,ticks])
export const qualities={auto:null,full:steady(4,1),fine:steady(2,1),medium:steady(0,1),light:steady(0,.7),simple:steady(4,1)}
// Turns of the main shaft each second decide what matters more.
export const ladder=(speed,quality='auto')=>qualities[quality]??(speed<=.5?close:speed<=1.25?slow:smooth)
const ladders=[close,slow,smooth,...Object.values(qualities).filter(Boolean)]

// Chooses a step of the ladder from the gaps between pictures. Each view and
// each ladder keeps its own.
export function pacer(){
  const views=new Map(),recent=[]
  let at,steps=smooth,view=null,light=false,seen=0,shown=0
  const fresh=step=>({step,pace:null,held:0,raised:-Infinity,wait:30000,until:0})
  // The shortest gap is one tick of the screen, unless every one is late.
  const tick=()=>Math.min(20.5,Math.max(16.7,Math.min(...recent)))
  return {
    get step(){return at?.step??0},
    get grade(){return steps[at?.step??0]},
    // A change of view, speed or size starts a new measurement. A new view
    // begins where the last one stood on the same ladder. Pictures which keep
    // the parts at rest need so much less time that they have their own place.
    look(name,again,speed=2,quality='auto',kept=false){
      const next=ladder(speed,quality),key=(kept?'kept ':'')+name+' '+ladders.indexOf(next)
      if(key===view&&!again)return
      const from=next===steps&&kept===light?at?.step??0:0
      view=key;light=kept;steps=next;recent.length=0
      if(!views.has(key))views.set(key,fresh(from))
      at=views.get(key);at.pace=null;at.held=0
      if(again)at.until=0
    },
    // The pictures have become easier to draw, so every view starts afresh.
    anew(){views.clear();view=null;at=undefined},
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
      // A few late pictures are better than fewer pictures.
      const slack=at.step<last&&steps[at.step+1][2]>ticks&&steps[at.step+1][0]===steps[at.step][0]?.3:.1
      const late=at.pace>unit*(ticks+slack)&&at.step<last,spare=at.pace<unit*(ticks+.05)&&at.step>0&&now>=at.until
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
  // Where a part at rest covers a share of a pixel, that pixel is still full.
  const none=new T.DataTexture(new Uint8Array(4),1,1);none.needsUpdate=true
  const copy=new T.ShaderMaterial({uniforms:{seen:{value:null},kept:{value:none}},depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false,
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform sampler2D seen,kept;varying vec2 at;void main(){vec4 c=texture2D(seen,at);gl_FragColor=vec4(c.rgb,max(c.a,texture2D(kept,at).a));}'})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),copy),flat=new T.Camera()
  quad.frustumCulled=false
  let target=null
  const held=keepStill(renderer)
  // The size of the next picture in pixels.
  function measure(scale){
    const ratio=sharpest*scale
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
    return renderer.getDrawingBufferSize(size)
  }
  function draw(scene,camera,[samples,scale]=best,kept=none){
    measure(scale)
    if(!samples){renderer.render(scene,camera);return}
    copy.uniforms.kept.value=kept
    if(target?.samples!==samples||target.width!==size.x||target.height!==size.y){
      target?.dispose()
      target=new T.WebGLRenderTarget(size.x,size.y,{samples,colorSpace:T.SRGBColorSpace,internalFormat:'RGBA8'})
      // Finished colours, exactly as the page itself would receive them.
      target.isXRRenderTarget=true
      copy.uniforms.seen.value=target.texture
    }
    renderer.setRenderTarget(target);renderer.render(scene,camera)
    renderer.setRenderTarget(null);renderer.render(quad,flat)
  }
  // The same picture, but the parts at rest come from the last ones. `work`
  // and `batch` are those of batch.js.
  function drawMoving(scene,camera,grade,batch,work){
    const {x:w,y:h}=measure(grade[1])
    try{
      if(work.all||work.holes.length){batch.show(still,camera);held.keep(scene,camera,w,h,work.all?null:work.holes)}
      if(work.settled){batch.show(settling,camera);held.keep(scene,camera,w,h,null,true);batch.settle()}
      batch.show(moving,camera)
      held.behind(grade[0],()=>draw(scene,camera,grade,held.texture))
    }finally{camera.layers.set(0)}
  }
  return {draw,drawMoving,measure,back:held.back,drop:held.drop}
}
