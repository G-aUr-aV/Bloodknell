// Use the shipped controls to learn, repeat and abandon a combo.
import assert from 'node:assert/strict'
import { harness, click, shot } from './browser.mjs'
const engine = process.argv.includes('--webkit') ? 'webkit' : 'chromium'
const h = await harness(engine, { standalone: process.argv.includes('--standalone') })
try {
  const p = await h.make(1280, 720)
  const wait = (sel) => p.locator(sel).first().waitFor({ timeout: 9000 })
  const go = (id) => click(p, id)
  const press = (code) => p.keyboard.press(code)
  const tally = (n) =>
    p.waitForFunction((k) => document.querySelector('.lesson .sub')?.textContent.includes(k + ' landed'), n, {
      timeout: 9000,
    })
  const trained = () => p.evaluate(() => JSON.parse(localStorage.getItem('bloodknell.v1')).trained)
  await p.goto(h.url)
  await go('mode:duel')
  await go('pick:miri')
  await go('guide')
  await shot(p, engine + '-practice-card')
  await go('train:miri:combo')
  await go('pick:sena')
  await go('select')
  await wait('.lesson.demo')
  await tally(0)
  assert.equal(await trained(), false)
  for (let i = 1; i <= 2; i++) {
    await press('j')
    await p.waitForTimeout(165)
    await press('k')
    await p.waitForTimeout(165)
    await p.keyboard.down('a')
    await press('l')
    await p.keyboard.up('a')
    await tally(i)
  }
  await shot(p, engine + '-practice-loop')
  await press('v')
  await wait('.lesson.demo')
  await press('Escape')
  await go('practice')
  await go('demo')
  await tally(2)
  await go('dummy')
  await p.locator('.lesson:empty').waitFor({ state: 'attached' })
  assert(await p.locator('.lesson').isHidden())
  await press('Escape')
  await go('practice')
  await go('combo')
  await wait('.lesson.demo')
  await go('demo')
  await tally(0)
  await press('Escape')
  await go('practice')
  await go('lessons')
  await wait('.lesson:not(.demo) strong')
  assert.equal(await p.locator('.lesson strong').textContent(), 'First contact')
  assert.equal(await trained(), false)
  await press('Escape')
  await go('home')
  await wait('.main-menu')
  assert.deepEqual(h.errors, [])
  console.log(
    'PASS Fighter guide → Miri and Sena → combo loop with 2 repetitions, demo, pause, resume, free play and restoring the full course'
  )
} finally {
  await h.close()
}
