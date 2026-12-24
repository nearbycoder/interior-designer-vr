// Rebuild outside the checkout without the compiler's store or earlier outputs.
// Use the dependencies already fetched to keep this step independent of the network.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {env,root} from './blood.mjs'

process.chdir(root)
const original=JSON.parse(readFileSync('dist/build.json','utf8')).files
const target=mkdtempSync(join(tmpdir(),'maison-'))
const source=['workspace.blood','package.lock','package.json','package-lock.json','.blood/pkgs',
  'engine','game','tools','assets','content','host','web','node_modules']
try{
  for(const name of source){
    cpSync(name,join(target,name),{recursive:true,verbatimSymlinks:true})
  }
  for(const tool of ['build','check-site']){
    execFileSync(process.execPath,['tools/'+tool+'.mjs'],{cwd:target,env,stdio:'inherit'})
  }
  const repeat=JSON.parse(readFileSync(join(target,'dist/build.json'),'utf8')).files
  const changed=Array.from(new Set([...Object.keys(original),...Object.keys(repeat)]))
    .filter(path=>original[path]?.sha256!==repeat[path]?.sha256)
  assert.deepEqual(changed,[],'Files changed during an isolated build with the same toolchain')
  console.log('Reproducible build verified for all '+Object.keys(repeat).length+' files')
}finally{
  rmSync(target,{recursive:true,force:true})
}
