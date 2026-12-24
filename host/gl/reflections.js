// One box-projected reflection probe at a time. Static geometry only, no per-eye updates.
// The six camera bases follow the GL cubemap face order and orientation.
import { finishes } from '../../content/catalog.mjs'
import { IN_VIEWS, ENV_ROOMS, IN_WORDS, DRAW_STRIDE, INSTANCE_STRIDE, OUT_DRAWS, DRAW_FIRST, DRAW_MATERIAL, DRAW_COUNT } from '../abi.js'

const faces=[
  [[0,0,-1],[0,-1,0],[1,0,0]], [[0,0,1],[0,-1,0],[-1,0,0]],
  [[1,0,0],[0,0,1],[0,1,0]], [[1,0,0],[0,0,-1],[0,-1,0]],
  [[1,0,0],[0,-1,0],[0,0,1]], [[-1,0,0],[0,-1,0],[0,0,-1]]
]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

// Pick the largest mirror in the active room. Rounded and flat variants use different
// material slots and a batch can include instances from several rooms.
export function probePosition({env,draws,inst,out}){
  const origin=Array.from(env.subarray(ENV_ROOMS,ENV_ROOMS+3))
  const result=origin.slice()
  let best=0
  for(let d=0;d<out[OUT_DRAWS]*DRAW_STRIDE;d+=DRAW_STRIDE){
    const material=draws[d+DRAW_MATERIAL]
    if(material!==24 && material!==24+finishes.length)continue
    for(let n=0;n<draws[d+DRAW_COUNT];n++){
      const k=(draws[d+DRAW_FIRST]+n)*INSTANCE_STRIDE
      if(Math.abs(inst[k]-origin[0])>env[ENV_ROOMS+4]||Math.abs(inst[k+2]-origin[2])>env[ENV_ROOMS+6])continue
      const w=inst[k+8],h=inst[k+9],z=inst[k+10]
      const area=Math.max(w*h,w*z,h*z)
      if(area<=best)continue
      best=area
      for(let j=0;j<3;j++)result[j]=inst[k+j]*0.955+origin[j]*0.045
    }
  }
  return result
}

export class Reflections {
  constructor(gl) {
    this.enabled=!/Android|Mobile/i.test(globalThis.navigator?.userAgent??'')
    this.gl=gl
    this.size=this.enabled?256:128
    this.input=new Float32Array(IN_WORDS)
    this.revision=-1
    this.valid=false
    const cube=gl.TEXTURE_CUBE_MAP
    gl.activeTexture(gl.TEXTURE6)
    this.dummy=gl.createTexture()
    gl.bindTexture(cube,this.dummy)
    gl.texStorage2D(cube,1,gl.RGBA8,1,1)
    this.cube=gl.createTexture()
    gl.bindTexture(cube,this.cube)
    gl.texStorage2D(cube,1+Math.log2(this.size),gl.RGBA8,this.size,this.size)
    gl.texParameteri(cube,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(cube,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    gl.texParameteri(cube,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(cube,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    this.frame=gl.createFramebuffer()
    const depth=gl.createRenderbuffer()
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,this.size,this.size)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.activeTexture(gl.TEXTURE0)
  }
  needed(x) {
    const mode=x.env[ENV_ROOMS+57]
    const on=this.enabled&&(mode===0||mode===6)
    if(!on) this.valid=false
    return on && !x.env[ENV_ROOMS+61] && this.revision!==x.out[18]
  }
  capture(x,draw) {
    const {gl,input,size}=this
    this.revision=x.out[18]
    this.valid=false
    const origin=this.origin=probePosition(x)
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP,this.dummy)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame)
    gl.viewport(0,0,size,size)
    input.set([1,0,0,0,0,1,0,0,0,0,-1.001,-1,0,0,-0.06003,0],IN_VIEWS+16)
    for(let k=0;k<6;k++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+k,this.cube,0)
      const [r,u,f]=faces[k]
      input.set([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,
        -dot(r,origin),-dot(u,origin),dot(f,origin),1],IN_VIEWS)
      draw(input)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP,this.cube)
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP)
    gl.activeTexture(gl.TEXTURE0)
    this.valid=true
  }
  bind() {
    const {gl}=this
    gl.activeTexture(gl.TEXTURE6)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP,this.valid?this.cube:this.dummy)
  }
}
