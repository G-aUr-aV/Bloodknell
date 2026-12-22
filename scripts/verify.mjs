// Compare the two shippable variants to the source assets. No browser or network required.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { ids, cast, stages } from '../src/cast.js'
import { voiceLines } from '../src/story.js'
import { tools, echoMove } from '../src/moves.js'

const read = (key) => fs.readFileSync(key, 'utf8')
assert(read('dist/phaser.js') === read('node_modules/phaser/dist/phaser.min.js'), 'Stale Phaser bundle')
assert.equal(read('licenses/phaser.md'), read('node_modules/phaser/LICENSE.md').replaceAll('\r\n', '\n'))
const inventory = (folder) =>
  fs
    .readdirSync(folder, { recursive: true })
    .filter((f) => fs.statSync(path.join(folder, f)).isFile())
    .sort()
const assets = inventory('assets').filter((f) => !f.endsWith('.json'))
const expected = new Set([
  'art/logo.webp',
  'art/key.webp',
  ...['body', 'black', 'condensed', 'serif'].map((k) => 'font/' + k + '.woff2'),
])
assert.equal(ids.length, 8)
assert.equal(Object.keys(stages).length, 6)
let poses = 0
for (const id of ids) {
  const row = cast[id]
  expected.add('art/' + id + '.webp')
  assert(Object.hasOwn(stages, row.stage))
  assert(ids.includes(row.rival))
  assert.equal(row.specials.length, 3)
  assert.equal(row.ending.length, 2)
  for (const k of row.string) assert(tools[id][k])
  assert.equal(echoMove(id).name, row.assist)
  const cells = JSON.parse(read('assets/sprites/' + id + '.json'))
  assert.equal(cells.length, 60)
  for (const [i, page] of Array.from('abcde').entries()) {
    const key = 'sprites/' + id + '-' + page + '.webp'
    expected.add(key)
    const { width, height, hasAlpha } = await sharp('assets/' + key).metadata()
    assert(width <= 2048 && height <= 2048 && hasAlpha, key)
    for (const [x, y, w, h, foot] of cells.slice(i * 12, i * 12 + 12)) {
      assert([x, y, w, h, foot].every(Number.isFinite), key)
      assert(
        w > 50 && h > 40 && x >= 0 && y >= 0 && x + w <= width && y + h <= height && foot > 0 && foot < w,
        key
      )
      poses++
    }
  }
}
for (const stage of Object.keys(stages)) expected.add('arena/' + stage + '.webp')
const clips = [
  'menu',
  'drums',
  'pass',
  'swing',
  'crack',
  'thud',
  'clang',
  'gust',
  'select',
  'tap',
  'lock',
  'gong',
  'wind',
  'shatter',
]
for (const clip of [...Object.keys(voiceLines), ...ids.map((id) => id + 'Skill'), ...clips])
  expected.add('audio/' + clip + '.mp3')
assert.deepEqual(new Set(assets), expected)
assert.deepEqual(inventory('dist/assets'), assets)
assert.deepEqual(
  fs
    .readdirSync('dist')
    .filter((f) => !f.startsWith('.'))
    .sort(),
  ['assets', 'game.js', 'index.html', 'licenses.txt', 'phaser.js']
)
const site = read('dist/index.html')
const standalone = read('release/Bloodknell.html')
const script = read('dist/game.js')
assert(site.includes('<script src="./phaser.js"></script><script src="./game.js"></script>'))
assert(!site.includes('window.__packed='))
assert(standalone.includes('window.__packed='))
for (const name of ['licenses.txt', 'phaser.js', 'game.js']) {
  assert(
    standalone.includes(read('dist/' + name).replace(/<\/script/gi, '<\\/script')),
    'offline file includes ' + name
  )
}
for (const page of [site, standalone]) {
  assert(!/undefined"|asset\(|<!-- (CSS|APP) -->|data-file=/.test(page.slice(0, page.indexOf('</head>'))))
  assert(!/<(?:script|img|link)\s[^>]*(?:src|href)=["'](?:https?:)?\/\//i.test(page))
  assert(page.includes('<title>Bloodknell</title>'))
  assert(page.includes('viewport-fit=cover'))
}
assert(!/src=["']\.\/(phaser|game)\.js/.test(standalone))
assert(!script.includes('__VOICE_MS__'))
assert(!/https?:\/\/(?!www\.w3\.org)/.test(script), 'unexpected remote dependencies in game code')
const inlined = new Set(
  Array.from(
    standalone.matchAll(/data:(?:image\/webp|audio\/mpeg|font\/woff2);base64,([A-Za-z0-9+/=]+)/g),
    (m) => m[1]
  )
)
for (const f of assets) {
  const bytes = fs.readFileSync('assets/' + f)
  assert(bytes.equals(fs.readFileSync('dist/assets/' + f)), 'dist ' + f)
  assert(inlined.has(bytes.toString('base64')), 'offline game contains ' + f)
  if (f.endsWith('.woff2')) assert.equal(bytes.toString('ascii', 0, 4), 'wOF2')
  if (f.endsWith('.webp')) {
    const data = await sharp(bytes, { failOn: 'warning' }).raw().toBuffer()
    assert(data.length > 0, f)
  }
  if (f.endsWith('.mp3'))
    assert(
      bytes.length >= 1560 &&
        ((bytes[0] === 255 && (bytes[1] & 224) === 224) || bytes.toString('ascii', 0, 3) === 'ID3'),
      f
    )
}
const distBytes = inventory('dist').reduce((total, key) => total + fs.statSync('dist/' + key).size, 0)
const mb = (n) => (n / 1048576).toFixed(2) + ' MiB'
console.log(
  'Verified ' +
    poses +
    ' cels, ' +
    Object.keys(voiceLines).length +
    ' voice clips and ' +
    assets.length +
    ' identical local assets.'
)
console.log('Static build ' + mb(distBytes) + ' · standalone ' + mb(Buffer.byteLength(standalone)))
