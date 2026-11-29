import { readFile, writeFile } from 'node:fs/promises'

const root = new URL('./', import.meta.url)
const read = async name => (await readFile(new URL(name, root), 'utf8')).replace(/\r\n/g, '\n')
let html = await read('index.html')
let css = `${await read('styles.css')}\n${(await read('courtyard.css')).replace(/^@import.*$/gm, '')}`
let script = (await Promise.all(['protagonist.js', 'content.js', 'engine.js', 'ui.js', 'app.js'].map(async name =>
  (await read(name)).replace(/^import .*;\n/gm, '').replace(/^export /gm, '')))).join('\n')
for (const [name, mime] of [['wb-tea.png', 'image/png'], ['courtyard.png', 'image/png'], ['action-frame.svg', 'image/svg+xml']]) {
  const bytes = await readFile(new URL(`assets/${name}`, root))
  const url = `data:${mime};base64,${bytes.toString('base64')}`
  script = script.replaceAll(`./assets/${name}`, url)
  css = css.replaceAll(`./assets/${name}`, url)
}
// Reloading the game logo keeps the embedded document and its current save.
script = script.replace('href="./"', 'href="#"')
html = html.replace('<link rel="stylesheet" href="./courtyard.css">', () => `<style>${css}</style>`)
html = html.replace('<script type="module" src="./app.js"></script>', () => `<script type="module">\n${script}\n</script>`)
await writeFile(new URL('../../apps/stage-tamagotchi/src/renderer/widgets/mountain-teahouse/game.html', root), html)
await writeFile(new URL('game.html', root), html)
console.log('Built the offline mountain tea house widget.')
