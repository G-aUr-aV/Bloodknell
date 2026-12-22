// Synthetic standard gamepad. This covers mapping, edge detection and unplug
// behavior, not the operating system's pairing or driver support.
import { harness, click } from './browser.mjs'
import assert from 'node:assert/strict'
const h = await harness('chromium')
try {
  let p = await h.make(1120, 630)
  const simulate = () => {
    window.pads = []
    window.newPad = () => ({
      connected: true,
      mapping: 'standard',
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
      axes: [0, 0],
    })
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads })
    window.plug = (n = 1) => {
      window.pads = Array.from({ length: n }, () => window.newPad())
      dispatchEvent(new Event('gamepadconnected'))
    }
    window.unplug = () => {
      window.pads = []
      dispatchEvent(new Event('gamepaddisconnected'))
    }
  }
  await p.addInitScript(simulate)
  await p.goto(h.url)
  const go = (id) => click(p, id)
  const wait = (sel) => p.locator(sel).first().waitFor()
  const press = async (i, delay = 75, j = 0) => {
    await p.evaluate(([i, j]) => (window.pads[j].buttons[i].pressed = true), [i, j])
    await p.waitForTimeout(delay)
    await p.evaluate(([i, j]) => (window.pads[j].buttons[i].pressed = false), [i, j])
    await p.waitForTimeout(64)
  }
  const sel = () => p.locator('.mode.current').getAttribute('data-mode')
  await wait('.main-menu')
  await p.evaluate(() => window.plug())
  await press(12)
  assert.equal(await sel(), 'lab')
  await press(0)
  await wait('.pick')
  await press(15)
  assert.equal(await p.locator('.identity h1').textContent(), 'Izen')
  await press(0)
  await press(0)
  await wait('.lesson')
  assert.equal(await p.locator('.lesson kbd').first().textContent(), 'X')
  await press(2)
  await p.waitForFunction(() => document.querySelector('.lesson').textContent.includes('Lesson 2'))
  await press(9, 420)
  await wait('.pause-panel')
  await press(0, 260)
  await p.locator('.pause-panel').waitFor({ state: 'hidden' })
  await press(9, 170)
  await wait('.pause-panel')
  await press(1)
  await p.locator('.pause-panel').waitFor({ state: 'hidden' })
  await p.evaluate(() => window.unplug())
  await wait('.pause-panel')
  await go('home')
  await go('mode:local')
  for (let i = 0; i < 4; i++) await go('select')
  await go('fight')
  await go('skip')
  await wait('#hud[data-phase="fight"]')
  await p.evaluate(() => window.plug())
  await p.waitForTimeout(150)
  let hints = await p.locator('.local-hint').allTextContents()
  assert.match(hints[1], /XStrike/)
  assert.match(hints[0], /FStrike/)
  await p.evaluate(() => window.plug(2))
  await p.waitForTimeout(150)
  hints = await p.locator('.local-hint').allTextContents()
  assert.match(hints[0], /XStrike/)
  await p.evaluate(() => {
    window.pads[0].axes[0] = 1
    window.pads[1].axes[0] = -1
  })
  await p.waitForTimeout(500)
  await p.evaluate(() => {
    window.pads[0].axes[0] = 0
    window.pads[1].axes[0] = 0
  })
  const hp = () =>
    p.locator('[role=meter]').evaluateAll((list) => list.map((x) => Number(x.getAttribute('aria-valuenow'))))
  const life = await hp()
  await press(2, 100, 1)
  await p.waitForTimeout(330)
  assert((await hp())[0] < life[0])
  await press(2, 100, 0)
  await p.waitForTimeout(350)
  assert((await hp())[1] < life[1])
  console.log(
    'PASS synthetic gamepad navigation, roster, training, held Start, disconnect pause, one-pad P2, two-pad movement and attacks'
  )
  await p.close()
  p = await h.make(844, 390, true)
  await p.addInitScript(simulate)
  await p.goto(h.url)
  await p.evaluate(() => window.plug(1))
  await p.waitForTimeout(150)
  await go('mode:local')
  for (let i = 0; i < 4; i++) await go('select')
  await go('fight')
  await go('skip')
  await wait('#hud[data-phase="fight"]')
  await wait('.key-p')
  await p.evaluate(() => {
    window.pads[0].axes[0] = -1
  })
  await p.waitForTimeout(1080)
  await p.evaluate(() => {
    window.pads[0].axes[0] = 0
  })
  const max = await hp()
  await press(2, 90)
  await p.waitForTimeout(340)
  assert((await hp())[0] < max[0], 'one controller drives Player 2')
  await p.locator('.key-p').tap()
  await p.waitForTimeout(350)
  assert((await hp())[1] < max[1], 'touch drives Player 1')
  await go('pause')
  await go('guide')
  await go('tab:0')
  await wait('.touch-guide')
  await go('player:1')
  await wait('.guide-map')
  assert.match(await p.locator('.guide-map').textContent(), /StrikeJX/)
  await go('close')
  await go('resume')
  await p.evaluate(() => window.unplug())
  await wait('.pause-panel')
  assert.deepEqual(h.errors, [])
  console.log('PASS local touch Player 1 against one controller on Player 2, both guides and disconnect')
} finally {
  await h.close()
}
