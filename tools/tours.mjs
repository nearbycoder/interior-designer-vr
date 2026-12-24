import {mkdirSync,writeFileSync} from 'node:fs'
import {viewport} from './photography.mjs'
import {properties} from '../content/world.mjs'

const villa=properties[5]
mkdirSync('web/assets/tour',{recursive:true})
await viewport(async page=>{
  for(let room=0;room<villa.count;room++){
    // Render the finished room first. Every take shares its exact camera pose.
    for(const [label,time,variant] of [['day',16.2,1],['dusk',19.55,1],['before',16.2,0]]){
      const base64=await page.evaluate(args=>window.bake.panorama(...args),[villa.id,room,time,3072,variant])
      const file='web/assets/tour/'+room+'-'+label+'.jpg'
      writeFileSync(file,Buffer.from(base64,'base64'))
      console.log(file)
    }
  }
})
