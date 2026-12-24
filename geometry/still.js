// Keep what stands still. In most pictures only a quarter of the engine moves.
// While the camera rests, the parts at rest are drawn once, at twice the
// sharpness each way, and their colours and depths are kept. Every picture
// then needs only the moving parts. A moving part is left out wherever a part
// at rest stands in front of it, so no time is spent on what cannot be seen.
import * as T from 'three'

// Which parts a pass draws. The camera sees one of these layers at a time.
export const every=0,hidden=1,still=2,moving=3,settling=4
const most=500 // rectangles to draw again at one time

const nothing=new T.DataTexture(new Uint8Array(4),1,1)
nothing.needsUpdate=true
const depths={value:nothing},kept={value:0}
// Points of the kept depths for each pixel, across and down. A screen with
// very small pixels needs only one.
const fine={value:2}
const enough=3.6e6 // pixels
export const pass={value:0} // for the merged parts, which hold every layer

// Teach a finish to stay behind the parts at rest. At their edges a part of
// the pixel is covered, which the graphics card takes as a share of samples.
export function behindStill(material){
  if(material.userData.behindStill||!(material.isMeshStandardMaterial||material.isMeshBasicMaterial))return material
  const first=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.userData.behindStill=true
  if(!material.transparent)material.alphaToCoverage=true
  material.onBeforeCompile=(shader,renderer)=>{
    first.call(material,shader,renderer)
    Object.assign(shader.uniforms,{stillDepths:depths,stillKept:kept,stillFine:fine})
    const put=(chunk,code)=>{
      const at='#include <'+chunk+'>'
      if(!shader.fragmentShader.includes(at))throw Error('Shader has no '+chunk)
      shader.fragmentShader=shader.fragmentShader.replace(at,code(at))
    }
    put('common',at=>at+'\nuniform highp sampler2D stillDepths;\nuniform float stillKept;\nuniform int stillFine;')
    put('clipping_planes_fragment',at=>`float inFront=1.;
if(stillKept>0.){
  ivec2 at=ivec2(gl_FragCoord.xy)*stillFine;int to=stillFine-1;
  vec4 back=vec4(texelFetch(stillDepths,at,0).r,texelFetch(stillDepths,at+ivec2(to,0),0).r,
    texelFetch(stillDepths,at+ivec2(0,to),0).r,texelFetch(stillDepths,at+ivec2(to,to),0).r);
  float across=dFdx(gl_FragCoord.z)*.25,up=dFdy(gl_FragCoord.z)*.25;
  inFront=dot(step(gl_FragCoord.z+vec4(-across-up,across-up,up-across,across+up),back+1e-7),vec4(.25));
  if(stillKept<2.)inFront=step(.5,inFront);
  if(inFront==0.)discard;
}
`+at)
    put('dithering_fragment',at=>at+'\ngl_FragColor.a*=inFront;')
  }
  material.customProgramCacheKey=()=>'behind '+key
  return material
}

const filter=(uniforms,fragmentShader)=>new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false,
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 at;'+fragmentShader})

export function keepStill(renderer){
  // The large picture with its depths, and the same picture in screen pixels.
  let large=null,small=null
  const flat=new T.Camera(),plane=new T.PlaneGeometry(2,2)
  const shrink=new T.Mesh(plane,filter({seen:{value:null}},'uniform sampler2D seen;void main(){gl_FragColor=texture2D(seen,at);}'))
  // Drawn before the moving parts, straight into their picture.
  const back=new T.Mesh(plane,filter({seen:{value:null}},'uniform sampler2D seen;void main(){gl_FragColor=texelFetch(seen,ivec2(gl_FragCoord.xy),0);}'))
  for(const quad of [shrink,back])quad.frustumCulled=false
  back.renderOrder=-1e9;back.layers.set(moving)
  // The holes which parts leave when they start to move: empty rectangles as
  // far away as possible, and a mark which lets the renderer fill only them.
  const corners=new T.BufferAttribute(new Float32Array(12*(most+1)),2).setUsage(T.DynamicDrawUsage)
  const holes=new T.Mesh(new T.BufferGeometry().setAttribute('position',corners),new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
    depthFunc:T.AlwaysDepth,blending:T.NoBlending,toneMapped:false,side:T.DoubleSide,
    stencilWrite:true,stencilFunc:T.AlwaysStencilFunc,stencilRef:1,stencilZPass:T.ReplaceStencilOp}))
  holes.frustumCulled=false;holes.geometry.boundingSphere=new T.Sphere()
  function punch(rects,w,h){
    rects.forEach(({x0,y0,x1,y1},i)=>{
      const [l,r,b,t]=[2*x0/w-1,2*x1/w-1,2*y0/h-1,2*y1/h-1]
      corners.array.set([l,b,r,b,r,t,l,b,r,t,l,t],12*i)
    })
    corners.addUpdateRange(0,12*rects.length);corners.needsUpdate=true
    holes.geometry.setDrawRange(0,6*rects.length)
    renderer.clear(false,false,true)
    renderer.render(holes,flat)
  }
  const target=(w,h,depth)=>{
    const t=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace,internalFormat:'RGBA8',depthBuffer:depth,
      stencilBuffer:depth,depthTexture:depth?new T.DepthTexture(w,h,T.UnsignedInt248Type,...Array(6),T.DepthStencilFormat):null})
    // Finished colours, exactly as the page itself would receive them.
    t.isXRRenderTarget=true
    return t
  }
  const within=(t,rect,scale)=>{
    t.scissorTest=!!rect
    if(rect)t.scissor.set(rect.x0*scale,rect.y0*scale,(rect.x1-rect.x0)*scale,(rect.y1-rect.y0)*scale)
    else t.scissor.set(0,0,t.width,t.height)
  }
  return {back,get texture(){return small?.texture},
    // Draw the parts at rest again: all of them, those within some rectangles,
    // or only the ones which have just come to rest, on top of the others.
    keep(scene,camera,w,h,rects,add){
      const by=w*h>enough||2*Math.max(w,h)>renderer.capabilities.maxTextureSize?1:2
      if(large?.width!==w*by||large.height!==h*by){
        this.drop();large=target(w*by,h*by,true);small=target(w,h,false);fine.value=by
        shrink.material.uniforms.seen.value=large.texture;back.material.uniforms.seen.value=small.texture
      }
      depths.value=nothing;kept.value=0
      const rect=rects?.reduce(join),{stencil}=renderer.state.buffers
      within(large,rect,by);within(small,rect,1)
      renderer.setRenderTarget(large);renderer.autoClear=!add&&!rects
      if(rects){
        punch(rects,w,h)
        stencil.setTest(true);stencil.setFunc(renderer.getContext().EQUAL,1,255)
        stencil.setOp(...Array(3).fill(renderer.getContext().KEEP));stencil.setLocked(true)
      }
      renderer.render(scene,camera);renderer.autoClear=true
      if(rects){stencil.setLocked(false);stencil.setTest(false)}
      renderer.setRenderTarget(small);renderer.render(shrink,flat)
      renderer.setRenderTarget(null)
    },
    // Moving parts look up the kept depths only while `draw` runs.
    behind(samples,draw){
      depths.value=large.depthTexture;kept.value=samples?2:1
      try{draw()}finally{depths.value=nothing;kept.value=0}
    },
    drop(){large?.depthTexture.dispose();large?.dispose();small?.dispose();large=small=null}
  }
}

const join=(a,b)=>({x0:Math.min(a.x0,b.x0),y0:Math.min(a.y0,b.y0),x1:Math.max(a.x1,b.x1),y1:Math.max(a.y1,b.y1)})
const area=r=>(r.x1-r.x0)*(r.y1-r.y0)
// Add the rectangle of pixels which a box can touch to a list.
const eight=new T.Matrix4()
export function cover(rects,{min,max},world,camera,w,h){
  const m=eight.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(world).elements
  let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity
  for(let i=0;i<8;i++){
    const x=i&1?max.x:min.x,y=i&2?max.y:min.y,z=i&4?max.z:min.z,far=m[3]*x+m[7]*y+m[11]*z+m[15]
    if(far<=camera.near){l=b=-1;r=t=1;break}
    const across=(m[0]*x+m[4]*y+m[8]*z+m[12])/far,up=(m[1]*x+m[5]*y+m[9]*z+m[13])/far
    l=Math.min(l,across);r=Math.max(r,across);b=Math.min(b,up);t=Math.max(t,up)
  }
  const next={x0:Math.max(0,Math.floor((l+1)/2*w)-1),x1:Math.min(w,Math.ceil((r+1)/2*w)+1),
    y0:Math.max(0,Math.floor((b+1)/2*h)-1),y1:Math.min(h,Math.ceil((t+1)/2*h)+1)}
  if(next.x0>=next.x1||next.y0>=next.y1)return
  for(const o of rects)if(o.x0<=next.x0&&o.y0<=next.y0&&o.x1>=next.x1&&o.y1>=next.y1)return
  // Many large rectangles would cost more than a single one around them all.
  rects.area=(rects.area??0)+area(next);rects.push(next)
  if(rects.length>most||rects.area>w*h){
    const one=rects.reduce(join)
    rects.length=0;rects.push(one);rects.area=0
  }
}
