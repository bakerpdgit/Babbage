// Draw as finely as the graphics card can manage in time. A 60 Hz screen
// shows a 20 ms frame for one tick, then the next for two, and the eye sees
// the motion stumble. So while the engine runs, give up smooth edges first
// and sharpness second until every tick has its frame. A still picture is
// always drawn at its best.
import * as T from 'three'

// Samples for each pixel, then pixels for each point of the page.
export const steps=[[4,1],[2,1],[0,1],[0,.85],[0,.72],[0,.6]]

// Chooses a step from the gaps between frames. Each view keeps its own.
export function pacer(last=steps.length-1){
  const views=new Map(),recent=[]
  let at,view=null
  const fresh=step=>({step,pace:null,held:0,raised:-Infinity,wait:30000,until:0})
  return {
    get step(){return at?.step??0},
    // A change of view or size starts a new measurement. A new view begins
    // where the last one stood.
    look(name,again){
      if(name===view&&!again)return
      view=name;recent.length=0
      if(!views.has(name))views.set(name,fresh(at?.step??0))
      at=views.get(name);at.pace=null;at.held=0
      if(again)at.until=0
    },
    frame(dt,now){
      if(!(dt>0&&dt<300))return
      recent.push(dt);if(recent.length>90)recent.shift()
      // The shortest gap is one tick of the screen, unless every frame is late.
      const tick=Math.min(20.5,Math.max(16.7,Math.min(...recent)))
      at.pace=at.pace===null?tick*1.07:at.pace+(dt-at.pace)*.05
      const slow=at.pace>tick*1.1&&at.step<last,spare=at.pace<tick*1.05&&at.step>0&&now>=at.until
      at.held=slow?Math.max(0,at.held)+1:spare?Math.min(0,at.held)-1:0
      if(at.held>24){
        // Leave some time before a finer picture is tried again, and twice as
        // long whenever such a try has failed.
        const failed=now-at.raised<15000
        at.until=now+(failed?at.wait:10000)
        if(failed)at.wait*=2
        at.step++
      }else if(at.held<-150){at.step--;at.raised=now}
      else return
      at.held=0;at.pace=tick*1.07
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
  return {draw(scene,camera,step){
    const [samples,scale]=steps[step],ratio=sharpest*scale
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
