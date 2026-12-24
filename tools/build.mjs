import { symbols } from './icons.mjs'
import { build } from 'esbuild'
import { cpSync, mkdirSync, rmSync, existsSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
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
  if(existsSync('web/index.html')) {
    const html=readFileSync('web/index.html','utf8')
    writeFileSync('dist/index.html',html.replace('<!--symbols-->',symbols()))
  }
  return build({ entryPoints:{app:entry},outdir:'dist',bundle:true,splitting:true,format:'esm',
    chunkNames:'lib/[name]-[hash]',minify:!dev,sourcemap:dev,target:['es2022'],external:['assets/*'],logLevel:'info',
    legalComments:'linked',loader:{'.svg':'text'}})
}
if(process.argv[1]===fileURLToPath(import.meta.url))await compile({fast:process.argv.includes('--fast'),dev:process.argv.includes('--dev')})
