import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {viewport} from './photography.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'

// Capture frame by frame so the result is independent of the build machine's refresh rate.
const shots=[
  // Property, hour, camera path, duration, start with a renovation wipe, optional room.
  [5,15.42,0,4,0],
  [0,15.25,1,4,1],
  [4,15.83,0,3,0],
  [7,15.37,0,3,0,3],
  [18,14.75,1,3,0],
  [5,16.02,0,3,0,3],
  [3,18.06,0,3,0],
  [5,15.4,2,3,0],
  [5,19.65,4,4,0],
]
const durationSeconds=shots.reduce((total,s)=>total+s[3],0)
const test=process.argv.includes('--contact')
const fps=24
mkdirSync('web/assets/film',{recursive:true})
await viewport(async(page,errors)=>{
  const processVideo=test?null:spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
    '-vcodec','mjpeg','-i','pipe:0','-i','web/assets/audio/ambience.mp3','-i','web/assets/audio/reveal.mp3',
    '-filter_complex','[1:a]volume=0.58,afade=t=in:st=0:d=1,afade=t=out:st='+(durationSeconds-3)+':d=3[bed];[2:a]volume=0.45,adelay=4900:all=1[reveal];[bed][reveal]amix=inputs=2:duration=first:normalize=0[sound]',
    '-map','0:v','-map','[sound]','-t',String(durationSeconds),'-c:v','libx264','-crf','20','-maxrate','7600k','-bufsize','9600k','-preset','slow','-threads','12',
    '-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,fade=t=in:d=0.3,fade=t=out:st='+(durationSeconds-.45)+':d=0.45',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-c:a','aac','-b:a','144k','web/assets/film/rooms.mp4'],{stdio:['pipe','inherit','inherit']})
  const exit=test?null:once(processVideo,'exit')
  try {
    for(const [n,shot] of shots.entries()){
      const [id,time,path,duration,transition,room=0]=shot
      const steps=test?3:duration*fps
      console.log('Photographing scene '+(n+1)+' / '+shots.length)
      await page.evaluate(async({id,time,transition,test,room})=>{
        const b=window.bake
        b.scene.size(test?832:1920,test?468:1080)
        b.shot=await b.prepare(id,transition?0:1,room,time)
        b.wipe=transition
        b.output=document.createElement('canvas')
        b.output.width=b.scene.canvas.width
        b.output.height=b.scene.canvas.height
      },{id,time,transition,test,room})
      for(let i=0;i<steps;i++){
        const bytes=await page.evaluate(async({path,t,id,time,room})=>{
          const b=window.bake
          const {scene,output}=b
          const {plan,r}=b.shot
          const ctx=output.getContext('2d')
          const {width:w,height:h}=output
          const draw=()=>{
            b.tourFrame(scene.camera,r,plan,path,t)
            scene.draw()
          }
          if(b.wipe&&t>=0.3){
            if(t<0.59){
              await b.prepare(id,0,room,time)
              draw()
              ctx.drawImage(scene.canvas,0,0)
            } else b.wipe=false
            await b.prepare(id,1,room,time)
          }
          draw()
          if(b.wipe&&t>=0.3){
            const f=(t-0.3)/0.29
            const x=Math.min(w,Math.round(w*f*f*(3-2*f)))
            if(x)ctx.drawImage(scene.canvas,0,0,x,h,0,0,x,h)
            ctx.fillStyle='#fff2cb'
            ctx.fillRect(x-2,0,4,h)
          }else ctx.drawImage(scene.canvas,0,0)
          return b.image(output,0.969,'image/jpeg')
        },{path,t:i/(steps-1),id,time,room})
        if(errors.length) throw Error(errors[0])
        const data=Buffer.from(bytes,'base64')
        if(test)writeFileSync('.build/shot-'+n+'-'+i+'.jpg',data)
        else if(!processVideo.stdin.write(data))await once(processVideo.stdin,'drain')
      }
    }
  }finally{processVideo?.stdin.end()}
  if(!test&&(await exit)[0]!==0)throw Error('Film encode failed')
})
if(!test) {
  const mobile=spawn('ffmpeg',['-loglevel','error','-y','-i','web/assets/film/rooms.mp4','-vf','scale=1120:-2',
    '-c:v','libx264','-crf','23','-preset','slow','-threads','12','-c:a','aac','-b:a','96k','-movflags','+faststart',
    'web/assets/film/rooms-mobile.mp4'],{stdio:'inherit'})
  if((await once(mobile,'exit'))[0]!==0)throw Error('Mobile film encode failed')
}
