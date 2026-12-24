import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url))
export const env = {
  ...process.env,
  PATH: [process.env.PATH, join(homedir(), '.blood/bin'), '/opt/homebrew/opt/lld/bin'].join(delimiter)
}
export function blood(...args) {
  execFileSync('blood', args, { cwd: root, env, stdio: 'inherit' })
}
if (fileURLToPath(import.meta.url) === process.argv[1]) blood(...process.argv.slice(2))
