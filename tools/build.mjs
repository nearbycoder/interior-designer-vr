import { symbols } from './icons.mjs'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, rmSync, existsSync, copyFileSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { blood,root } from './blood.mjs'
import { fileURLToPath } from 'node:url'
import './catalog.mjs'

export async function compile({fast=false,dev=false,entry='web/src/main.js'}={}) {
  process.chdir(root)
  mkdirSync('.build',{recursive:true})
  if(!fast||!existsSync('.build/maison.wasm')){
    blood('build','game','--target','wasm32-unknown-unknown','--emit','cdylib','--symbols','-o','.build/maison.wasm')
  }
  rmSync('dist',{recursive:true,force:true})
  mkdirSync('dist',{recursive:true})
  cpSync('web/assets','dist/assets',{recursive:true})
  copyFileSync('.build/maison.wasm','dist/maison.wasm')
  for(const file of ['index.html','icon.svg','manifest.webmanifest','sw.js','robots.txt','404.html']){
    if(existsSync('web/'+file))copyFileSync('web/'+file,'dist/'+file)
  }
  // A stale Blood module paired with a new editor can have a different command table.
  // Use content keys for stable entry filenames and keep the split chunks hashed.
  const digest=path=>createHash('sha256').update(readFileSync('dist/'+path)).digest('hex')
  const versioned=path=>path+'?v='+digest(path).slice(0,16)
  const result=await build({entryPoints:{app:entry},outdir:'dist',bundle:true,splitting:true,format:'esm',
    logOverride:{'duplicate-class-member':'error','duplicate-object-key':'error','duplicate-case':'error'},
    define:{__MAISON_URL__:JSON.stringify(versioned('maison.wasm'))},
    chunkNames:'lib/[name]-[hash]',minify:!dev,sourcemap:dev,target:['es2022'],external:['assets/*'],logLevel:'info',
    legalComments:'linked',loader:{'.svg':'text'}})
  if(existsSync('web/index.html')) {
    const html=readFileSync('web/index.html','utf8')
    writeFileSync('dist/index.html',html.replace('<!--symbols-->',symbols())
      .replace('href="app.css"','href="'+versioned('app.css')+'"')
      .replace('src="app.js"','src="'+versioned('app.js')+'"'))
  }
  // Deterministic, host-independent inventory for reproducibility checks.
  const files={}
  for(const rel of readdirSync('dist',{recursive:true}).map(s=>s.replaceAll('\\','/')).sort()){
    const stat=statSync('dist/'+rel)
    if(stat.isFile())files[rel]={size:stat.size,sha256:digest(rel)}
  }
  writeFileSync('dist/build.json',JSON.stringify({files},null,2)+'\n')
  return result
}
if(process.argv[1]===fileURLToPath(import.meta.url))await compile({fast:process.argv.includes('--fast'),dev:process.argv.includes('--dev')})
