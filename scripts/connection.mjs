// Hold back one art page and fail another on a local server. Exercise the
// same controls a player would have after an interrupted mobile download.
import assert from 'node:assert/strict'
import { harness, tap, shot } from './browser.mjs'
const engine = process.argv.includes('--webkit') ? 'webkit' : 'chromium'
const h = await harness(engine)
try {
  const p = await h.make(390, 844, true)
  const go = (id) => tap(p, id)
  const wait = (selector) => p.locator(selector).first().waitFor({ timeout: 6500 })
  const release = Promise.withResolvers()
  await p.route('**/sprites/miri-b.webp', async (route) => {
    await release.promise
    await route.continue().catch(() => {})
  })
  await p.goto(h.url)
  await go('mode:lab')
  await go('pick:miri')
  await go('select')
  await go('pick:sena')
  const held = p.waitForRequest('**/sprites/miri-b.webp')
  await go('select')
  await held
  await p.waitForTimeout(2350)
  console.log('Waiting for one page', await p.locator('#menu').innerText())
  await shot(p, engine + '-network-training')
  try {
    const progress = Number(await p.locator('.arrival-progress').getAttribute('aria-valuenow'))
    assert(progress > 0 && progress < 100)
    assert.equal(
      await p.locator('#menu [data-act="home"]:visible').count(),
      1,
      'the player can leave during a stalled download'
    )
    await go('home')
    await wait('.main-menu')
  } finally {
    release.resolve()
  }
  await p.waitForTimeout(450)
  assert.equal(await p.locator('.match-head').count(), 0)
  console.log('PASS held request, exit, late response')
  // A different, uncached page guarantees a new fetch even in browsers
  // which choose to complete the abandoned request.
  let calls = 0
  await p.route('**/sprites/sena-c.webp', async (route) => {
    if (++calls === 1) return route.abort('failed')
    await route.continue()
  })
  await go('mode:lab')
  await go('pick:sena')
  await go('select')
  await go('pick:miri')
  await go('select')
  await wait('[data-act="retry"]')
  await shot(p, engine + '-network-retry')
  await go('retry')
  await wait('.lesson')
  assert.equal(
    await p
      .locator('.player-0 .fighter-name b')
      .innerText()
      .then((s) => s.toLowerCase()),
    'sena'
  )
  assert(calls >= 2)
  console.log('PASS retry after a failed request', calls)
  await go('pause')
  await go('home')
  await wait('.main-menu')
  await p.setViewportSize({ width: 568, height: 320 })
  const waiting = Promise.withResolvers()
  await p.route('**/sprites/nima-e.webp', async (route) => {
    await waiting.promise
    await route.continue().catch(() => {})
  })
  await go('mode:duel')
  await go('pick:nima')
  await go('select')
  await go('select')
  await go('pick:bram')
  await go('select')
  await go('stage:vault')
  await go('fight')
  await go('skip')
  try {
    await wait('.arrival-progress')
    await shot(p, engine + '-network-landscape')
    await p.keyboard.press('Escape')
    await wait('.main-menu')
  } finally {
    waiting.resolve()
  }
  await p.waitForTimeout(720)
  assert(await p.locator('.main-menu').isVisible())
  console.log('PASS skip a dialogue during a slow load, return using Escape')
  const unexpected = h.errors.filter(
    (text) =>
      !/Couldn’t load .*sena-c\.webp|Failed to load resource|Load failed|cannot load|net::ERR_FAILED/i.test(
        text
      )
  )
  assert.deepEqual(unexpected, [])
} finally {
  await h.close()
}
