import { harness, click, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const args = process.argv.slice(2)
const has = (key) => args.includes('--' + key)
const browser = has('webkit') ? 'webkit' : has('firefox') ? 'firefox' : 'chromium'
const h = await harness(browser, { gl: has('gl'), standalone: has('standalone') })
async function gallery(name, w, height, touch) {
  const p = await h.make(w, height, touch)
  const snap = (id, delay) => shot(p, (browser === 'chromium' ? '' : browser + '-') + name + '-' + id, delay)
  const go = (key) => click(p, key)
  await p.goto(h.url)
  if (!has('fight')) await snap('title', 1050)
  if (has('guide')) {
    await go('guide')
    await snap('guide')
    await go('tab:2')
    await snap('moves')
    await go('close')
    await go('prefs')
    await snap('settings')
    await go('close')
  }
  await go('mode:duel')
  if (!has('fight')) await snap('choose')
  await go('pick:miri')
  if (!has('fight')) await snap('miri')
  await go('select')
  if (!has('fight')) await snap('echo')
  await go('select')
  await go('pick:sena')
  if (!has('fight')) await snap('sena')
  await go('select')
  if (!has('fight')) await snap('arena')
  await go('stage:garden')
  await go('fight')
  if (!has('fight')) await snap('vs', 800)
  // A slow first WebGL frame can outlast the intro. The match HUD is required either way.
  await p.evaluate(() => document.querySelector('[data-act=skip]')?.click())
  await p.locator('.match-head').waitFor()
  await snap('round', 270)
  await snap('game', 2000)
  await go('pause')
  if (!has('fight')) await snap('paused')
  await go('home')
  await go('leave')
  await go('mode:lab')
  await go('select')
  await go('select')
  await p.locator('.lesson').waitFor()
  await snap('lab', 420)
  await p.close()
}
try {
  const screens = [
    ['desktop', 1440, 900, false],
    ['phone', 390, 844, true],
    ['land', 844, 390, true],
    ['small', 320, 568, true],
    ['wide', 1920, 810, false],
    ['small-land', 568, 320, true],
    ['tablet', 768, 1024, true],
    ['square', 1000, 900, false],
    ['tiny', 640, 360, false],
    ['story', 1280, 720, false],
  ]
  const sel = screens.filter(([k]) => has(k))
  for (const scenario of sel.length ? sel : screens.slice(0, 3)) await gallery(...scenario)
  assert.deepEqual(h.errors, [])
} finally {
  await h.close()
}
