// Local original recordings, started after a user action. The ambient track is opt-in.
export class Sound {
  constructor(prefs) { this.prefs=prefs; this.cache=new Map();this.active=false }
  load(name) {
    if(!this.cache.has(name)){
      const a=new Audio('assets/audio/'+name+'.mp3')
      a.preload='auto'
      this.cache.set(name,a)
    }
    return this.cache.get(name)
  }
  play(name='select'){
    if(!this.prefs.sound||!this.active||document.hidden)return
    const a=this.load(name)
    a.volume=name==='reveal'?0.39:name==='select'?0.19:0.33
    a.currentTime=0
    a.play().catch(()=>{})
  }
  update(active=this.active) {
    this.active=active
    if(this.prefs.ambient&&active&&!document.hidden){
      const a=this.load('ambience')
      a.loop=true
      a.volume=0.24
      a.play().catch(()=>{})
    }else this.cache.get('ambience')?.pause()
    if(!active||document.hidden)for(const a of this.cache.values())a.pause()
  }
}
