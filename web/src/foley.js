// Tool sounds, made on the spot so nothing has to load before the first hammer blow.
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
  72:(f,t)=>{f.noise(t,.11,330,.7,.5,190)}
}
export class Foley {
  constructor(prefs){
    this.prefs=prefs
    this.context=null
  }
  /** Browsers only start audio from a click, so this runs with the Enter button. */
  open(){
    try{
      const c=this.context??=new AudioContext({latencyHint:'interactive'})
      c.resume?.()
      if(!this.hiss){
        this.hiss=c.createBuffer(1,c.sampleRate,c.sampleRate)
        const data=this.hiss.getChannelData(0)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      }
    }catch{this.context=null}
  }
  close(){this.context?.close?.().catch(()=>{});this.context=null;this.hiss=null}
  envelope(at,length,gain){
    const g=this.context.createGain()
    g.gain.setValueAtTime(0.0001,at)
    g.gain.exponentialRampToValueAtTime(gain,at+.004)
    g.gain.exponentialRampToValueAtTime(0.0001,at+length)
    g.connect(this.out)
    return g
  }
  tone(at,from,to,length,gain,type='sine'){
    const o=this.context.createOscillator()
    o.type=type
    o.frequency.setValueAtTime(from*this.pitch,at)
    o.frequency.exponentialRampToValueAtTime(to*this.pitch,at+length)
    o.connect(this.envelope(at,length,gain))
    o.start(at);o.stop(at+length+.02)
  }
  noise(at,length,frequency,q,gain,sweep=frequency){
    const c=this.context,s=c.createBufferSource(),f=c.createBiquadFilter()
    s.buffer=this.hiss;s.loop=true
    f.type='bandpass';f.Q.value=q
    f.frequency.setValueAtTime(frequency*this.pitch,at)
    f.frequency.exponentialRampToValueAtTime(sweep*this.pitch,at+length)
    s.connect(f).connect(this.envelope(at,length,gain))
    s.start(at,Math.random()*.7);s.stop(at+length+.02)
  }
  play(id,gain,pitch,x,y,z){
    const c=this.context
    if(!c||!this.prefs.sound||!make[id])return
    const volume=c.createGain()
    volume.gain.value=Math.min(1,gain)*.62
    if(Number.isFinite(x+y+z)){
      const p=new PannerNode(c,{panningModel:'HRTF',distanceModel:'inverse',refDistance:.8,rolloffFactor:.7,positionX:x,positionY:y,positionZ:z})
      volume.connect(p).connect(c.destination)
    }else volume.connect(c.destination)
    this.out=volume
    this.pitch=pitch||1
    make[id](this,c.currentTime+.002)
  }
}
