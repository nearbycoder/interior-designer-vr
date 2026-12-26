// Spatial sounds and fallbacks, made on the spot so nothing has to load before the first hammer blow.
// Positions arrive relative to the player's head, so the listener never moves.
const make={
  // click, grab, drop
  1:(f,t)=>{f.tone(t,1750,900,.03,.35,'triangle')},
  3:(f,t)=>{f.noise(t,.05,1900,1.1,.35);f.tone(t,310,470,.07,.3)},
  4:(f,t)=>{f.tone(t,210,120,.09,.5);f.noise(t,.05,700,.8,.3)},
  // hammer
  5:(f,t)=>{f.tone(t,165,58,.17,1);f.noise(t,.07,2300,.7,.75);f.noise(t+.012,.15,420,.9,.7)},
  9:(f,t)=>{[659,988,1319].forEach((n,i)=>f.tone(t+i*.085,n,n,.7,.3,'sine'))},
  10:(f,t)=>{f.tone(t,205,175,.12,.4,'triangle');f.tone(t+.11,165,140,.16,.4,'triangle')},
  11:(f,t)=>{f.noise(t,.3,520,.8,.55,1900)},
  // roller, dip, fanfare, rubble, bell, switch, page
  64:(f,t)=>{f.noise(t,.24,1250,.65,.32,800)},
  65:(f,t)=>{f.tone(t,260,620,.08,.45);f.tone(t+.07,420,240,.11,.35);f.noise(t,.12,900,2,.22)},
  66:(f,t)=>{[[523,0],[659,.12],[784,.24],[1047,.38],[1319,.4],[1568,.42]].forEach(([n,d])=>{f.tone(t+d,n,n,1.3,.26);f.tone(t+d,n*2,n*2,.5,.06)})},
  67:(f,t)=>{for(let i=0;i<9;i++)f.noise(t+i*.045+Math.random()*.03,.1,350+Math.random()*1900,1,.6-.05*i);f.tone(t,110,42,.35,.9)},
  68:(f,t)=>{[1244,2489,3135,4186].forEach((n,i)=>f.tone(t,n,n,1.7/(i+1),.4/(i+1)))},
  69:(f,t)=>{f.noise(t,.018,3800,1,.7);f.tone(t+.004,1300,700,.02,.3)},
  70:(f,t)=>{f.noise(t,.14,2700,.7,.34,1200)},
  // a step on a hard floor and on a rug
  71:(f,t)=>{f.tone(t,128,74,.075,.62);f.noise(t,.04,1500,.8,.3);f.noise(t+.052,.03,2100,.9,.14)},
  72:(f,t)=>{f.noise(t,.11,330,.7,.5,190)},
  // something heavy set down: the floor, the wood, then a rattle
  73:(f,t)=>{f.tone(t,96,41,.26,1);f.tone(t,212,120,.09,.42,'triangle');f.noise(t,.05,520,.8,.55);f.noise(t+.045,.09,1500,1.4,.13)},
  // the world outside: a few falling notes, a cricket, a breeze, and a fire indoors
  74:(f,t)=>{const n=2+Math.random()*4|0,top=2700+Math.random()*1500;for(let i=0;i<n;i++){const at=t+i*(.1+Math.random()*.09),s=top*(1-.05*i+Math.random()*.14);f.tone(at,s,s*(Math.random()<.5?1.22:.8),.06+Math.random()*.07,.34)}},
  75:(f,t)=>{for(let i=0;i<3;i++)for(let j=0;j<3;j++)f.tone(t+i*.16+j*.026,4350,4300,.019,.2)},
  76:(f,t)=>{f.swell(t,3.6,420,.5)},
  77:(f,t)=>{for(let i=0;i<1+Math.random()*3;i++)f.noise(t+Math.random()*.2,.012+Math.random()*.02,1500+Math.random()*3200,1.6,.7);f.swell(t,.7,190,.5)},
  // a visitor: one syllable of talk, a sheet whipped away, a wish come true, one clap, a star
  78:(f,t)=>{const v=[[640,1190],[420,1700],[540,980],[330,2100],[700,1500]][Math.random()*5|0],n=165*(1+Math.random()*.12);f.vowel(t,.11+Math.random()*.05,n,n*(Math.random()<.5?1.1:.9),v,.5)},
  79:(f,t)=>{f.noise(t,.34,900,.7,.6,2900);f.noise(t+.05,.3,3400,.9,.24,1200);f.swell(t,.55,700,.55)},
  80:(f,t)=>{[1568,2093,2637,3136].forEach((n,i)=>f.tone(t+i*.05,n,n,.5,.13));f.noise(t,.3,7000,1.4,.05)},
  81:(f,t)=>{f.noise(t,.035,1350,.9,.9);f.noise(t+.006,.07,2500,1.3,.35)},
  82:(f,t)=>{[784,1568,2352].forEach((n,i)=>f.tone(t,n,n,1.1/(i+1),.3/(i+1)));f.noise(t,.05,5200,1,.12)}
}
// The mix. Measured at the ear, talk leads, tools follow, feet and paper sit under them and the garden is last.
const trim={1:2.4,3:1.9,5:.9,11:3.6,64:6,70:4.2,69:2,72:4.4,75:2.2,76:1.4,77:1.3,78:4.6,79:1.2,81:5.4}
// Things that happen over and over never sound twice the same.
const loose=new Set([1,3,4,5,64,70,71,72,73,79,81])
export class Foley {
  constructor(prefs,mix=null){
    this.prefs=prefs
    this.mix=mix
    this.sources=new Map()
    if(mix)mix.spatial=this
    this.context=null
  }
  /** How much the room answers: a model on a table and a real room do not. */
  room(amount){if(this.wet&&this.wet.gain.value!==amount)this.wet.gain.value=amount}
  /** Browsers only start audio from a click, so this runs with the Enter button. */
  open(){
    try{
      // The film recorder supplies its own offline context.
      const c=this.context??=this.mix?this.mix.context:new AudioContext({latencyHint:'interactive'})
      if(!c)return
      if(!this.mix)c.resume?.()
      if(!this.hiss){
        this.hiss=c.createBuffer(1,c.sampleRate,c.sampleRate)
        const data=this.hiss.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
        // A furnished room answers for about half a second, duller as it dies away.
        const tail=c.createBuffer(2,c.sampleRate*.5,c.sampleRate)
        for(let side=0;side<2;side++){
          const d=tail.getChannelData(side)
          let soft=0
          for(let i=0;i<d.length;i++){
            const at=i/d.length
            soft+=(Math.random()*2-1-soft)*(.75-.6*at)
            d[i]=i<c.sampleRate*.006?0:soft*(1-at)**3.2
          }
        }
        this.echo=new ConvolverNode(c,{buffer:tail})
        this.wet=new GainNode(c,{gain:.2})
        // Everything meets in one limiter, so a wall coming down is loud and never crackles.
        this.limit=new DynamicsCompressorNode(c,{threshold:-8,knee:5,ratio:16,attack:.002,release:.14})
        this.bus=new GainNode(c,{gain:.6})
        this.limit.connect(this.bus).connect(this.mix?.channels.effects||c.destination)
        if(this.mix){
          this.voice=new GainNode(c,{gain:.6})
          this.voice.connect(this.mix.channels.voice)
        }
        this.air=new GainNode(c,{gain:1})
        this.air.connect(this.limit)
        this.echo.connect(this.wet).connect(this.limit)
      }
    }catch{this.context=null}
  }
  close(){
    this.cancel(true)
    this.bus?.disconnect()
    this.voice?.disconnect()
    if(this.mix)this.mix.spatial=null
    else this.context?.close?.().catch(()=>{})
    this.context=null
    this.hiss=null
  }
  finish(source,end){
    source.stop(end+.02)
    if(!this.mix)return
    this.sources.set(source,this.event)
    source.onended=()=>this.sources.delete(source)
  }
  enabled(id){
    if(id===78)return this.prefs.voice
    return this.prefs.effects&&(id<74||id>77||this.prefs.air)
  }
  // A breeze lasts several seconds. Muting a bus alone lets the old
  // room come back when a player resumes or quickly switches projects.
  cancel(all=false){
    if(!this.sources.size)return
    const c=this.context,t=c.currentTime
    for(const [source,{id,volume}] of this.sources){
      if(!all&&this.mix.audible&&this.enabled(id))continue
      volume.gain.setTargetAtTime(0,t,.005)
      source.stop(c.state==='running'?t+.03:t)
      this.sources.delete(source)
    }
  }
  envelope(at,length,gain){
    const g=this.context.createGain()
    g.gain.setValueAtTime(0.0001,at)
    g.gain.exponentialRampToValueAtTime(gain,at+.004)
    g.gain.exponentialRampToValueAtTime(0.0001,at+length)
    g.connect(this.out)
    return g
  }
  /** A slow rise and fall of air. */
  swell(at,length,frequency,gain){
    const c=this.context,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain()
    s.buffer=this.hiss;s.loop=true
    f.type='lowpass';f.frequency.value=frequency*this.pitch
    g.gain.setValueAtTime(0.0001,at)
    g.gain.linearRampToValueAtTime(gain,at+length*.42)
    g.gain.linearRampToValueAtTime(0.0001,at+length)
    s.connect(f).connect(g).connect(this.out)
    s.start(at,Math.random()*.7);this.finish(s,at+length)
  }
  tone(at,from,to,length,gain,type='sine'){
    const o=this.context.createOscillator()
    o.type=type
    o.frequency.setValueAtTime(from*this.pitch,at)
    o.frequency.exponentialRampToValueAtTime(to*this.pitch,at+length)
    o.connect(this.envelope(at,length,gain))
    o.start(at);this.finish(o,at+length)
  }
  /** A hummed vowel: a soft buzz through two resonances of the mouth. */
  vowel(at,length,from,to,formants,gain){
    const c=this.context,o=c.createOscillator(),g=c.createGain()
    o.type='sawtooth'
    o.frequency.setValueAtTime(from*this.pitch,at)
    o.frequency.linearRampToValueAtTime(to*this.pitch,at+length)
    g.gain.setValueAtTime(0.0001,at)
    g.gain.linearRampToValueAtTime(gain,at+.025)
    g.gain.linearRampToValueAtTime(0.0001,at+length)
    formants.forEach((n,i)=>{
      const f=c.createBiquadFilter(),part=c.createGain()
      f.type='bandpass';f.Q.value=i?9:5;f.frequency.value=n*(.75+.25*this.pitch)
      part.gain.value=i?.5:1.1
      o.connect(f).connect(part).connect(g)
    })
    g.connect(this.out)
    o.start(at);this.finish(o,at+length)
  }
  noise(at,length,frequency,q,gain,sweep=frequency){
    const c=this.context,s=c.createBufferSource(),f=c.createBiquadFilter()
    s.buffer=this.hiss;s.loop=true
    f.type='bandpass';f.Q.value=q
    f.frequency.setValueAtTime(frequency*this.pitch,at)
    f.frequency.exponentialRampToValueAtTime(sweep*this.pitch,at+length)
    s.connect(f).connect(this.envelope(at,length,gain))
    s.start(at,Math.random()*.7);this.finish(s,at+length)
  }
  play(id,gain,pitch,x,y,z){
    // Fitted pieces keep their light or heavy impact if the recording
    // isn't ready, including when rendering the film offline.
    const fitted=id===83||id===84
    if(fitted)id=id===83?4:73
    if(this.mix){
      if(!this.mix.audible||!this.enabled(id))return
      // A long swipe reports several patches per roller pass. Avoid
      // building another HRTF panner for a sound that's still playing.
      if(id===64&&this.mix.playing.has('roller'))return
      if(!this.context)this.open()
    }
    const c=this.context
    if(!c||!this.prefs.sound||!make[id]||id>=74&&id<=77&&this.prefs.air===false)return
    const volume=c.createGain()
    volume.gain.value=Math.min(1,gain)*.62*(trim[id]??1)
    const outside=id>=74&&id<=77,client=id===78&&this.mix
    const to=client?this.voice:outside?this.air:this.limit
    if(id===78){
      // The garden steps back while someone is talking.
      const g=this.air.gain,t=c.currentTime
      g.cancelScheduledValues(t);g.setTargetAtTime(.35,t,.08);g.setTargetAtTime(1,t+.9,.7)
    }
    if(typeof PannerNode!=='undefined'&&Number.isFinite(x+y+z)){
      const p=new PannerNode(c,{panningModel:'HRTF',distanceModel:'inverse',refDistance:.8,rolloffFactor:.7,positionX:x,positionY:y,positionZ:z})
      volume.connect(p).connect(to)
    }else volume.connect(to)
    if(!outside&&!client)volume.connect(this.echo)
    this.out=volume
    this.pitch=(pitch||1)*(loose.has(id)?.96+.08*Math.random():1)
    if(this.mix){
      if(id===64&&this.mix.play('roller',volume,this.pitch))return
      if(fitted&&this.mix.play('snap',volume,this.pitch)){
        volume.gain.value*=2.6
        return
      }
      this.event={id,volume}
    }
    make[id](this,c.currentTime+.002)
  }
}
