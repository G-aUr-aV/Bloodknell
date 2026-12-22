// Scan small phones, tablets and narrow embedded panes for overlaps.
import { harness, shot, click } from './browser.mjs'
import { ids } from '../src/cast.js'
import { arcade } from '../src/story.js'
import assert from 'node:assert/strict'
const has = (k) => process.argv.includes('--' + k)
const engine = has('webkit') ? 'webkit' : has('firefox') ? 'firefox' : 'chromium'
const h = await harness(engine, { standalone: has('standalone') })
const samples = [
  [320, 568],
  [360, 640],
  [393, 852],
  [430, 932],
  [480, 720],
  [548, 660],
  [720, 800],
  [768, 1024],
  [820, 1180],
  [568, 320],
  [640, 360],
  [667, 375],
  [720, 375],
  [844, 390],
  [915, 412],
  [1024, 768],
  [960, 600],
  [1280, 720],
  [1440, 900],
  [1920, 810],
  [640, 560],
  [580, 550],
  [768, 576],
  [960, 950],
  [576, 576],
  [450, 550],
]
const problems = []
try {
  const p = await h.make(390, 844, true, { reducedMotion: 'reduce' })
  const go = (id) => click(p, id)
  await p.goto(h.url)
  await p.evaluate(
    (data) => {
      const save = JSON.parse(localStorage.getItem('bloodknell.v1'))
      localStorage.setItem(
        'bloodknell.v1',
        JSON.stringify({ ...save, wins: 6, records: { sena: [0] }, arcade: data })
      )
    },
    arcade('sena', 'miri', 2, 809)
  )
  await p.reload()
  async function check(phase, stamp = '') {
    const issues = await p.evaluate(
      ({ phase, ids }) => {
        const $ = (s) => document.querySelector(s)
        const issue = new Set()
        function compare(a, b, what) {
          const x = $(a),
            y = $(b)
          if (!x?.offsetWidth || !y?.offsetWidth) return
          const r = x.getBoundingClientRect(),
            s = y.getBoundingClientRect()
          if (
            Math.min(r.right, s.right) - Math.max(r.left, s.left) > 5 &&
            Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 4
          )
            issue.add(what + ' ' + a + ' overlaps ' + b)
        }
        const bounds = () => {
          for (const el of document.querySelectorAll(
            '#menu button, #menu .identity,#menu .mode-tip, #menu .brand, #menu .pick-head h2,#menu .archetype,#menu .venue-label'
          )) {
            const r = el.getBoundingClientRect()
            if (
              r.width > 1 &&
              r.height > 1 &&
              (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
            )
              issue.add((el.dataset.act || el.className || el.tagName) + ' clipped')
          }
        }
        if (phase === 'title') {
          compare('.home-tools', '.title-zone', '')
          compare('.quick-tools', '.brand', '')
          compare('.quick-tools', '.mode-list', '')
          bounds()
        }
        if (phase === 'pick' || phase === 'assist') {
          for (const id of ids) {
            $('[data-act="pick:' + id + '"]').click()
            compare('.identity', '.roster', id)
            compare('.identity', '.pick-head', id)
            compare('.pick-head h2', '.back', id)
            compare('.pick-head h2', '.fighter-badge', id)
            compare('.roster', '.pick-foot', id)
            compare('.pick-options', '.primary', id)
            bounds()
          }
        }
        if (phase === 'arena') {
          compare('.venue-label', '.venues', '')
          compare('.venues', '.pick-foot', '')
          compare('.pick-options', '.primary', '')
          bounds()
        }
        return [...issue]
      },
      { phase, ids }
    )
    if (issues.length) {
      console.log(stamp, phase, issues.join(' / '))
      problems.push({ stamp, phase, issues })
    }
    if (
      (has('shots') &&
        ['320x568', '568x320', '844x390', '393x852', '1280x720', '450x550', '960x950'].includes(stamp)) ||
      (issues.length && problems.length <= 6)
    ) {
      await shot(p, engine + '-sizing-' + phase + '-' + stamp, 100)
    }
  }
  const scan = async (phase) => {
    for (const [width, height] of samples) {
      await p.setViewportSize({ width, height })
      await p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())))
      await check(phase, width + 'x' + height)
    }
    console.log(phase, samples.length, 'sizes')
    await p.setViewportSize({ width: 1280, height: 720 })
  }
  await scan('title')
  await go('mode:arcade')
  await scan('pick')
  await go('pick:miri')
  await go('select')
  await scan('assist')
  await go('back')
  await go('back')
  await go('mode:duel')
  await go('pick:miri')
  await go('select')
  await go('select')
  await go('pick:miri')
  await go('select')
  await go('stage:vault')
  await scan('arena')
  await go('fight')
  await go('skip')
  await p.locator('#hud[data-phase=fight]').waitFor()
  await shot(p, engine + '-mirror', 699)
  assert.deepEqual(h.errors, [])
  assert.equal(problems.length, 0)
  console.log('PASS all', samples.length, 'viewport sizes and mirror match')
} finally {
  await h.close()
}
