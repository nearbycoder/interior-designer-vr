// Daylight inside a room. Sky light comes in through each window, and the sun's patches on the floor and
// walls send some of theirs back up. Both are followed through the furniture into a small grid of points
// whenever the room changes. A fragment then reads one texel: the way the light travels and how much.
import { finishes } from '../../content/catalog.mjs'
import { DRAW_STRIDE, INSTANCE_STRIDE, OUT_DRAWS, ENV_ROOMS } from '../abi.js'

const NX=20, NY=10, NZ=20
const GLASS=10
/** How much of the sun a floor sends back, over pi. */
const BOUNCE=0.24
/** The daylight eyes expect in the middle of a room. */
const EASY=0.62
const clamp=(v,a,b)=>v<a?a:v>b?b:v

/** The glass in the four sides of the active room, as [side, along, up, half width, half height]. Sides
 * go -x, +x, -z, +z. Everything is measured from the middle of the room. */
export function panes({env,draws,inst,out}){
  const x=env[ENV_ROOMS],y=env[ENV_ROOMS+1],z=env[ENV_ROOMS+2]
  const hx=env[ENV_ROOMS+4],hy=env[ENV_ROOMS+5],hz=env[ENV_ROOMS+6],scale=Math.max(env[ENV_ROOMS+60],0.001)
  const found=[]
  for(let d=0;d<out[OUT_DRAWS]*DRAW_STRIDE;d+=DRAW_STRIDE){
    const m=draws[d+1]
    if(m!==GLASS&&m!==GLASS+finishes.length)continue
    for(let j=draws[d+2],end=j+draws[d+3];j<end;j++){
      const k=j*INSTANCE_STRIDE
      if(inst[k+10]>0.012*scale||inst[k+9]<0.3*scale||inst[k+8]<0.3*scale)continue
      const px=inst[k]-x,py=inst[k+1]-y,pz=inst[k+2]-z
      // A turn about the upright by a quarter faces x.
      const facesX=Math.abs(2*(inst[k+4]*inst[k+6]+inst[k+5]*inst[k+7]))>0.7
      const near=facesX?Math.abs(Math.abs(px)-hx):Math.abs(Math.abs(pz)-hz)
      if(near>0.2*scale||Math.abs(facesX?pz:px)>(facesX?hz:hx)||Math.abs(py)>hy)continue
      found.push([facesX?(px<0?0:1):pz<0?2:3,facesX?pz:px,py,inst[k+8]/2,inst[k+9]/2])
    }
  }
  return found
}

export class Daylight {
  constructor(gl){
    this.gl=gl
    this.shown=new Float32Array(NX*NY*NZ*4)
    this.next=new Float32Array(NX*NY*NZ*4)
    this.spare=new Float32Array(NX*NY*NZ*4)
    /** The last pass that was finished, which what is shown glides towards. */
    this.goal=new Float32Array(NX*NY*NZ*4)
    /** For the shader: middle along the wall and up, half width and half height, a side each. */
    this.panes=new Float32Array(16)
    this.row=NZ
    this.blend=1
    this.key=''
    this.texture=gl.createTexture()
    gl.activeTexture(gl.TEXTURE8)
    gl.bindTexture(gl.TEXTURE_3D,this.texture)
    gl.texStorage3D(gl.TEXTURE_3D,1,gl.RGBA16F,NX,NY,NZ)
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_3D,k,v)
    gl.activeTexture(gl.TEXTURE0)
  }
  /** Starts over for a changed room. `field` is the grid of solid cells, `size` its three sides. */
  start(x,field,size,now){
    const e=x.env
    this.half=[e[ENV_ROOMS+4],e[ENV_ROOMS+5],e[ENV_ROOMS+6]]
    this.scale=Math.max(e[ENV_ROOMS+60],0.001)
    const found=panes(x)
    this.panes.fill(0)
    for(const [side,...rect] of found)if(rect[2]*rect[3]>this.panes[side*4+2]*this.panes[side*4+3])this.panes.set(rect,side*4)
    // The same room changes gently, another one quickly.
    const key=[0,1,2,4,5,6].map(i=>e[ENV_ROOMS+i].toFixed(2)).join()
    const fresh=key!==this.key
    this.key=key
    this.field=field
    this.size=size
    const lights=this.sources(found,e)
    // While the sun is being dragged, one pass finishes before the next begins.
    if(this.row<NZ&&!now&&!fresh){this.queued=lights;return}
    this.lights=lights
    this.queued=null
    this.row=0
    this.pace=fresh?0.5:0.16
    if(now)while(this.step(true));
  }
  solid(x,y,z){
    const [hx,hy,hz]=this.half,[w,h,d]=this.size
    const i=(x/hx+1)*w/2|0,j=(y/hy+1)*h/2|0,k=(z/hz+1)*d/2|0
    return i>=0&&j>=0&&k>=0&&i<w&&j<h&&k<d&&this.field[(k*h+j)*w+i]>0
  }
  sources(found,e){
    // Seven numbers each: where, which way it faces, and its strength.
    const list=[],s=this.scale,[hx,hy,hz]=this.half
    const sun=[e[0],e[1],e[2]],power=(e[4]+e[5]+e[6])/3
    for(const [side,along,up,w,h] of found.slice(0,6)){
      const facesX=side<2,sign=side%2?-1:1
      const nu=w>h*1.6?4:w>h*0.8?3:2,nv=h>w*1.6?4:2
      const area=4*w*h/(nu*nv)/(s*s)
      for(let a=0;a<nu;a++)for(let b=0;b<nv;b++){
        const u=along+w*((a+0.5)/nu*2-1),v=up+h*((b+0.5)/nv*2-1)
        const p=facesX?[sign*(0.14*s-hx),v,u]:[u,v,sign*(0.14*s-hz)]
        list.push([...p,facesX?sign:0,0,facesX?0:sign,area/Math.PI])
        const into=(facesX?sun[0]:sun[2])*sign
        if(into<=0.03||power<=0)continue
        // Where this part of the window's sunshine lands.
        const q=[...p],step=0.09*s
        for(let i=0;i<160;i++){
          q[0]+=sun[0]*step;q[1]+=sun[1]*step;q[2]+=sun[2]*step
          if(Math.abs(q[0])>hx||Math.abs(q[1])>hy||Math.abs(q[2])>hz||(i>2&&this.solid(q[0],q[1],q[2])))break
        }
        for(let i=0;i<3;i++)q[i]-=sun[i]*step*2
        // It shines back every way, a little more upward.
        list.push([...q,0,0,0,area*into*power*BOUNCE])
      }
    }
    return list
  }
  /** Works out a few layers, then eases them in. Returns whether there is more to do. */
  step(whole=false){
    if(this.row<NZ){
      for(let n=whole?NZ:1;n>0&&this.row<NZ;n--)this.layer(this.row++)
      if(this.row===NZ){
        this.smooth()
        this.goal.set(this.next)
        this.blend=0
        if(this.queued){this.lights=this.queued;this.queued=null;this.row=0}
        if(whole){this.shown.set(this.goal);this.blend=1;this.upload();return false}
      }
    }
    if(this.blend<1)this.ease()
    return this.row<NZ||this.blend<1
  }
  ease(){
    this.blend=Math.min(1,this.blend+0.04)
    const f=this.blend>=1?1:this.pace
    for(let i=0;i<this.shown.length;i++)this.shown[i]+=(this.goal[i]-this.shown[i])*f
    this.upload()
  }
  layer(k){
    const {lights,next,field,half:[hx,hy,hz],size:[w,h,d],scale}=this
    const cx=w/hx/2,cy=h/hy/2,cz=d/hz/2
    const inv=1/(scale*scale)
    const z=((k+0.5)/NZ*2-1)*hz
    for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){
      const x=((i+0.5)/NX*2-1)*hx,y=((j+0.5)/NY*2-1)*hy
      const at=((k*NY+j)*NX+i)*4
      let vx=0,vy=0,vz=0,all=0
      const inside=this.solid(x,y,z)
      if(!inside)for(let m=0;m<lights.length;m++){
        const q=lights[m],px=q[0],py=q[1],pz=q[2],nx=q[3],ny=q[4],nz=q[5],power=q[6]
        const dx=px-x,dy=py-y,dz=pz-z,l2=dx*dx+dy*dy+dz*dz,l=Math.sqrt(l2)+1e-5
        const sky=nx!==0||nz!==0
        const face=sky?-(dx*nx+dy*ny+dz*nz)/l:0.62
        if(face<=0.01)continue
        const e=power*face/(l2*inv+(sky?0.16:1.3))
        if(e<0.003)continue
        const n=Math.min(16,3+(l/(0.36*scale)|0))
        let open=true
        // In cells of the field, so that a step is three additions.
        const sx=dx*cx/n,sy=dy*cy/n,sz=dz*cz/n
        let u=(x+hx)*cx,v=(y+hy)*cy,s=(z+hz)*cz
        for(let t=1;t<n;t++){
          u+=sx;v+=sy;s+=sz
          if(field[((s|0)*h+(v|0))*w+(u|0)]>0){open=false;break}
        }
        if(!open)continue
        vx+=dx/l*e;vy+=dy/l*e;vz+=dz/l*e;all+=e
      }
      next[at]=vx;next[at+1]=vy;next[at+2]=vz;next[at+3]=inside?-1:all
    }
  }
  /** Fills the places inside furniture from around them, and takes the grid out of the gradients. */
  smooth(){
    const {next,spare}=this,step=[4,4*NX,4*NX*NY],size=[NX,NY,NZ]
    for(let pass=0;pass<3;pass++){
      const s=step[pass],n=size[pass]
      spare.set(next)
      for(let i=0;i<next.length;i+=4){
        const c=(i/s|0)%n
        const a=c>0?i-s:i,b=c<n-1?i+s:i
        const wa=spare[a+3]<0?0:1,wb=spare[b+3]<0?0:1,wc=spare[i+3]<0?0:2,sum=wa+wb+wc
        if(!sum)continue
        for(let k=0;k<4;k++)next[i+k]=(spare[a+k]*wa+spare[b+k]*wb+spare[i+k]*wc)/sum
      }
    }
    // Eyes settle to a room. One small window lights it nearly as well as a glass wall, but still from one side.
    let sum=0
    for(let i=3;i<next.length;i+=4){if(next[i]<0)next[i]=0;sum+=next[i]}
    const gain=clamp(EASY/(sum/(next.length/4)+0.02),0.55,3.2)
    this.gain=gain
    for(let i=0;i<next.length;i++)next[i]*=gain
  }
  upload(){
    const {gl}=this
    gl.activeTexture(gl.TEXTURE8)
    gl.bindTexture(gl.TEXTURE_3D,this.texture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,NX,NY,NZ,gl.RGBA,gl.FLOAT,this.shown)
    gl.activeTexture(gl.TEXTURE0)
  }
  bind(){
    const {gl}=this
    gl.activeTexture(gl.TEXTURE8)
    gl.bindTexture(gl.TEXTURE_3D,this.texture)
  }
}
