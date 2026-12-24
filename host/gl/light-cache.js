import { finishes } from '../../content/catalog.mjs'

// Matching pairs of ordinary and rounded variants precede the editor overlays.
const castsShadow = id => id < finishes.length*2 && id%finishes.length!==10 && id%finishes.length!==46
// Indoor light transport extension for Blood XR. Shadow and occlusion targets change with
// the model, independent of the number of eyes or how often the player turns their head.
import { pointInstances } from './meshes.js'
import { Daylight } from './daylight.js'
import { ENV_ROOMS, OUT_DRAWS, DRAW_STRIDE, INSTANCE_STRIDE } from '../abi.js'

const depthVertex = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec4 normal;
layout(location=3) in vec3 center;
layout(location=5) in vec4 rot;
layout(location=6) in vec4 size;
uniform vec3 light;
uniform vec3 origin;
uniform float span;
void main() {
  vec3 v=pos*(size.xyz-2.*size.w)+normal.xyz*size.w;
  vec3 q=center+v+2.*cross(rot.xyz,cross(rot.xyz,v)+rot.w*v)-origin;
  vec3 right=normalize(vec3(light.z,0.,-light.x));
  vec3 up=cross(light,right);
  gl_Position=vec4(vec3(2.*dot(q,right),2.*dot(q,up),-dot(q,light))/span,1.);
}`

function depthProgram(gl) {
  const program=gl.createProgram()
  for(const [kind,source] of [[gl.VERTEX_SHADER,depthVertex],[gl.FRAGMENT_SHADER,'#version 300 es\nprecision mediump float;\nvoid main(){}']]){
    const shader=gl.createShader(kind)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  return {program,light:gl.getUniformLocation(program,'light'),origin:gl.getUniformLocation(program,'origin'),span:gl.getUniformLocation(program,'span')}
}

// A seamless field of fibres. The thin, dark latewood line follows each growth ring.
let fibres
function wood() {
  if(fibres) return fibres
  const size=512
  let seed=372691
  const tau=Math.PI*2
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216
  const stripes=Array.from({length:128},()=>random())
  const out=fibres=new Uint8ClampedArray(size*size*4)
  for(let j=0;j<size;j++){
    const y=j*tau/size
    for(let i=0;i<size;i++){
      const x=i*tau/size
      const curve=y+0.045*Math.sin(x+2*y+1.1*Math.cos(y))+0.061*Math.sin(x-y*3)+0.014*Math.sin(x*2+4*y)+0.0025*Math.sin(5*x-7*y)
      const g=curve*16+1.5*Math.cos(y*6+x)+0.7*Math.sin(3*y+2*x)
      const ring=(Math.cos(g)+1)*0.5
      const fibre=stripes[Math.floor(curve*128/tau)&127]
      const pore=Math.sin(curve*173+Math.cos(5*x+3*y)*3.9)
      const k=(j*size+i)*4
      out[k]=132+23*(ring-0.5)-40*Math.pow(ring,10)+47*(fibre-0.5)+11*pore+42*(random()-0.5)
      out[k+1]=84+36*ring+91*fibre
      out[k+2]=ring*255
      out[k+3]=255
    }
  }
  return out
}

const W=80, H=40, D=80
const clamp=(v,n)=>Math.max(0,Math.min(n,v))

// Stamps a coarse, conservative volume of the larger objects. Its mips soften the contacts.
// This runs once per material/layout change, outside the render loop for static views.
export function fillVolume(bytes,x) {
  const {env,inst,draws}=x
  const x0=env[ENV_ROOMS], y0=env[ENV_ROOMS+1], z0=env[ENV_ROOMS+2]
  const sx=W/(2*env[ENV_ROOMS+4]),sy=H/(2*env[ENV_ROOMS+5]),sz=D/(2*env[ENV_ROOMS+6])
  bytes.fill(0)
  for(let i=0;i<x.out[OUT_DRAWS]*DRAW_STRIDE;i+=DRAW_STRIDE){
    const mesh=draws[i],mat=draws[i+1]
    if(!castsShadow(mat) || mesh===11 || mesh===13)continue
    for(let j=draws[i+2],end=j+draws[i+3];j<end;j++){
      const k=j*INSTANCE_STRIDE
      const a=inst[k+4],b=inst[k+5],c=inst[k+6],r=inst[k+7]
      const dx=inst[k+8]*0.5,dy=inst[k+9]*0.5,dz=inst[k+10]*0.5
      if(dx*dy*dz<0.00021 || dx<0.018 || dy<0.022 || dz<0.018)continue
      const px=(inst[k]-x0)*sx+W/2,py=(inst[k+1]-y0)*sy+H/2,pz=(inst[k+2]-z0)*sz+D/2
      const rx=(Math.abs(1-2*(b*b+c*c))*dx+2*Math.abs(a*b-c*r)*dy+2*Math.abs(a*c+b*r)*dz)*sx
      const ry=(2*Math.abs(a*b+c*r)*dx+Math.abs(1-2*(a*a+c*c))*dy+2*Math.abs(b*c-a*r)*dz)*sy
      const rz=(2*Math.abs(a*c-b*r)*dx+2*Math.abs(b*c+a*r)*dy+Math.abs(1-2*(a*a+b*b))*dz)*sz
      if(px-rx>W-0.2||px+rx<0.2||py-ry>H-0.2||py+ry<0.2||pz-rz>D-0.2||pz+rz<0.2)continue
      const lo=clamp(Math.round(px-rx),W),hi=clamp(Math.round(px+rx),W)
      if(lo===hi)continue
      const start=clamp(Math.round(py-ry),H),stop=clamp(Math.round(py+ry),H)
      for(let t=clamp(Math.round(pz-rz),D),last=clamp(Math.round(pz+rz),D);t<last;t++) {
        for(let u=start;u<stop;u++) {
          const index=(t*H+u)*W
          bytes.fill(237,index+lo,index+hi)
        }
      }
    }
  }
}

export class InteriorLight {
  constructor(gl) {
    this.gl=gl
    this.revision=-1
    this.size=/Android|Mobile/i.test(globalThis.navigator?.userAgent??'') ? 1024 : 2048
    this.shadow=depthProgram(gl)
    this.field=new Uint8Array(W*H*D)
    gl.activeTexture(gl.TEXTURE0)
    this.solar=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,this.solar)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,this.size,this.size)
    this.params(gl.TEXTURE_2D,gl.CLAMP_TO_EDGE,gl.CLAMP_TO_EDGE,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
    this.daylight=new Daylight(gl)
    this.fbo=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.solar,0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth texture unavailable')
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    this.volume=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_3D,this.volume)
    gl.texStorage3D(gl.TEXTURE_3D,5,gl.R8,W,H,D)
    this.params(gl.TEXTURE_3D,gl.CLAMP_TO_EDGE,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAX_LEVEL,4)
    this.timber=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,this.timber)
    this.params(gl.TEXTURE_2D,gl.REPEAT,gl.REPEAT)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,wood())
    gl.generateMipmap(gl.TEXTURE_2D)
    this.prints=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,this.prints)
    this.params(gl.TEXTURE_2D,gl.CLAMP_TO_EDGE,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([210,186,144,255]))
    this.landscape=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,this.landscape)
    this.params(gl.TEXTURE_2D,gl.MIRRORED_REPEAT,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([166,185,195,255]))
  }
  params(target,s,t,min=this.gl.LINEAR_MIPMAP_LINEAR){
    const gl=this.gl
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,min)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,s)
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,t)
  }
  async gallery(url){
    const {gl}=this
    const image=new Image()
    image.src=url
    try {await image.decode()} catch {return}
    if(gl.isContextLost())return
    gl.activeTexture(gl.TEXTURE7)
    gl.bindTexture(gl.TEXTURE_2D,this.prints)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.activeTexture(gl.TEXTURE0)
  }
  async exterior(url){
    if(this.url===url)return
    this.url=url
    const image=new Image()
    image.src=url
    try { await image.decode() } catch {if(this.url===url)this.url=null;return}
    if(this.url!==url) return
    const {gl}=this
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,this.landscape)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.activeTexture(gl.TEXTURE0)
  }
  bind() {
    const {gl}=this
    gl.activeTexture(gl.TEXTURE7)
    gl.bindTexture(gl.TEXTURE_2D,this.prints)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,this.landscape)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D,this.solar)
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_3D,this.volume)
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_2D,this.timber)
    this.daylight.bind()
  }
  update(renderer,x,slot,steady=false) {
    if(this.daylight.field)this.daylight.step()
    const rev=x.out[18],mode=x.env[ENV_ROOMS+57]
    if(rev===this.revision||mode===5||mode===4||x.blank)return
    if(x.env[ENV_ROOMS+61]===1 && this.revision>0)return
    this.revision=rev
    const {gl,shadow,size}=this
    const {draws,env}=x
    if(mode<2||mode===6){
      fillVolume(this.field,x)
      gl.activeTexture(gl.TEXTURE4)
      gl.bindTexture(gl.TEXTURE_3D,this.volume)
      gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,W,H,D,gl.RED,gl.UNSIGNED_BYTE,this.field)
      gl.generateMipmap(gl.TEXTURE_3D)
      this.daylight.start(x,this.field,[W,H,D],!steady)
    }
    if(env[4]===0)return
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
    gl.viewport(0,0,size,size)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.SCISSOR_TEST)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.depthMask(true)
    gl.clearDepth(1)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.useProgram(shadow.program)
    gl.uniform3f(shadow.light,-env[0],-env[1],-env[2])
    gl.uniform3fv(shadow.origin,env,ENV_ROOMS,3)
    gl.uniform1f(shadow.span,2.055*Math.hypot(env[36],env[37],env[38]))
    for(let i=0;i<x.out[OUT_DRAWS]*DRAW_STRIDE;i+=DRAW_STRIDE){
      const mat=draws[i+1],first=draws[i+2],n=draws[i+3]
      if(!castsShadow(mat)||!n)continue
      const mesh=renderer.meshes[draws[i]]
      if(!mesh?.count)continue
      gl.bindVertexArray(mesh.vaos[slot])
      if(renderer.baseInstance) renderer.baseInstance.drawElementsInstancedBaseVertexBaseInstanceWEBGL(gl.TRIANGLES,mesh.count,mesh.type,0,n,0,first)
      else {
        if(mesh.firsts[slot]!==first){
          pointInstances(gl,first)
          mesh.firsts[slot]=first
        }
        gl.drawElementsInstanced(gl.TRIANGLES,mesh.count,mesh.type,0,n)
      }
    }
    gl.bindVertexArray(null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.activeTexture(gl.TEXTURE0)
  }
}
