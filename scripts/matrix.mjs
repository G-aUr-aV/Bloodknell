// Run the production static bundle inside a frame, with storage unavailable
// (a common embedded-browser setting). Exercise each special and all art pages.
import { harness, click } from './browser.mjs'
import { ids, cast, stages } from '../src/cast.js'
import assert from 'node:assert/strict'
const has = (id) => process.argv.includes('--' + id)
const engine = has('webkit') ? 'webkit' : has('firefox') ? 'firefox' : 'chromium'
const h = await harness(engine, { gl: has('gl') })
try {
  const p = await h.make(1056, 626, false, { reducedMotion: 'reduce' })
  // SwiftShader must drain a burst of synchronous renders before Playwright can observe a stable frame.
  if (has('gl')) p.setDefaultTimeout(45000)
  await p.addInitScript(() => {
    if (window.self === window.top) return
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage unavailable', 'SecurityError')
      },
    })
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => {
        throw new DOMException('Unavailable', 'SecurityError')
      },
    })
  })
  await p.route(h.url + 'qa.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><link rel="icon" href="data:,"><body style="margin:0"><iframe name="embed" style="width:100vw;height:100vh;border:0" src="${h.url}" sandbox="allow-same-origin allow-scripts"></iframe></body>`,
    })
  )
  await p.goto(h.url + 'qa.html')
  const page = p.frame('embed')
  const go = (id) => click(page, id)
  await page.locator('.main-menu').waitFor()
  assert(await page.locator('#app').evaluate((app) => app.classList.contains('reduced')))
  await go('prefs')
  assert.match(await page.locator('.panel').textContent(), /Storage is unavailable/)
  await go('toggle:motion')
  await go('close')
  await page.evaluate(() => {
    const Phaser = window.Phaser
    const Engine = Phaser.Game
    Phaser.Game = class extends Engine {
      constructor(...args) {
        super(...args)
        window.instance = this
      }
    }
  })
  const seen = new Set()
  for (const [i, id] of ids.entries()) {
    await go('mode:lab')
    await go('pick:' + id)
    await go('select')
    const echo = ids[(i + 3) % ids.length]
    await go('pick:' + echo)
    await go('select')
    await page.locator('.lesson').waitFor()
    await go('dummy')
    const report = await page.evaluate(
      ({ id, route }) => {
        const app = window.instance
        app.loop.sleep()
        const scene = app.scene.scenes[0]
        const g = scene.g
        const events = []
        const on = scene.event.bind(scene)
        scene.event = (e) => {
          if (e.type === 'impact' || e.type === 'cinema' || e.type === 'attack' || e.type === 'echo')
            events.push(e)
          on(e)
        }
        const key = {
          p: 'KeyJ',
          k: 'KeyK',
          s: 'KeyL',
          b: 'KeyA',
          d: 'KeyS',
          echo: 'KeyU',
          super: 'KeyI',
          block: 'Space',
        }
        const action = (type) => {
          const press = type === 'b' || type === 'd' ? [type, 's'] : [type]
          for (const event of ['keydown', 'keyup'])
            for (const name of press) {
              dispatchEvent(new KeyboardEvent(event, { code: key[name], bubbles: true, cancelable: true }))
            }
        }
        const test = (buttons, frames) => {
          document.querySelector('[data-act="reset"]').click()
          events.length = 0
          for (let j = 0; j < frames; j++) {
            if (buttons[j]) action(buttons[j])
            if (j % 5 === 0 || j === frames - 1) app.step(2000 + (g.tick * 1000) / 60, 1000 / 60)
            else scene.bridge.advance(1000 / 60)
          }
          return events.slice()
        }
        const specials = ['s', 'b', 'd'].map((k) => test({ 0: k }, 62).find((e) => e.type === 'attack')?.name)
        const combo = test({ 0: route[0], 10: route[1], 20: route[2] }, 98).some(
          (e) => e.type === 'impact' && e.route && e.combo >= 3
        )
        const echo = test({ 0: 'echo' }, 58).find((e) => e.key === 'echo' && e.type === 'impact')?.id
        const knell = test({ 0: 'super' }, 126).find((e) => e.type === 'cinema')?.id
        if (scene.gpu) {
          // Reuse the same image for a hit and a normal pose, as the renderer does across frames.
          const pose = { x: scene.center, y: 0, frame: 0, face: 1 }
          const slot = scene.offset
          const sprite = scene.body(id, pose, { flash: 0xffdcc0 })
          if (sprite?.tintMode !== window.Phaser.TintModes.FILL) throw Error(id + ' missing hit flash')
          scene.offset = slot
          const next = scene.body(id, pose)
          if (next !== sprite || next.tintMode !== window.Phaser.TintModes.MULTIPLY)
            throw Error(id + ' retained hit flash')
          next.setVisible(false)
          scene.offset = slot
        }
        const textures = [...scene.current]
        const frames = Array.from({ length: 60 }, (_, n) => {
          const key = id + '-' + 'abcde'[Math.floor(n / 12)]
          return scene.textures.get(key).has('f' + n)
        })
        scene.event = on
        app.loop.wake()
        return {
          specials,
          combo,
          echo,
          knell,
          frames: frames.filter(Boolean).length,
          stage: scene.stageKey,
          textures: textures.length,
          renderer: scene.gpu ? 'webgl' : 'canvas',
          setup: g.ids,
        }
      },
      { id, route: cast[id].string }
    )
    assert.deepEqual(
      report.specials,
      cast[id].specials.map((s) => s[0])
    )
    assert.equal(report.frames, 60)
    assert.equal(report.combo, true, id + ' signature combo')
    assert.equal(report.echo, echo, id + ' echo')
    assert.equal(report.knell, id)
    assert.equal(report.stage, cast[id].stage)
    assert(report.textures <= 15)
    if (has('gl')) assert.equal(report.renderer, 'webgl')
    seen.add(report.stage)
    console.log(
      'PASS',
      id,
      report.renderer,
      report.stage,
      report.textures,
      report.specials.join(' / '),
      '·',
      cast[id].combo,
      '·',
      cast[id].super,
      '· Echo',
      echo
    )
    await go('pause')
    await go('home')
  }
  assert.deepEqual(seen, new Set(Object.keys(stages)))
  assert.deepEqual(h.errors, [])
  console.log('PASS all eight fighters, six backgrounds, storage and gamepad API disabled inside a frame')
} finally {
  await h.close()
}
