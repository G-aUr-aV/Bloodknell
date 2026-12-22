// Exercise the release entry in a fresh profile, using only controls exposed to players.
import { harness, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const has = (name) => process.argv.includes('--' + name)
const engine = has('webkit') ? 'webkit' : has('firefox') ? 'firefox' : 'chromium'
const host = await harness(engine, { standalone: has('standalone'), gl: has('gl') })
const times = []
const snap = (p, id, delay = 100) => shot(p, engine + '-play-' + id, delay)
const find = (p, key) => p.locator('[data-act="' + key + '"]:visible:not([inert] *)').first()
const click = (p, key, touch = false) => (touch ? find(p, key).tap() : find(p, key).click())
const wait = (p, sel, timeout = 8000) => p.locator(sel).first().waitFor({ timeout })
const nextLesson = async (p, n) => {
  const t = Date.now()
  await p.waitForFunction(
    (i) => document.querySelector('.lesson')?.textContent.includes('Lesson ' + i + ' /'),
    n,
    { timeout: 4500 }
  )
  console.log('lesson', n, 'ready after', Date.now() - t, 'ms')
}
// Observe each illuminated chord on the same UI as a player. The simulator
// may run a lesson, but completion must require a second, human attempt.
async function showExample(p, n, expected, touch = false) {
  await p.evaluate(() => {
    window.cues = []
    const lesson = document.querySelector('.lesson')
    window.watcher = new MutationObserver(() => {
      const keys = Array.from(lesson.querySelectorAll('kbd.cue'), (e) => e.textContent)
      if (!keys.length) return
      const buttons = Array.from(document.querySelectorAll('.touch-key.cue'), (e) => e.dataset.key)
      window.cues.push({ keys, buttons })
    })
    window.watcher.observe(lesson, { subtree: true, attributes: true, attributeFilter: ['class'] })
  })
  if (touch) await click(p, 'demo', true)
  else await p.keyboard.press('v')
  await wait(p, '.lesson.demo')
  if (n === 5 || (n === 2 && touch)) {
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.lesson.demo kbd.cue').length === 2 ||
        !document.querySelector('.lesson.demo')
    )
    assert(await p.evaluate(() => window.cues.some((c) => c.keys.length === 2)), 'Second chord key is lit')
    await snap(p, 'demo-' + (touch ? 'touch' : 'keyboard') + '-' + n, 0)
  }
  if (n === 7) await wait(p, '.cutin')
  await p.locator('.lesson.demo').waitFor({ state: 'detached', timeout: 10500 })
  const { cues, trained } = await p.evaluate(() => {
    window.watcher.disconnect()
    return { cues: window.cues, trained: JSON.parse(localStorage.getItem('bloodknell.v1')).trained }
  })
  assert.equal(trained, false)
  assert.deepEqual(
    cues.map((c) => c.keys.join('+')),
    expected
  )
  if (touch) assert(cues.every((c) => c.buttons.length === 1))
  assert.equal(await p.locator('.player-0 .notice').textContent(), 'Your turn')
  await nextLesson(p, n)
  console.log('PASS demo', n, cues)
}
async function open(touch = false) {
  const p = await host.make(touch ? 390 : 1280, touch ? 844 : 720, touch)
  await p.addInitScript(() => {
    // Observe actual buffer playback and frame intervals without changing timing.
    window.soundEvents = []
    const node = globalThis.AudioBufferSourceNode
    if (node) {
      const start = node.prototype.start
      node.prototype.start = function (...args) {
        window.soundEvents.push([this.buffer?.duration || 0, this.loop, this.context.state])
        return start.apply(this, args)
      }
    }
    const perf = () => {
      if (document.getElementById('menu')?.hidden && document.getElementById('dialog')?.hidden)
        window.rafLog.push(performance.now())
      requestAnimationFrame(perf)
    }
    window.rafLog = []
    requestAnimationFrame(perf)
  })
  await p.goto(host.url)
  await wait(p, '.main-menu')
  return p
}
async function done(p) {
  const { sounds, frames } = await p.evaluate(() => ({ sounds: window.soundEvents, frames: window.rafLog }))
  const valid = frames
    .slice(1)
    .map((f, i) => f - frames[i])
    .filter((d) => d < 300)
    .sort((a, b) => a - b)
  times.push([
    valid.length,
    Math.round(valid[Math.floor(valid.length * 0.5)]),
    Math.round(valid[Math.floor(valid.length * 0.95)]),
  ])
  console.log(
    'playback',
    sounds.length,
    'loop durations',
    sounds.filter((s) => s[1]).map((a) => a[0].toFixed(2)),
    'states',
    [...new Set(sounds.map((v) => v[2]))]
  )
  if (engine === 'chromium' && !has('silent')) {
    assert(sounds.length >= 3)
    assert(sounds.some((s) => s[1]))
    assert(sounds.some((s) => !s[1] && s[0] > 0.6))
  }
  await p.close()
}
async function desktop() {
  const p = await open()
  const press = (k) => p.keyboard.press(k)
  const go = (k) => click(p, k)
  const down = (k) => p.keyboard.down(k),
    up = (k) => p.keyboard.up(k)
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('bloodknell.v1')))
  await press('ArrowDown')
  assert.equal(await p.locator('.current').getAttribute('data-mode'), 'duel')
  await press('Enter')
  await wait(p, '.pick')
  await press('ArrowRight')
  await press('ArrowRight')
  assert.equal(await p.locator('.identity h1').textContent(), 'Bram')
  await press('Escape')
  await go('prefs')
  await go('toggle:shake')
  assert.equal((await save()).prefs.shake, false)
  await go('bindings')
  await go('bind:p')
  await press('z')
  assert.equal((await save()).prefs.custom[0][4], 'KeyZ')
  await go('layout:1')
  await go('bind:k')
  await press('j')
  await wait(p, '#toast.visible')
  await press('Escape')
  await press('Escape')
  await press('Escape')
  await p.reload()
  await wait(p, '.main-menu')
  assert.equal((await save()).prefs.shake, false)
  assert.equal((await save()).prefs.custom[0][4], 'KeyZ')
  await go('mode:lab')
  await go('pick:miri')
  await go('select')
  await go('pick:sena')
  await go('select')
  await nextLesson(p, 1)
  await down('s')
  await press('k')
  await up('s')
  await wait(p, '.inputs:not(:empty)')
  await p.waitForFunction(() => document.querySelector('.inputs').textContent === '', '', { timeout: 6000 })
  await nextLesson(p, 1)
  console.log('PASS incorrect sweep resets spacing without skipping the lesson')
  if (has('demo')) await showExample(p, 1, ['Z'])
  await press('z')
  await nextLesson(p, 2)
  if (has('demo')) await showExample(p, 2, ['S+K'])
  await down('s')
  await press('k')
  await up('s')
  await nextLesson(p, 3)
  if (has('demo')) await showExample(p, 3, ['A+K'])
  await down('a')
  await press('k')
  await up('a')
  await nextLesson(p, 4)
  if (has('demo')) await showExample(p, 4, ['Space'])
  await down('Space')
  await nextLesson(p, 5)
  await up('Space')
  await snap(p, 'combo')
  if (has('demo')) await showExample(p, 5, ['Z', 'K', 'A+L'])
  // A real-time three-button string, with the last attack held away.
  for (let attempt = 0; attempt < 3; attempt++) {
    await press('z')
    await p.waitForTimeout(165)
    await press('k')
    await p.waitForTimeout(165)
    await down('a')
    await press('l')
    await up('a')
    try {
      await nextLesson(p, 6)
      break
    } catch (err) {
      if (attempt === 2) throw err
      await go('reset')
    }
  }
  if (has('demo')) await showExample(p, 6, ['U'])
  await press('u')
  await nextLesson(p, 7)
  if (has('demo')) await showExample(p, 7, ['I'])
  await press('i')
  await wait(p, '.cutin')
  await snap(p, 'knell')
  await wait(p, 'text=Training complete')
  assert.equal((await save()).trained, true)
  await go('free')
  await go('dummy')
  assert((await find(p, 'dummy').textContent()).includes('Guard'))
  await press('m')
  await wait(p, '.panel.guide-panel')
  assert.equal(await p.locator('.guide-fighter strong').textContent(), 'Miri')
  await go('tab:3')
  assert.equal(await p.locator('.frame-data tbody tr').count(), 12)
  assert.match(await p.locator('.frame-data').textContent(), /Drumroll/)
  await go('guide-adjust:1')
  assert.match(await p.locator('.frame-data').textContent(), /Long Winter/)
  await press('ArrowDown')
  assert(await p.locator('.panel-body').evaluate((body) => body.scrollTop > 0))
  await snap(p, 'frame-data')
  await press('ArrowUp')
  await press('Escape')
  await wait(p, '.pause-panel')
  await go('prefs')
  await go('bindings')
  await go('reset-keys')
  await press('Escape')
  await press('Escape')
  await go('resume')
  await press('Backspace')
  await press('j')
  await wait(p, '.inputs:not(:empty)')
  assert.match(await p.locator('.inputs').textContent(), /Strike/)
  await p.waitForTimeout(240)
  await press('Escape')
  await go('home')
  await go('mode:duel')
  await go('select')
  await go('select')
  await go('pick:izen')
  await go('select')
  await go('stage:forge')
  await go('fight')
  await wait(p, '.versus')
  await p.waitForTimeout(530)
  assert((await p.locator('#line').textContent()).length > 0)
  await go('skip')
  await wait(p, '.match-head')
  await p.waitForTimeout(1900)
  await go('pause')
  const t = await p.locator('.clock span').textContent()
  await p.waitForTimeout(1150)
  assert.equal(await p.locator('.clock span').textContent(), t)
  await go('restart')
  await wait(p, '.match-head')
  await p.waitForTimeout(440)
  await press('Escape')
  await go('home')
  await go('leave')
  await wait(p, '.main-menu')
  await done(p)
  console.log('PASS settings, remap persistence, all seven interactive drills, pause, rematch and menu')
}
async function mobile() {
  const p = await open(true),
    go = (k) => click(p, k, true)
  await go('guide')
  await wait(p, '.touch-guide')
  assert.match(await p.locator('.touch-guide').textContent(), /Left thumb/)
  assert.equal(await p.locator('.guide-map').count(), 0)
  await go('tab:3')
  await wait(p, '.frame-data')
  await snap(p, 'mobile-frames')
  await go('close')
  await go('mode:lab')
  await go('pick:sena')
  await go('select')
  await go('pick:miri')
  await go('select')
  await nextLesson(p, 1)
  if (has('demo')) {
    await go('demo')
    await wait(p, '.lesson.demo')
  }
  await p.locator('.key-p').tap()
  await nextLesson(p, 2)
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForTimeout(350)
  assert((await p.locator('canvas').first().boundingBox()).width >= 843)
  if (has('demo')) {
    await p.setViewportSize({ width: 568, height: 320 })
    await p.waitForTimeout(240)
    await showExample(p, 2, ['Down+Kick'], true)
    await p.setViewportSize({ width: 844, height: 390 })
    await p.waitForTimeout(240)
  }
  if (engine === 'chromium') {
    const c = await p.context().newCDPSession(p)
    const center = async (sel, dx = 0, dy = 0) => {
      const { x, y, width: w, height: h } = await p.locator(sel).boundingBox()
      return { x: x + w * (0.5 + dx), y: y + h * (0.5 + dy) }
    }
    const touch = async (...points) => {
      for (let i = 0; i < points.length; i++) {
        await c.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: points.slice(0, i + 1).map((p, j) => ({ ...p, id: j + 1 })),
        })
      }
      await p.waitForTimeout(90)
      await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    const key = (k) => center('.key-' + k)
    const dir = (x, y) => center('.stick-ring', x, y)
    await touch(await dir(0, 0.32), await key('k'))
    await nextLesson(p, 3)
    await touch(await dir(-0.32, 0), await key('k'))
    await nextLesson(p, 4)
    const partner = await key('echo')
    await p.waitForFunction(() => document.querySelector('.key-echo.breaker'))
    await touch(partner)
    await wait(p, '.key-echo.empty')
    assert.equal(await p.locator('.player-0 .notice').textContent(), 'Combo break')
    console.log('PASS break indicator and touch combo break during hit stun')
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await key('block')] })
    await nextLesson(p, 5)
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await p.setViewportSize({ width: 390, height: 844 })
    await p.waitForTimeout(350)
    await snap(p, 'mobile-route')
    if (has('demo')) await showExample(p, 5, ['Kick', 'Strike', 'Left+Special'], true)
    for (let j = 0; j < 3; j++) {
      await touch(await key('k'))
      await p.waitForTimeout(72)
      await touch(await key('p'))
      await p.waitForTimeout(72)
      await touch(await dir(-0.32, 0), await key('s'))
      try {
        await nextLesson(p, 6)
        break
      } catch (e) {
        if (j === 2) throw e
        await go('reset')
      }
    }
    await touch(await key('echo'))
    await nextLesson(p, 7)
    await touch(await key('super'))
    await wait(p, 'text=Training complete')
    console.log(
      'PASS seven on-screen lessons, including multitouch guard, crouch, overhead, staff combo, echo, super'
    )
  }
  await go('pause')
  await go('guide')
  await wait(p, '.guide-panel')
  await go('close')
  await go('home')
  await go('mode:local')
  await wait(p, '[data-act="local-ready"]')
  await go('mode:duel')
  await go('select')
  await go('select')
  await go('select')
  await go('stage:tide')
  await go('fight')
  await go('skip')
  await wait(p, '.touch-key.key-k')
  await p.waitForTimeout(1700)
  await p.locator('.key-s').tap()
  await p.waitForTimeout(450)
  await snap(p, 'mobile-play')
  await done(p)
  console.log('PASS touch selection, strike input, rotation, pause menu, switch into quick fight')
}
try {
  if (!has('only-mobile')) await desktop()
  if (!has('only-desktop')) await mobile()
  assert.deepEqual(host.errors, [])
  console.log('RAF sample count, median, p95 (ms)', times)
  console.log(host.requests.size, 'distinct local network resources')
} finally {
  await host.close()
}
