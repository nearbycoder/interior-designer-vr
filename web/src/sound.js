import {effects,effectTracks,lines,tools,matchLine,reviewLine} from './recordings.js'

const level=n=>Number.isFinite(n)?Math.max(0,Math.min(n,100))/100:1
const music='window-seat'

/** One mixer for the editor and the headset. Only a gesture unlocks it.
 * Decoding is asynchronous. A late tool sound never follows the next edit. */
export class Sound {
  constructor(prefs){
    this.prefs=prefs
    this.active=false
    this.focused=true
    this.immersive=null
    this.buffers=new Map()
    this.loading=new Map()
    this.playing=new Map()
    this.take={}
    this.feedback=0
    this.position=0
    this.show=()=>{}
  }
  get visible(){return this.active&&!globalThis.document?.hidden&&(this.immersive??this.focused)}
  get audible(){return !!(this.visible&&this.unlocked&&this.prefs.sound&&this.context?.state==='running')}
  unlock(){
    if(!this.active)return
    if(this.unlocked&&(!this.context||this.context.state==='running'))return
    this.unlocked=true
    this.update()
  }
  open(){
    if(!this.context){
      const c=new AudioContext({latencyHint:'interactive'})
      const limit=c.createDynamicsCompressor()
      limit.threshold.value=-7
      limit.knee.value=5
      limit.ratio.value=14
      limit.attack.value=.003
      limit.release.value=.15
      limit.connect(c.destination)
      this.channels={}
      for(const key of ['effects','voice','music','ambient']){
        const bus=this.channels[key]=c.createGain()
        bus.gain.value=0
        bus.connect(limit)
      }
      this.context=c
      c.onstatechange=()=>{
        // A phone can interrupt a running context. Discard one-shots
        // immediately instead of queuing them for the next gesture.
        if(c.state==='running')this.update()
        else this.pause()
      }
    }
    if(this.context.state!=='running')this.context.resume().catch(()=>{})
  }
  load(name){
    if(!this.loading.has(name)){
      const request=fetch('assets/audio/'+name+'.mp3').then(r=>{
        if(!r.ok)throw Error('Audio unavailable')
        return r.arrayBuffer()
      }).then(data=>this.context.decodeAudioData(data)).then(buffer=>{
        this.buffers.set(name,buffer)
        if(name===music||name==='ambience')this.beds()
        return buffer
      }).catch(()=>{this.loading.delete(name)})
      this.loading.set(name,request)
    }
    return this.loading.get(name)
  }
  levels(){
    if(!this.context)return
    const c=this.context,p=this.prefs,duck=p.voice&&(this.client||this.playing.has('partner'))
    const levels={effects:level(p.effects)*(duck?.65:1),voice:level(p.voice),
      music:level(p.music)*(duck?.17:.76),ambient:p.ambient?(duck?.08:.24):0}
    for(const [key,bus] of Object.entries(this.channels)){
      const value=this.audible?levels[key]:0
      bus.gain.setTargetAtTime(value,c.currentTime,!value?.004:duck?.03:.09)
    }
  }
  /** A source has a single owner, even if its old onended event arrives late. */
  start(key,buffer,to,gain=1,rate=1,offset=0,length){
    const c=this.context,t=c.currentTime
    const source=c.createBufferSource(),amp=c.createGain()
    source.buffer=buffer
    source.loop=key==='ambience'
    source.playbackRate.value=rate
    if(offset>0&&key===music){
      amp.gain.setValueAtTime(0,t)
      amp.gain.linearRampToValueAtTime(gain,t+.03)
    }else amp.gain.value=gain
    source.connect(amp).connect(to)
    const clip={source,amp,at:t}
    source.onended=()=>{
      source.disconnect()
      amp.disconnect()
      if(this.playing.get(key)!==clip)return
      this.playing.delete(key)
      if(key===music)this.position=Infinity
      if(key==='partner')this.levels()
    }
    this.playing.set(key,clip)
    source.start(t,offset,length)
  }
  stop(key){
    const clip=this.playing.get(key)
    if(!clip)return
    this.playing.delete(key)
    const t=this.context.currentTime
    if(key===music)this.position+=Math.max(0,t-clip.at)
    clip.amp.gain.cancelScheduledValues(t)
    clip.amp.gain.setTargetAtTime(0,t,.005)
    clip.source.stop(this.context.state==='running'?t+.03:t)
    if(key==='partner')this.levels()
  }
  beds(){
    if(!this.audible)return
    const score=this.buffers.get(music),air=this.buffers.get('ambience')
    if(this.project&&this.prefs.music&&score&&this.position<score.duration&&!this.playing.has(music)){
      this.start(music,score,this.channels.music,1,1,this.position)
    }
    if(this.prefs.ambient&&air&&!this.playing.has('ambience'))this.start('ambience',air,this.channels.ambient)
  }
  update(active=this.active){
    this.active=active
    const p=this.prefs
    if(this.visible&&p.sound&&this.unlocked){
      try{this.open()}catch{/* Without Web Audio the printed cues still work. */}
    }
    if(!this.visible)return this.pause()
    this.spatial?.cancel()
    if(!this.audible||!p.voice){
      if(this.line)this.line.cancelled=true
      this.stop('partner')
    }
    if(!this.audible||!p.music)this.stop(music)
    if(!this.audible||!p.ambient)this.stop('ambience')
    if(!this.audible||!p.effects)this.stopEffects()
    this.levels()
    if(!this.audible)return
    if(p.effects)for(const name of effectTracks)this.load(name)
    if(p.voice)this.load('partner')
    if(p.music)this.load(music)
    if(p.ambient)this.load('ambience')
    this.beds()
  }
  stopEffects(){
    for(const key of this.playing.keys())if(key in effects)this.stop(key)
  }
  pause(){
    this.stopSpeech()
    this.spatial?.cancel(true)
    this.stopEffects()
    this.stop(music)
    this.stop('ambience')
    this.levels()
  }
  headset(visible){
    if(visible===this.immersive)return
    this.stopSpeech()
    this.stopEffects()
    if(visible===null)this.client=false
    this.immersive=visible
    this.update()
  }
  begin(project){
    this.stopSpeech()
    this.stopEffects()
    this.spatial?.cancel(true)
    this.client=false
    this.matched=false
    this.stop(music)
    this.project=project
    this.position=0
    this.levels()
    this.beds()
  }
  /** Dry close-up sounds in the editor, positioned through Foley in XR.
   * False asks the caller to use its local fallback while the bank loads. */
  play(name='select',to,rate=1){
    if(!this.audible||!this.prefs.effects||!(name in effects))return false
    this.feedback++
    const cuts=tools[name]
    const buffer=this.buffers.get(cuts?'finishing':name)
    if(!buffer){
      if(!to&&cuts)this.play(({roller:'paint',snap:'place',shutter:'select'})[name])
      return false
    }
    if(this.playing.has(name)){
      if(name==='roller'||this.context.currentTime-this.playing.get(name).at<.08)return true
      this.stop(name)
    }
    const index=this.take[name]||0
    const [offset,length]=cuts?cuts[index]:[0]
    if(cuts)this.take[name]=(index+1)%cuts.length
    this.start(name,buffer,to||this.channels.effects,effects[name],rate,offset,length)
    return true
  }
  stopSpeech(){
    clearTimeout(this.reviewTimer)
    clearTimeout(this.captionTimer)
    this.stop('partner')
    if(this.line){this.line=null;this.show('')}
  }
  dialogue(active){
    this.stopSpeech()
    this.client=active
    this.levels()
  }
  progress(plan,was,now,op){
    const key=this.line?.key
    if(key==='detail'&&now.personal!==100||key==='list'&&now.requirements!==100)this.stopSpeech()
    this.say(matchLine(plan,was,now,op))
  }
  say(key){
    if(!key||!this.visible||this.client||this.line)return
    const match=key==='detail'||key==='list'
    if(match&&this.matched)return
    if(match)this.matched=true
    const [offset,length,text]=lines[key]
    const line=this.line={key,when:performance.now()}
    this.show(text)
    const dismiss=()=>{this.captionTimer=setTimeout(()=>this.stopSpeech(),(length+.35)*1000)}
    dismiss()
    if(!this.audible||!this.prefs.voice)return
    this.load('partner').then(buffer=>{
      if(!buffer||line.cancelled||!this.audible||!this.prefs.voice||line!==this.line||performance.now()-line.when>700)return
      clearTimeout(this.captionTimer)
      dismiss()
      this.start('partner',buffer,this.channels.voice,1,1,offset,length)
      this.levels()
    })
  }
  review(report,delay=1600){
    this.stopSpeech()
    if(this.visible)this.reviewTimer=setTimeout(()=>this.say(reviewLine(report)),delay)
  }
}
