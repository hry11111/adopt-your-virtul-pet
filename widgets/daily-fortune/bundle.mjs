import { readFile, writeFile } from 'node:fs/promises'

/**
 * Packages the dependency-free game for the Electron iframe.
 *
 * Call stack:
 * bundle.mjs
 *   -> read standalone sources
 *   -> inline CSS, modules, and character assets
 *   -> write the widget document
 */
const source = new URL('./src/', import.meta.url)
// Canonical newlines keep the generated document identical on Windows and Linux.
const readSource = async name => (await readFile(new URL(name, source), 'utf8')).replace(/\r\n/g, '\n')
let html = await readSource('index.html')
const css = await readSource('styles.css')
const scripts = await Promise.all(['content.js', 'engine.js', 'app.js'].map(async name =>
  (await readSource(name))
    .replace(/^import .*;\r?\n/gm, '')
    .replace(/^export /gm, '')))
const image = await readFile(new URL('assets/wb.png', source))
const icon = await readSource('assets/favicon.svg')
html = html.replace('./assets/wb.png', `data:image/png;base64,${image.toString('base64')}`)
html = html.replace('./assets/favicon.svg', `data:image/svg+xml,${encodeURIComponent(icon)}`)
html = html.replace('<link rel="stylesheet" href="./styles.css">', () => `<style>${css}</style>`)
html = html.replace('<script type="module" src="./app.js"></script>', () => `<script type="module">\n${scripts.join('\n')}\n</script>`)
// The host owns window drag, pin, and close controls above the embedded page.
html = html.replace('<body>', '<body class="embedded">')
await writeFile(new URL('../../apps/stage-tamagotchi/src/renderer/widgets/daily-fortune/game.html', import.meta.url), html)
console.log('Built the offline daily fortune widget.')
