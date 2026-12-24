// The light of the room as a cube texture. three.js keeps the reflections in
// a flat atlas and finds each direction by arithmetic, several times for
// every pixel. The graphics card can look a cube up in one step. The colours
// are copied from the same atlas, so the engine looks as before.
import * as T from 'three'

const size=128,rough=5 // level 0 is a mirror and level `rough` is matt
const faces=['1.,-t,-s','-1.,-t,s','s,1.,t','s,-1.,-t','s,-t,1.','-s,-t,-1.']

function bake(renderer,atlas){
  const high=Math.log2(atlas.image.height)-2
  const material=new T.ShaderMaterial({
    defines:{ENVMAP_TYPE_CUBE_UV:'',CUBEUV_TEXEL_WIDTH:1/(3*Math.max(2**high,7*16)),CUBEUV_TEXEL_HEIGHT:1/atlas.image.height,CUBEUV_MAX_MIP:high.toFixed(1)},
    uniforms:{atlas:{value:atlas},side:{value:0},matt:{value:0}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 at;void main(){at=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D atlas;uniform int side;uniform float matt;varying vec2 at;
#include <common>
#include <cube_uv_reflection_fragment>
void main(){
  float s=at.x,t=at.y;vec3 d;
  ${faces.map((f,i)=>'if(side=='+i+')d=vec3('+f+');').join('\n  ')}
  gl_FragColor=vec4(textureCubeUV(atlas,normalize(d),matt).rgb,1.);
}`})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material),camera=new T.Camera(),before=renderer.getRenderTarget()
  quad.frustumCulled=false
  const levels=Array.from({length:rough+1},(_,level)=>{
    const n=size>>level,target=new T.WebGLRenderTarget(n,n,{type:T.HalfFloatType,depthBuffer:false})
    material.uniforms.matt.value=level/rough
    const images=faces.map((_,side)=>{
      material.uniforms.side.value=side
      renderer.setRenderTarget(target);renderer.render(quad,camera)
      const data=new Uint16Array(4*n*n)
      renderer.readRenderTargetPixels(target,0,0,n,n,data)
      return new T.DataTexture(data,n,n,T.RGBAFormat,T.HalfFloatType)
    })
    target.dispose()
    return images
  })
  renderer.setRenderTarget(before)
  quad.geometry.dispose();material.dispose()
  const cube=new T.CubeTexture(levels[0])
  Object.assign(cube,{format:T.RGBAFormat,type:T.HalfFloatType,generateMipmaps:false,minFilter:T.LinearMipmapLinearFilter,
    magFilter:T.LinearFilter,colorSpace:T.NoColorSpace,mipmaps:levels.slice(1).map(image=>({image}))})
  cube.needsUpdate=true
  return cube
}

const room={value:null},chunk='envmap_physical_pars_fragment'
export const lightRoom=(renderer,atlas)=>{room.value=bake(renderer,atlas)}
function relight(shader){
  if(!room.value)return
  shader.uniforms.room=room
  const source=T.ShaderChunk[chunk],lines=source.replaceAll('textureCubeUV( envMap,','roomLight(')
  if(lines===source||!shader.fragmentShader.includes('#include <'+chunk+'>'))throw Error('Shader has no room light')
  shader.fragmentShader=shader.fragmentShader.replace('#include <'+chunk+'>',
    `uniform mediump samplerCube room;\nvec4 roomLight(vec3 d,float r){return textureLod(room,d,${rough}.*r);}\n`+lines)
}
// Use the cube for one finish, before it is first drawn.
export function inRoom(material){
  if(!material.isMeshStandardMaterial||material.userData.inRoom)return material
  const first=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.userData.inRoom=true
  material.onBeforeCompile=(shader,renderer)=>{first.call(material,shader,renderer);relight(shader)}
  material.customProgramCacheKey=()=>'room '+!!room.value+key
  return material
}
