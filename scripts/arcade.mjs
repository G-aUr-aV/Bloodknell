// End-to-end arcade path. Drives player 1 by keyboard at real game speed,
// reading only the same DOM controls that appear on a human player's screen.
import { harness, shot, click } from './browser.mjs'
import assert from 'node:assert/strict'
const has = (k) => process.argv.includes('--' + k)
const engine = has('webkit') ? 'webkit' : has('firefox') ? 'firefox' : 'chromium'
const h = await harness(engine, { standalone: has('standalone') })
const id = has('miri') ? 'miri' : 'sena'
const label = engine + '-' + id + '-run'
try {
  const p = await h.make(1120, 630)
  const go = (k) => click(p, k)
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('bloodknell.v1')))
  const snapshot = (key, delay = 350) => shot(p, label + '-' + key, delay)
  const on = (selector) => p.locator(selector).first().waitFor({ timeout: 9000 })
  await p.goto(h.url)
  await go('mode:arcade')
  await go('pick:' + id)
  for (let n = 0; n < 3; n++) await go('level')
  await go('select')
  await go('pick:' + (id === 'miri' ? 'sena' : 'miri'))
  await go('select')
  await on('.versus')
  const first = (await read()).arcade
  console.log('five fights', first.ladder, 'on difficulty', first.difficulty)
  assert.equal(first.difficulty, 0)
  await snapshot('intro', 940)
  await go('skip')
  let resumed = false,
    rites = 0,
    spares = 0
  for (let fights = 0; fights < 13; fights++) {
    await on('.match-head')
    const before = await read(),
      round = before.arcade.index + 1
    const opponent = await p.locator('.player-1 .fighter-name b').textContent()
    assert.equal(opponent.toLowerCase(), first.ladder[round - 1].p2)
    console.log('beginning fight', round, 'vs', opponent)
    await p.waitForTimeout(1280)
    const attack =
      id === 'miri'
        ? ['', 'l', '', 'k', 'l', '', '', '', 'j', 'j', 'l', '']
        : ['', '', 'l', '', '', 'j', 'j', 'l', '', 'k', '', 'l']
    await p.keyboard.down('d')

    for (let k = 0; k < 1850; k++) {
      const [done, rite, charge, echo, paused, rounds] = await p.evaluate(() => {
        const $ = (s) => document.querySelector(s)
        return [
          !!$('.result'),
          !!$('.rite-act'),
          !!$('.player-0 .powered.ready'),
          !!$('.player-0 .echo-label:not(.empty)'),
          !!$('.pause-panel'),
          document.querySelectorAll('.round-dots .lit').length,
        ]
      })
      if (done) break
      assert.equal(paused, false)
      if (rite) {
        await p.keyboard.up('d')
        if (rites === 0) {
          await snapshot('rite', 205)
          await go('rite')
          rites++
        } else if (spares === 0) {
          await p.waitForTimeout(190)
          await go('spare')
          spares++
        } else {
          await p.waitForTimeout(180)
          await go('rite')
          rites++
        }
        await p.locator('.result').waitFor({ timeout: 10000 })
        break
      }
      const strike = charge && k % 4 === 1 ? 'i' : attack[k % attack.length]
      if (echo && k % 9 === 7) await p.keyboard.press('u')
      if (strike) await p.keyboard.press(strike, { delay: 42 })
      if (!has('fast') && round === 1 && k === 19) await snapshot('fight', 0)
      await p.waitForTimeout(strike ? 49 : 95)
      if (k % 270 === 269) console.log('playing', k, 'rounds', rounds)
    }
    await p.keyboard.up('d')
    await on('.result')
    const next = await read()
    const won = next.wins > before.wins
    const status = await p.locator('.outcome h1').textContent()
    assert.equal(status, won ? 'Victory' : 'Defeat')
    assert.equal(next.arcade.index, won ? Math.min(round, 4) : round - 1)
    if (won) assert(next.arcade.score > before.arcade.score)
    console.log('fight', round, status, next.arcade.score, 'combo', next.combo)
    if (round === 1) await snapshot('result')
    if (next.arcade.complete) {
      assert.equal(round, 5)
      await p.reload()
      await go('mode:continue')
      await on('.ending')
      await snapshot('choice')
      await go('ending:1')
      await snapshot('end')
      const after = await read()
      assert.equal(after.arcade, null)
      assert.equal(after.wins, 5)
      assert.equal(after.high, next.arcade.score)
      assert.deepEqual(after.records[id], [1])
      await go('home')
      await p.reload()
      assert.equal(await p.locator('[data-mode="continue"]').count(), 0)
      await go('records')
      await snapshot('records')
      await go('replay:' + id + ':1')
      await on('.prose')
      await snapshot('replay')
      console.log(
        'PASS 5 arcade wins, last rite choices',
        rites,
        spares,
        ', save, ending, record and replay after reload'
      )
      break
    }
    if (!resumed && won) {
      await p.reload()
      await snapshot('resume', 950)
      assert.equal((await read()).arcade.index, 1)
      await go('mode:arcade')
      await go('select')
      await go('select')
      await on('[data-act="new"]')
      await p.keyboard.press('Escape')
      await p.keyboard.press('Escape')
      await p.keyboard.press('Escape')
      assert.deepEqual((await read()).arcade, next.arcade)
      await go('mode:continue')
      resumed = true
    } else await go('again')
    await on('.versus')
    await go('skip')
  }
  assert.equal((await read()).arcade, null)
  assert.deepEqual(h.errors, [])
} finally {
  await h.close()
}
