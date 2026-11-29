const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { execFile } = require('node:child_process')

const root = __dirname
const port = Number(process.env.PORT || 4178)
const allowed = new Set([
  'index.html',
  'styles.css',
  'app.js',
  'core.js',
  'audio.js',
  'vendor/toolbox-deps.js',
])
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
}
const server = http.createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405).end('Method not allowed')
    return
  }
  let file
  try {
    file =
      decodeURIComponent(
        new URL(request.url, 'http://localhost').pathname,
      ).slice(1) || 'index.html'
  } catch {
    response.writeHead(400).end('Bad request')
    return
  }
  if (!allowed.has(file)) {
    response.writeHead(404).end('Not found')
    return
  }
  const fullPath = path.join(root, file)
  fs.stat(fullPath, (error, stat) => {
    if (error) {
      response.writeHead(404).end('Not found')
      return
    }
    response.writeHead(200, {
      'Content-Type': mime[path.extname(file)],
      'Content-Length': stat.size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    })
    if (request.method === 'HEAD') response.end()
    else
      fs.createReadStream(fullPath)
        .on('error', () => response.destroy())
        .pipe(response)
  })
})
server.on('error', (error) => {
  console.error(`Cannot start toolbox: ${error.message}`)
  process.exitCode = 1
})
server.listen(port, '127.0.0.1', () => {
  const url = `http://localhost:${port}`
  console.log(`WorkBuddy tools: ${url}`)
  if (process.argv.includes('--open') && process.platform === 'win32') {
    execFile(
      'rundll32.exe',
      ['url.dll,FileProtocolHandler', url],
      { windowsHide: true },
      (error) => {
        if (error) console.error('Open the printed address in your browser.')
      },
    )
  }
})
