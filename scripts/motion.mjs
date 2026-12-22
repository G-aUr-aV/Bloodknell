// Contact sheets of the actual Phaser canvas. No character rendering
// is duplicated here. Jump directly to each of the three contact frames.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { harness, click, outputs } from './browser.mjs'
import { ids } from '../src/cast.js'
const has = (k) => process.argv.includes('--' + k)
const engine = has('webkit') ? 'webkit' : 'chromium'
const h = await harness(engine, { gl: has('gl'), standalone: has('standalone') })
try {
  const p = await h.make(960, 540)
  const go = (id) => click(p, id)
  await p.goto(h.url)
  await p.evaluate(() => {
    const Phaser = window.Phaser
    const Engine = Phaser.Game
    Phaser.Game = class extends Engine {
      constructor(...args) {
        super(...args)
        window.game = this
      }
    }
  })
  const times = [28, 35, 40, 43, 52, 57, 61, 66, 74]
  for (const id of ids) {
    await go('mode:lab')
    await go('pick:' + id)
    await go('select')
    await go('select')
    await p.locator('.lesson').waitFor()
    const imgs = await p.evaluate((steps) => {
      const game = window.game
      game.loop.sleep()
      const scene = game.scene.scenes[0],
        g = scene.g
      const pass = []
      for (const ev of ['keydown', 'keyup'])
        dispatchEvent(new KeyboardEvent(ev, { code: 'KeyI', bubbles: true, cancelable: true }))
      for (let t = 0; t < 113; t++) {
        game.step(2000 + (g.tick * 1000) / 60, 1000 / 60)
        if (g.phase === 'cinema' && steps.includes(g.elapsed))
          pass.push(game.canvas.toDataURL('image/jpeg', 0.9).split(',')[1])
      }
      game.loop.wake()
      return pass
    }, times)
    assert.equal(imgs.length, times.length)
    const sheets = await Promise.all(
      imgs.map(async (data, i) => {
        const image = Buffer.from(data, 'base64')
        const input = await sharp(image).resize(448, 252).toBuffer()
        return { input, left: (i % 3) * 448, top: Math.floor(i / 3) * 252 }
      })
    )
    const file = outputs + id + '-sequence.jpg'
    await sharp({ create: { width: 1344, height: 756, channels: 3, background: 'black' } })
      .composite(sheets)
      .jpeg({ quality: 94 })
      .toFile(file)
    assert(fs.statSync(file).size > 40000)
    console.log(id, 'contact sheet ready')
    await go('pause')
    await go('home')
  }
  assert.deepEqual(h.errors, [])
} finally {
  await h.close()
}
