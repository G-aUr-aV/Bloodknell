// Record the actual release UI and Phaser canvas, with two keyboard players.
// This is not loaded by the application. The only clock changes happen inside
// this isolated browser so that screenshot I/O never changes the match.
import fs from 'node:fs'
import { harness } from './browser.mjs'
import { clips, take } from './takes.mjs'
import { Sound } from '../src/audio.js'
import { Fight } from '../src/fight.js'
import { layouts } from '../src/keys.js'
import { randomStream } from '../src/cpu.js'
import assert from 'node:assert/strict'
const h = await harness('chromium')
const path = '.tmp/reel/'
const fps = 60
const arg = process.argv[2]
const width = 1280,
  height = 720
fs.mkdirSync(path, { recursive: true })
const master = []
const random = randomStream(47621)
async function prepare(silent = true) {
  const p = await h.make(width, height)
  await p.goto(h.url)
  await p.evaluate(async (silent) => {
    await document.fonts.ready
    const anim = new Map()
    window.sync = (t) => {
      for (const a of document.getAnimations()) {
        if (!anim.has(a)) {
          a.pause()
          anim.set(a, t)
        }
        a.currentTime = (Math.max(0, t - anim.get(a)) * 1000) / 60 + 0.1
      }
    }
    window.act = (key) => document.querySelector('[data-act="' + key + '"]').click()
    window.readyArt = async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((im) => im.decode()))
    }
    // Prevent a live audio context from drumming through the accelerated pre-roll.
    if (silent) window.act('sound')
    const Phaser = window.Phaser
    const Game = Phaser.Game
    Phaser.Game = class extends Game {
      constructor(...args) {
        super(...args)
        window.game = this
      }
    }
    window.sync(0)
  }, silent)
  return p
}
async function segment(p, name, count, events, step) {
  master.push({ name, count, events })
  if (arg && arg !== name) return
  fs.mkdirSync(path + name, { recursive: true })
  console.log(name, count, 'frames')
  const client = await p.context().newCDPSession(p)
  for (let t = 0; t < count; t++) {
    const state = await step(t)
    if (t === 0 || t === count - 1) console.log(' ', t, state)
    const { data } = await client.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 94,
      captureBeyondViewport: false,
      optimizeForSpeed: true,
    })
    fs.writeFileSync(path + name + '/' + String(t).padStart(4, '0') + '.jpg', Buffer.from(data, 'base64'))
  }
  await client.detach()
}
async function run() {
  const p = await prepare(false)
  const homeSounds = [
    [0, 'fx', 'gong', 0.69, 0.87],
    [0.24, 'v', 'title', 1, 1],
  ]
  await segment(p, 'title', 102, homeSounds, (i) => p.evaluate((i) => window.sync(i), i))
  await p.close()
  for (const c of clips) {
    const vs = c === clips[0]
    const match = take(c)
    const { inputs, start, end } = match
    const page = await prepare()
    const [p1, echo1, p2, echo2] = c.roster
    const configured = await page.evaluate(
      async ({ roster, stage, inputs, layouts }) => {
        const { act } = window
        act('mode:local')
        for (const id of roster) {
          act('pick:' + id)
          act('select')
        }
        act('stage:' + stage)
        const later = window.setTimeout
        const queue = []
        window.setTimeout = (fn, ms, ...args) => {
          queue.push({ fn, ms, args, done: false })
          return -1
        }
        act('fight')
        window.setTimeout = later
        window.timeline = (t) => {
          for (const e of queue)
            if (!e.done && (t * 1000) / 60 >= e.ms) {
              e.done = true
              e.fn(...e.args)
            }
          window.sync(t)
          return document.getElementById('line')?.textContent
        }
        await window.readyArt()
        window.sync(0)
        window.inputs = inputs
        window.maps = layouts
        return queue.map((q) => q.ms)
      },
      { roster: c.roster, stage: c.stage, inputs, layouts: layouts.slice(1) }
    )
    await page.waitForFunction(() => window.game?.scene.scenes[0]?.onStage)
    await page.evaluate(() => window.game.loop.sleep())
    if (vs) {
      console.log('dialogue clock', configured)
      const dialogue = [
        [0, 'fx', 'gust', 0.77, 1],
        [0.3, 'v', 'miri-sena', 1, 1],
        [1.95, 'v', 'sena-miri', 1, 1],
      ]
      await segment(page, 'exchange', 262, dialogue, (i) => page.evaluate((i) => window.timeline(i), i))
    }
    const fx = []
    // Use the game's own event routing to write the same pan, gain, asset,
    // pitch and timing to the offline soundtrack.
    const sim = new Fight({ p1, echo1, p2, echo2 })
    const sound = new Sound({})
    const prevRandom = Math.random
    let when = 0
    sound.hit = (key, level, pitch = 1, pan = 0, dt = 0) => fx.push([when + dt, 'fx', key, level, pitch, pan])
    sound.say = (key, dt = 0, pitch = 1) => fx.push([when + dt, 'v', key, 1, pitch])
    Math.random = random
    for (let i = 0; i < inputs.length; i++) {
      sim.step(inputs[i])
      const list = sim.drain()
      if (i < start) continue
      when = (i - start) / fps
      for (const e of list) sound.on(e, sim)
    }
    Math.random = prevRandom
    const initial = await page.evaluate(async (start) => {
      window.act('skip')
      const game = window.game
      const scene = game.scene.scenes[0]
      if (scene.g.tick !== 0) throw Error('Missed the start')
      const prior = [0, 0]
      window.advance = (t) => {
        const pair = window.inputs[t]
        for (let i = 0; i < 2; i++) {
          const delta = pair[i] ^ prior[i]
          for (let k = 0; k < 12; k++)
            if (delta & (1 << k)) {
              const down = pair[i] & (1 << k)
              const key = window.maps[i][k]
              dispatchEvent(
                new KeyboardEvent(down ? 'keydown' : 'keyup', {
                  code: key,
                  key,
                  cancelable: true,
                  bubbles: true,
                })
              )
            }
          prior[i] = pair[i]
        }
        if (t < start - 55) scene.bridge.advance(1000 / 60)
        else game.step(3000 + (t * 1000) / 60, 1000 / 60)
        if (t >= start - 55) window.sync(t)
        if (scene.g.tick !== t + 1) throw Error('Clock at ' + scene.g.tick + ' expected ' + (t + 1))
        return [scene.g.tick, scene.g.phase, ...scene.g.fighters.map((f) => f.hp)]
      }
      for (let t = 0; t < start; t++) window.advance(t)
      await window.readyArt()
      return scene.g.tick
    }, start)
    assert.equal(initial, start)
    await segment(page, c.stage, end - start, fx, (i) => page.evaluate((i) => window.advance(i), i + start))
    if (!arg || arg === c.stage) {
      const state = await page.evaluate(() => window.game.scene.scenes[0].g.fighters.map((f) => f.hp))
      assert.deepEqual(
        state,
        sim.fighters.map((f) => f.hp)
      )
    }
    await page.close()
  }
  assert.deepEqual(h.errors, [])
  fs.writeFileSync(path + 'timeline.json', JSON.stringify({ width, height, fps, segments: master }, null, 2))
  console.log(
    'Recorded',
    master.reduce((s, clip) => s + clip.count, 0),
    'frames'
  )
}
try {
  await run()
} finally {
  await h.close()
}
