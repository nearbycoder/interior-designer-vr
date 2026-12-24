import { Camera } from './camera.js'

// Each square has a two-pixel overscan so bilinear filtering at a cube edge
// samples geometry beyond that edge. The order is forward, right, back,
// left, ceiling, floor. A longitude of zero faces the camera's initial yaw.
export const faces=[[0,0],[1,0],[2,0],[-1,0],[0,1],[0,-1]]
export function unwrap(pictures,resolution,start=0,rows=resolution/2){
  const width=resolution,height=width/2
  const size=Math.sqrt(pictures[0].length/4)
  const out=new Uint8ClampedArray(width*rows*4)
  const sin=new Float64Array(width),cos=new Float64Array(width)
  for(let x=0;x<width;x++){
    const theta=((x+.5)/width-.5)*Math.PI*2
    sin[x]=Math.sin(theta)
    cos[x]=Math.cos(theta)
  }
  let at=0
  for(let y=start;y<start+rows;y++){
    const lat=(.5-(y+.5)/height)*Math.PI
    const dy=Math.sin(lat),ay=Math.abs(dy),horizontal=Math.cos(lat)
    for(let x=0;x<width;x++){
      const dx=sin[x]*horizontal,dz=-cos[x]*horizontal,ax=Math.abs(dx),az=Math.abs(dz)
      let side,u,v,depth
      if(ay>ax&&ay>az){
        side=dy>0?4:5;u=dx;v=dy>0?-dz:dz;depth=ay
      }else if(ax>az){
        side=dx>0?1:3;u=dx>0?dz:-dz;v=-dy;depth=ax
      }else{
        side=dz<0?0:2;u=dz<0?dx:-dx;v=-dy;depth=az
      }
      const px=(size-1+(size-4)*u/depth)/2,py=(size-1+(size-4)*v/depth)/2
      const x0=Math.floor(px),y0=Math.floor(py),sx=px-x0,sy=py-y0
      const data=pictures[side],first=(y0*size+x0)*4,last=first+size*4
      for(let i=0;i<3;i++){
        out[at++]=(data[first+i]*(1-sx)+data[first+4+i]*sx)*(1-sy)+(data[last+i]*(1-sx)+data[last+4+i]*sx)*sy
      }
      out[at++]=255
    }
  }
  return out
}

// A small standard XMP segment lets photo applications identify the JPEG
// without adding location, author, device or tracking metadata.
export function sphereJPEG(blob,width){
  const height=width/2
  const xmp=new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\x00'+
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'+
    '<rdf:Description rdf:about="" xmlns:GPano="http://ns.google.com/photos/1.0/panorama/" GPano:UsePanoramaViewer="True" GPano:ProjectionType="equirectangular" '+
    'GPano:FullPanoWidthPixels="'+width+'" GPano:FullPanoHeightPixels="'+height+'" GPano:CroppedAreaImageWidthPixels="'+width+'" '+
    'GPano:CroppedAreaImageHeightPixels="'+height+'" GPano:CroppedAreaLeftPixels="0" GPano:CroppedAreaTopPixels="0" GPano:InitialHorizontalFOVDegrees="87" '+
    'GPano:PoseHeadingDegrees="0" GPano:InitialViewHeadingDegrees="0"/></rdf:RDF></x:xmpmeta>')
  const len=xmp.byteLength+2
  return new Blob([blob.slice(0,2),Uint8Array.of(255,225,len>>>8,len&255),xmp,blob.slice(2)],{type:'image/jpeg'})
}

export function renderFaces(g,scene,{room,layout,current=false,before=false,size,time=scene.time,pose,paired=false}){
  const previous={time:scene.time,guides:scene.guides,grid:scene.grid,camera:scene.camera}
  const {width,height}=scene.canvas
  const status=g.status()
  const realRoom=Math.min(room,layout.rooms.length-1)
  const r=layout.rooms[realRoom]
  const camera=new Camera()
  const pictures=[]
  const square=Math.ceil(size/3.18)+4
  const buffer=document.createElement('canvas')
  buffer.width=buffer.height=square
  const ctx=buffer.getContext('2d',{willReadFrequently:true,alpha:false})
  const now=performance.now()
  try{
    if(realRoom!==status.room)g.command('room',realRoom)
    if(before!==status.before||realRoom!==status.room)g.command('before',+before)
    Object.assign(scene,{time,camera,grid:false,guides:false,viewKey:''})
    scene.size(square,square)
    camera.room(r)
    if(pose?.pos){
      camera.pos=pose.pos.slice()
      camera.yaw=pose.yaw
    }else if(current&&realRoom===status.room&&previous.camera.mode===0){
      camera.pos=previous.camera.pos.slice()
      camera.yaw=previous.camera.yaw
    }
    if(!pose?.pos&&(!current||paired)){
      const code=g.command('tripod',camera.pos[0],camera.pos[2],paired?2:+before)
      if(code)throw Error(paired?'There is no clear camera position in both layouts. Choose a single view.':'Move into the room and choose “Where I’m standing”.')
      const [x,z,,shift]=g.args
      camera.pos=[x,camera.pos[1],z]
      if(shift>.2&&!current)camera.yaw=Math.atan2(r.x-x,z-r.z)
    }
    if(pose)Object.assign(pose,{pos:camera.pos.slice(),yaw:camera.yaw})
    camera.mode=0
    camera.near=.018
    camera.fov=Math.atan(square/(square-4))*360/Math.PI
    const origin=camera.yaw
    for(const [yaw,pitch] of faces){
      camera.yaw=origin+yaw*Math.PI/2
      camera.pitch=pitch*Math.PI/2
      scene.draw(now)
      if(scene.renderer.lost)throw Error('The graphics context was interrupted.')
      ctx.drawImage(scene.canvas,0,0)
      pictures.push(ctx.getImageData(0,0,square,square).data)
    }
    return pictures
  }finally{
    if(realRoom!==status.room)g.command('room',status.room)
    if(before!==status.before||realRoom!==status.room)g.command('before',+status.before)
    if(status.selected&&(realRoom!==status.room||before!==status.before))g.command('select',status.selected)
    Object.assign(scene,previous,{viewKey:''})
    scene.size(width,height)
    scene.draw()
    buffer.width=buffer.height=1
  }
}

const next=()=>new Promise(resolve=>setTimeout(resolve,0))
function abort(signal){
  if(signal?.aborted)throw new DOMException('Capture cancelled','AbortError')
}

async function convert(faces,width,signal){
  // Cooperatively yield during a large conversion. This also works on hosts
  // whose content policy disallows dynamically created workers.
  const pixels=new Uint8ClampedArray(width*(width/2)*4)
  for(let start=0;start<width/2;start+=64){
    abort(signal)
    pixels.set(unwrap(faces,width,start,Math.min(64,width/2-start)),start*width*4)
    await next()
  }
  return pixels
}

export async function sphericalPhoto(g,scene,options){
  const {size,signal}=options
  if(!Number.isInteger(size)||size%2||size<256||size>4096)throw Error('Unsupported panorama resolution.')
  abort(signal)
  const images=renderFaces(g,scene,options)
  const pixels=await convert(images,size,signal)
  images.length=0
  abort(signal)
  const canvas=document.createElement('canvas')
  canvas.width=size
  canvas.height=size/2
  canvas.getContext('2d').putImageData(new ImageData(pixels,size,size/2),0,0)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',options.quality??0.943))
  canvas.width=canvas.height=1
  abort(signal)
  if(!blob||blob.type!=='image/jpeg')throw Error('The browser could not encode a panorama.')
  return sphereJPEG(blob,size)
}
