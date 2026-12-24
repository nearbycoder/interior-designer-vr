import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {viewport} from './photography.mjs'
import {headset,scenes,soundtrack} from './headset.mjs'
import {mkdirSync,writeFileSync,rmSync} from 'node:fs'

// Every picture is made on its own, so the result is independent of the build machine's refresh rate.
// Rooms: property, hour, camera path, duration, optional room. Names are scenes from the headset.
const shots=[
  [5,15.42,0,3],
  'meet','hammer','paint','sheets','gasp','stars',
  [4,15.83,0,2.5],
  [3,18.06,0,2.5],
  [5,15.4,2,3],
  [5,19.65,4,4],
]
const fps=24
const lengths=shots.map(s=>Math.round((typeof s==='string'?scenes[s].seconds:s[3])*fps))
const starts=lengths.map((_,i)=>lengths.slice(0,i).reduce((a,b)=>a+b,0))
const total=starts.at(-1)+lengths.at(-1),seconds=total/fps
const folder='.build/film'
rmSync(folder,{recursive:true,force:true})
mkdirSync(folder,{recursive:true})
mkdirSync('web/assets/film',{recursive:true})
const keep=(shot,n,data)=>writeFileSync(folder+'/'+String(starts[shot]+n).padStart(5,'0')+'.jpg',data)

const rooms=()=>viewport(async(page,errors)=>{
  for(const [n,shot] of shots.entries()){
    if(typeof shot==='string')continue
    const [id,time,path,,room=0]=shot
    await page.evaluate(async({id,time,room})=>{
      const b=window.bake
      b.scene.size(1920,1080)
      b.shot=await b.prepare(id,1,room,time)
    },{id,time,room})
    for(let i=0;i<lengths[n];i++){
      const bytes=await page.evaluate(({path,t})=>{
        const {scene,shot,tourFrame,image}=window.bake
        tourFrame(scene.camera,shot.r,shot.plan,path,t)
        scene.draw()
        return image(scene.canvas,0.969,'image/jpeg')
      },{path,t:i/(lengths[n]-1)})
      if(errors.length)throw Error(errors[0])
      keep(n,i,Buffer.from(bytes,'base64'))
    }
    console.log('Room '+id)
  }
})
const visit=()=>headset(async(film,page)=>{
  const heard=[]
  for(const [n,shot] of shots.entries()){
    if(typeof shot!=='string')continue
    for(const [t,...sound] of await film(shot,(data,i)=>keep(n,i,data)))heard.push([t+starts[n]/fps,...sound])
    console.log('Scene '+shot)
  }
  writeFileSync(folder+'/sound.wav',await soundtrack(page,heard,seconds))
})
await Promise.all([rooms(),visit()])

const encode=async args=>{if((await once(spawn('ffmpeg',['-loglevel','error','-y',...args],{stdio:'inherit'}),'exit'))[0]!==0)throw Error('Film encode failed')}
await encode(['-framerate',String(fps),'-i',folder+'/%05d.jpg','-i','web/assets/audio/ambience.mp3','-i',folder+'/sound.wav',
  '-filter_complex','[1:a]volume=0.5,afade=t=in:st=0:d=1,afade=t=out:st='+(seconds-3)+':d=3[bed];[2:a]aresample=44100,volume=1.5[game];[bed][game]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9[sound]',
  '-map','0:v','-map','[sound]','-t',String(seconds),'-c:v','libx264','-crf','20','-maxrate','7600k','-bufsize','9600k','-preset','slow','-threads','12',
  '-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,fade=t=in:d=0.3,fade=t=out:st='+(seconds-.45)+':d=0.45',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','-c:a','aac','-b:a','144k','web/assets/film/rooms.mp4'])
await encode(['-i','web/assets/film/rooms.mp4','-vf','scale=1120:-2','-c:v','libx264','-crf','23','-preset','slow','-threads','12',
  '-c:a','aac','-b:a','96k','-movflags','+faststart','web/assets/film/rooms-mobile.mp4'])
