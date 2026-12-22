// Instrument only the browser under window.test. The app does not expose its simulation.
import { harness, click } from './browser.mjs'
const has = (id) => process.argv.includes('--' + id)
const engine = has('webkit') ? 'webkit' : has('firefox') ? 'firefox' : 'chromium'
const h = await harness(engine, { gl: has('gl') })
try {
  const p = await h.make(has('mobile') ? 844 : 1280, has('mobile') ? 390 : 720, has('mobile'))
  if (has('canvas')) await p.addInitScript(() => (window.__forceRenderer = 'canvas'))
  await p.goto(h.url)
  await p.evaluate(() => {
    const api = window.Phaser
    const Game = api.Game
    api.Game = class extends Game {
      constructor(...args) {
        super(...args)
        window.instance = this
      }
    }
  })
  const go = (k) => click(p, k)
  if (has('low')) {
    await go('prefs')
    await go('toggle:low')
    await go('close')
  }
  await go('mode:lab')
  await go('pick:miri')
  await go('select')
  await go('select')
  await p.locator('.match-head').waitFor()
  console.log(
    await p.evaluate(() => {
      const scene = window.instance.scene.scenes[0]
      const data = (window.test = { times: [], history: [] })
      const update = scene.sys.sceneUpdate.bind(scene)
      scene.sys.sceneUpdate = (time, dt) => {
        const start = performance.now()
        update(time, dt)
        data.history.push([start, performance.now() - start, dt, scene.g.tick])
      }
      const render = window.instance.renderer.render.bind(window.instance.renderer)
      window.instance.renderer.render = (...args) => {
        const start = performance.now()
        const r = render(...args)
        data.times.push(performance.now() - start)
        return r
      }
      window.getTimings = () => {
        const results = {}
        for (const [name, values] of Object.entries({
          update: window.test.history.map((h) => h[1]),
          raf: window.test.history.map((h) => h[2]),
          render: window.test.times,
          frame: window.test.history.slice(1).map((h, i) => h[0] - window.test.history[i][0]),
        })) {
          values.sort((a, b) => a - b)
          results[name] = [0.1, 0.5, 0.9, 0.95, 0.99].map(
            (q) => Math.round(10 * (values[Math.floor(values.length * q)] || 0)) / 10
          )
        }
        const [a, b] = [window.test.history[0], window.test.history.at(-1)]
        const ticks = (b?.[3] || 0) - (a?.[3] || 0)
        const milliseconds = (b?.[0] || 0) - (a?.[0] || 0)
        results.fps = Number((((window.test.history.length - 1) / milliseconds) * 1000).toFixed(1))
        results.ticksPerSecond = Number(((ticks / milliseconds) * 1000).toFixed(1))
        results.width = scene.baseW
        results.height = scene.baseH
        results.objects = scene.offset
        window.test.times.length = 0
        window.test.history.length = 0
        return results
      }
      const gl = window.instance.renderer.gl
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return [
        navigator.userAgent,
        window.instance.renderer.type,
        devicePixelRatio,
        scene.baseW,
        scene.baseH,
        ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER),
      ]
    })
  )
  const report = async (id) => {
    await p.waitForTimeout(3800)
    console.log(id, JSON.stringify(await p.evaluate(() => window.getTimings())))
  }
  await report('start')
  await report('still')
  if (has('css')) {
    for (const [layer, css] of [
      ['composite', '#hud,.edge,#phaser canvas{transform:translateZ(0);will-change:transform}'],
      ['hud motion', '#hud *{animation:none!important;filter:none!important;transition:none!important}'],
      ['hidden head', '.match-head{display:none}'],
      ['bare', '#hud,.edge{display:none}'],
    ]) {
      await p.addStyleTag({ content: css })
      await p.evaluate(() => window.getTimings())
      await report(layer)
    }
  }
  await p.evaluate(() => {
    const scene = window.instance.scene.scenes[0]
    scene.bridge.settings.low = true
    scene.resize()
    window.getTimings()
  })
  await report('battery')
  if (has('stress')) {
    for (let layer of ['tiny', 'hidehud', 'omitfx', 'omitdraw']) {
      await p.evaluate((layer) => {
        const scene = window.instance.scene.scenes[0]
        if (layer === 'tiny') {
          scene.scale.resize(670, 377)
          Object.assign(scene, { baseW: 670, baseH: 377 })
          scene.game.canvas.style.width = '100%'
          scene.game.canvas.style.height = '100%'
        }
        if (layer === 'hidehud') document.querySelector('#hud').style.display = 'none'
        if (layer === 'omitfx') scene.weatherLayer = () => {}
        if (layer === 'omitdraw') {
          scene.pool.forEach((o) => o.setVisible(false))
          scene.draw = () => {}
        }
        window.getTimings()
      }, layer)
      await report(layer)
    }
  }
} finally {
  await h.close()
}
