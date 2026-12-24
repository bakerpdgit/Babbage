// Keep what stands still. In most pictures only a quarter of the engine moves.
// While the camera rests, the parts at rest are drawn once, at twice the
// sharpness each way, and their colours and depths are kept. Every picture
// then needs only the moving parts. A moving part is left out wherever a part
// at rest stands in front of it, so no time is spent on what cannot be seen.
import * as T from 'three'

// Which parts a pass draws. The camera sees one of these layers at a time.
export const every=0,hidden=1,still=2,moving=3,settling=4
const fine=2 // points of the kept depths for each pixel, across and down
const most=600 // rectangles to draw again at one time

const nothing=new T.DataTexture(new Uint8Array(4),1,1)
nothing.needsUpdate=true
const depths={value:nothing},kept={value:0}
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
    Object.assign(shader.uniforms,{stillDepths:depths,stillKept:kept})
    const put=(chunk,code)=>{
      const at='#include <'+chunk+'>'
      if(!shader.fragmentShader.includes(at))throw Error('Shader has no '+chunk)
      shader.fragmentShader=shader.fragmentShader.replace(at,code(at))
    }
    put('common',at=>at+'\nuniform highp sampler2D stillDepths;\nuniform float stillKept;')
    put('clipping_planes_fragment',at=>`float inFront=1.;
if(stillKept>0.){
  ivec2 at=ivec2(gl_FragCoord.xy)*${fine};
  vec4 back=vec4(texelFetch(stillDepths,at,0).r,texelFetch(stillDepths,at+ivec2(1,0),0).r,
    texelFetch(stillDepths,at+ivec2(0,1),0).r,texelFetch(stillDepths,at+ivec2(1,1),0).r);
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
  const corners=new T.BufferAttribute(new Float32Array(12*most),2).setUsage(T.DynamicDrawUsage)
  const holes=new T.Mesh(new T.BufferGeometry().setAttribute('position',corners),new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
    depthFunc:T.AlwaysDepth,blending:T.NoBlending,toneMapped:false,side:T.DoubleSide,
    stencilWrite:true,stencilFunc:T.AlwaysStencilFunc,stencilRef:1,stencilZPass:T.ReplaceStencilOp}))
  holes.frustumCulled=false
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
      if(large?.width!==w*fine||large.height!==h*fine){
        this.drop();large=target(w*fine,h*fine,true);small=target(w,h,false)
        shrink.material.uniforms.seen.value=large.texture;back.material.uniforms.seen.value=small.texture
      }
      depths.value=nothing;kept.value=0
      const rect=rects?.reduce(join),{stencil}=renderer.state.buffers
      within(large,rect,fine);within(small,rect,1)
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
// Add the rectangle of pixels which a ball can touch to a list.
const v=new T.Vector3()
export function cover(rects,ball,camera,w,h){
  v.copy(ball.center).applyMatrix4(camera.matrixWorldInverse)
  const r=ball.radius,z=-v.z,p=camera.projectionMatrix.elements
  const add=rect=>{if(rects.length<most)rects.push(rect);else rects[most-1]=join(rects[most-1],rect)}
  if(z-r<=camera.near){add({x0:0,y0:0,x1:w,y1:h});return}
  const side=(c,k)=>[(c-r)/(c-r<0?z-r:z+r)*k,(c+r)/(c+r>0?z-r:z+r)*k]
  const [l,right]=side(v.x,p[0]),[b,t]=side(v.y,p[5])
  const px=(n,size,by)=>Math.max(0,Math.min(size,by((n+1)/2*size)))
  const next={x0:px(l,w,x=>Math.floor(x)-1),x1:px(right,w,x=>Math.ceil(x)+1),y0:px(b,h,x=>Math.floor(x)-1),y1:px(t,h,x=>Math.ceil(x)+1)}
  if(next.x0<next.x1&&next.y0<next.y1)add(next)
}
