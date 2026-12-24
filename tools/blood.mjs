import { execFileSync } from 'node:child_process'
import { homedir,tmpdir } from 'node:os'
import { mkdtempSync,rmSync } from 'node:fs'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))
export const env = {
  ...process.env,
  PATH: [process.env.PATH, join(homedir(), '.blood/bin'), '/opt/homebrew/opt/lld/bin'].join(delimiter)
}
// Blood can partition a program differently after incremental edits and the
// linker includes temporary filenames in its optional debug names. Use a fresh
// compiler store for releases. Keep the user's local incremental store intact.
export function buildWasm(path,dev=false) {
  const args=['build','game','--target','wasm32-unknown-unknown','--emit','cdylib','--release','--opt','3']
  if(dev)return blood(...args,'--symbols','-o',path)
  const db=mkdtempSync(join(tmpdir(),'maison-blood-'))
  try {blood('--db',db,...args,'-o',path)}
  finally {rmSync(db,{recursive:true,force:true})}
}
export function blood(...args) {
  execFileSync('blood', args, { cwd: root, env, stdio: 'inherit' })
}
if (fileURLToPath(import.meta.url) === process.argv[1]) blood(...process.argv.slice(2))
