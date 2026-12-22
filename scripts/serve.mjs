import { createServer } from 'node:http'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { readFile, realpath } from 'node:fs/promises'
import path from 'node:path'

const types = {
  html: 'text/html',
  js: 'text/javascript',
  woff2: 'font/woff2',
  mp3: 'audio/mpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  css: 'text/css',
  png: 'image/png',
  svg: 'image/svg+xml',
}
export async function serve(port = 0, root = 'dist') {
  const folder = await realpath(root)
  const server = createServer(async (request, response) => {
    try {
      if (!['HEAD', 'GET'].includes(request.method)) {
        response.writeHead(405).end()
        return
      }
      let key = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
      if (key.endsWith('/')) key += 'index.html'
      const file = await realpath(path.join(folder, key))
      const type = types[path.extname(file).slice(1)]
      if (!file.startsWith(folder + path.sep) || !type) throw new Error()
      const data = await readFile(file)
      response.writeHead(200, {
        'Content-Type': type,
        'Content-Length': data.length,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      response.end(request.method === 'HEAD' ? undefined : data)
    } catch {
      response.writeHead(404).end('Missing file')
    }
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/' }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.argv.push('--quick')
  await import('./build.mjs')
  const { url } = await serve(Number(process.env.PORT || 4173))
  console.log('Bloodknell running at ' + url)
}
