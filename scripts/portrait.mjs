// Inspect the same decisive round on different screens, including the
// practice-sized phones where the on-screen pad occupies most of the bottom.
import { harness, tap, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const has = (k) => process.argv.includes('--' + k)
const engine = has('webkit') ? 'webkit' : has('firefox') ? 'firefox' : 'chromium'
const h = await harness(engine, { standalone: has('standalone'), gl: has('gl') })
const sizes = [
  ['mobile', 390, 844],
  ['tiny', 320, 568],
  ['landscape', 667, 375],
  ['tablet', 768, 1024],
]
try {
  const p = await h.make(390, 844, true)
  const go = (id) => tap(p, id)
  await p.goto(h.url)
  await p.evaluate(() => {
    const Phaser = window.Phaser
    const Game = Phaser.Game
    Phaser.Game = class extends Game {
      constructor(...args) {
        super(...args)
        window.game = this
      }
    }
  })
  await go('mode:arcade')
  await go('pick:miri')
  for (let i = 0; i < 3; i++) await go('level')
  await go('select')
  await go('pick:sena')
  // Keep the rival, stage and CPU sequence identical across engines.
  await p.evaluate(() => {
    window.savedRandom = Math.random
    Math.random = () => 0.777
  })
  await go('select')
  await p.evaluate(() => {
    Math.random = window.savedRandom
  })
  await go('skip')
  await p.locator('.match-head').waitFor()
  await p.evaluate(() => {
    window.game.loop.sleep()
    const scene = window.game.scene.scenes[0]
    const g = scene.g
    const press = (code, down) =>
      dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }))
    const one = (key) => {
      press(key, true)
      press(key, false)
    }
    const toward = () => {
      const key = g.fighters[0].x < g.fighters[1].x ? 'KeyD' : 'KeyA'
      press(key === 'KeyA' ? 'KeyD' : 'KeyA', false)
      press(key, true)
    }
    const step = () => window.game.step(10000 + (1000 * g.tick) / 60, 1000 / 60)
    window.more = (howMany) => {
      for (let i = 0; i < howMany; i++) step()
    }
    window.redraw = () => {
      scene.resize()
      window.game.step(100000, 0)
    }
    for (let i = 0; i < 8700 && g.phase !== 'over'; i++) {
      if (g.phase === 'rite') break
      if (g.phase === 'fight') {
        if (i % 7 === 0) toward()
        const key = ['KeyL', 'KeyJ', 'KeyJ', 'KeyL', 'KeyK', 'KeyJ', 'KeyK', 'KeyL', 'KeyL'][
          Math.floor(i / 10) % 9
        ]
        if (i % 10 === 2) one(key)
        if (i % 89 === 38) one('KeyU')
      }
      scene.bridge.advance(1000 / 60)
    }
    press('KeyD', false)
    press('KeyA', false)
    if (g.phase !== 'rite' || g.winner !== 0) throw Error('No Last Rite. ' + g.phase + ' / ' + g.winner)
    window.more(16)
    if (
      scene.gpu &&
      scene.pool.some(
        (o) =>
          o.visible &&
          o.tintMode === window.Phaser.TintModes.FILL &&
          o.texture?.key?.startsWith(g.ids[1] + '-')
      )
    ) {
      throw Error('Hit flash still visible during Last Rite')
    }
  })
  async function cycle(label) {
    for (const [id, width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(100)
      if (label !== 'outcome') await p.evaluate(() => window.redraw())
      await shot(p, engine + '-win-' + label + '-' + id, 175)
      const out = await p.evaluate(() => {
        const list = [
          ...document.querySelectorAll(
            '.result button,.rite-panel button,.touch-key,.outcome h1,.quote,.stat-line,.ladder,.knockout strong'
          ),
        ]
        return list.flatMap((button) => {
          const b = button.getBoundingClientRect()
          if (
            b.width &&
            b.height &&
            (b.x < -0.6 ||
              b.y < -0.6 ||
              b.x + b.width > innerWidth + 0.6 ||
              b.y + b.height > innerHeight + 0.6)
          )
            return [[button.textContent, b.x, b.y, b.width, b.height]]
          return []
        })
      })
      assert.deepEqual(out, [], label + ' ' + id + ' ' + JSON.stringify(out))
    }
    await p.setViewportSize({ width: 390, height: 844 })
  }
  await cycle('rite')
  await go('rite')
  await p.evaluate(() => window.more(23))
  assert.equal(await p.locator('#hud').getAttribute('data-phase'), 'cinema')
  await p.evaluate(() => window.more(132))
  assert.equal(await p.locator('#hud').getAttribute('data-phase'), 'outro')
  await cycle('salute')
  await p.evaluate(() => window.more(41))
  await p.locator('.outcome').waitFor()
  assert.equal(await p.locator('.ladder span.cleared').count(), 1)
  assert.equal(await p.locator('.ladder span.next').count(), 1)
  await cycle('outcome')
  await go('watch')
  await p.locator('.playback').waitFor()
  await go('replay-toggle')
  await shot(p, engine + '-win-playback', 165)
  await go('replay-back')
  await go('again')
  await p.locator('.versus').waitFor()
  assert.deepEqual(h.errors, [])
  console.log(
    'PASS mobile finisher, visible ending pose, ladder, replay, next fight and no offscreen controls'
  )
} finally {
  await h.close()
}
