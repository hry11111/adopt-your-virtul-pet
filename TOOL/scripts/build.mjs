import { mkdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('../', import.meta.url))
await mkdir(`${root}vendor`, { recursive: true })
await build({
  entryPoints: [`${root}scripts/vendor-entry.mjs`],
  outfile: `${root}vendor/toolbox-deps.js`,
  bundle: true,
  format: 'iife',
  globalName: 'ToolboxDeps',
  target: 'es2022',
  minify: true,
  legalComments: 'eof',
})
for (const [name, license] of [
  ['date-fns', 'LICENSE.md'],
  ['uqr', 'LICENSE'],
  ['valibot', 'LICENSE.md'],
]) {
  await copyFile(
    `${root}node_modules/${name}/${license}`,
    `${root}vendor/${name}-license.txt`,
  )
}
console.log('Offline dependencies built.')
