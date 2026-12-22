import fs from 'node:fs'
import path from 'node:path'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { ids } from '../src/cast.js'
import { voiceLines } from '../src/story.js'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const read = (f) => fs.readFileSync(f, 'utf8')
const demo = process.argv.includes('--studio')
const fast = process.argv.includes('--quick')
const release = process.argv.includes('--release')
// The voice master exports constant 64 kbps MP3. Encoded duration includes
// decoder padding. Keep the opposing line from interrupting the final words.
const durations = Object.fromEntries(
  Object.keys(voiceLines).map((k) => [k, Math.ceil(fs.statSync('assets/audio/' + k + '.mp3').size / 8)])
)
const atlas = Object.fromEntries(ids.map((id) => [id, JSON.parse(read('assets/sprites/' + id + '.json'))]))
const entry = demo ? 'scripts/studio.js' : 'src/main.js'
const { outputFiles } = await build({
  entryPoints: [entry],
  write: false,
  bundle: true,
  format: 'iife',
  target: ['chrome96', 'safari15.4', 'firefox102'],
  minify: release,
  legalComments: 'none',
  define: { __VOICE_MS__: JSON.stringify(durations) },
  plugins: [
    {
      name: 'atlas',
      setup(b) {
        b.onResolve({ filter: /^bloodknell:atlas$/ }, () => ({ path: 'atlas', namespace: 'bk' }))
        b.onLoad({ filter: /.*/, namespace: 'bk' }, () => ({
          loader: 'json',
          contents: JSON.stringify(atlas),
        }))
      },
    },
  ],
})
const js = outputFiles[0].text
const phaser = read('node_modules/phaser/dist/phaser.min.js')
const fileTypes = {
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
const files = fs
  .readdirSync('assets', { recursive: true })
  .filter((f) => fileTypes[path.extname(f)])
  .sort()
const asUrl = (f) =>
  'data:' + fileTypes[path.extname(f)] + ';base64,' + fs.readFileSync('assets/' + f).toString('base64')
const assets = Object.fromEntries(files.map((f) => [f, './assets/' + f]))
const html = demo ? read('scripts/studio.html') : read('src/index.html')
const css = demo ? '' : read('src/ui.css')
const notices = fs
  .readdirSync('licenses')
  .sort()
  .map((f) => f + '\n' + read('licenses/' + f))
  .join('\n\n')
function page(map, inline) {
  const style = css.replace(/asset\(([^)]+)\)/g, (_, file) => {
    if (!map[file]) throw new Error('Unknown CSS asset ' + file)
    if (file.startsWith('font/')) return 'url("' + map[file] + '")'
    return 'var(--' + file.replace(/[./]/g, '-') + ')'
  })
  const names = [
    ...new Set(
      Array.from(css.matchAll(/asset\(([^)]+)\)/g), (m) => m[1]).filter((k) => !k.startsWith('font/'))
    ),
  ]
  const links =
    ':root{' + names.map((k) => '--' + k.replace(/[./]/g, '-') + ':url("' + map[k] + '")').join(';') + '}'
  const src = (s) => s.replace(/<\/script/gi, '<\\/script')
  const packed = Object.fromEntries(
    Object.entries(map).filter(([k]) => !k.startsWith('font/') && k !== 'art/key.webp')
  )
  const app = inline
    ? '<script type="text/plain" id="third-party-notices">' +
      src(notices) +
      '</script><script>window.__packed=' +
      JSON.stringify(packed) +
      '</script><script>' +
      src(phaser) +
      '</script><script>' +
      src(js) +
      '</script>'
    : '<script src="./phaser.js"></script><script src="./game.js"></script>'
  const preload =
    inline || demo ? '' : '<link rel="preload" as="image" href="./assets/art/key.webp" fetchpriority="high">'
  return html
    .replace('<!-- CSS -->', () => preload + '<style>' + links + style + '</style>')
    .replace('<!-- APP -->', () => app)
    .replace(/data-file="([^"]+)"/g, (_, file) => 'src="' + map[file] + '"')
}
const dest = demo ? '.tmp/studio' : 'dist'
fs.mkdirSync(dest, { recursive: true })
for (const f of files) {
  const target = path.join(dest, 'assets', f)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.copyFileSync(path.join('assets', f), target)
}
for (const f of fs.readdirSync(dest + '/assets', { recursive: true })) {
  if (!files.includes(f) && fs.statSync(dest + '/assets/' + f).isFile() && fileTypes[path.extname(f)])
    fs.unlinkSync(dest + '/assets/' + f)
}
fs.writeFileSync(dest + '/index.html', page(assets, false))
fs.writeFileSync(dest + '/game.js', js)
fs.writeFileSync(dest + '/phaser.js', phaser)
fs.mkdirSync('release', { recursive: true })
fs.writeFileSync(dest + '/licenses.txt', notices)
if (!demo && !fast) {
  const map = Object.fromEntries(files.map((f) => [f, asUrl(f)]))
  fs.writeFileSync('release/Bloodknell.html', page(map, true))
}
console.log(
  dest +
    '/index.html · ' +
    ids.length +
    ' fighters · ' +
    files.length +
    ' assets · ' +
    Math.ceil(js.length / 1024) +
    ' KiB game code'
)
