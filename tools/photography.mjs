import { mkdirSync, writeFileSync, copyFileSync, symlinkSync, existsSync, rmSync } from 'node:fs'
import { build } from 'esbuild'
import { serve } from './serve.mjs'
import { launch,errorsIn } from './browser.mjs'
import { properties,projects } from '../content/world.mjs'
import { styles } from '../content/catalog.mjs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export async function viewport(run) {
  const directory='.build/photos-'+process.pid
  mkdirSync(directory,{recursive:true})
  symlinkSync(resolve('web/assets'),directory+'/assets','dir')
  copyFileSync('.build/maison.wasm',directory+'/maison.wasm')
  await build({bundle:true,format:'esm',entryPoints:['tools/viewport.js'],outfile:directory+'/render.js'})
  writeFileSync(directory+'/index.html','<!doctype html><title>Catalog camera</title><link rel="icon" href="data:,"><script type="module" src="render.js"></script>')
  const {url,server}=await serve(0,'127.0.0.1',directory)
  const browser=await launch()
  const errors=[]
  try {
    const page=await browser.newPage()
    errorsIn(page,errors)
    await page.goto(url)
    await page.waitForFunction(()=>!!window.bake)
    await run(page,errors)
    if(errors.length)throw Error(errors.slice(0,5).join('\n'))
  } finally {await browser.close();server.close();rmSync(directory,{force:true,recursive:true})}
}

async function photos(page,errors) {
  const atlas=process.argv.includes('--atlas')
  const homes=process.argv.includes('--homes')
  const overwrite=process.argv.includes('--force')
  const save=(name,base64)=>{
    if(errors.length)throw Error(errors.slice(0,3).join('\n'))
    writeFileSync(name,Buffer.from(base64,'base64'))
    console.log(name)
  }
  if(atlas){
    mkdirSync('web/assets/catalog',{recursive:true})
    for(const style of styles.keys())for(let form=0;form<4;form++){
      const name='web/assets/catalog/'+style+'-'+form+'.webp'
      if(!overwrite&&existsSync(name))continue
      const data=await page.evaluate(([s,f])=>window.bake.catalog(s,f),[style,form])
      save(name,data)
    }
  }
  if(homes){
    mkdirSync('web/assets/rooms',{recursive:true})
    for(const p of properties){
      const name='web/assets/rooms/'+p.id+'.webp'
      if(!overwrite&&existsSync(name))continue
      const data=await page.evaluate(([id,time])=>window.bake.home(id,1,0,time),[p.id,[3,9,16].includes(p.id)?17.9:[6,10].includes(p.id)?16.7:15.25])
      save(name,data)
    }
    for(const {property} of projects){
      const name='web/assets/rooms/before-'+property+'.webp'
      save(name,await page.evaluate(id=>window.bake.home(id,0,0,15.25),property))
    }
  }
}
if(process.argv[1]===fileURLToPath(import.meta.url))await viewport(photos)
