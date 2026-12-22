import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cast, ids } from '../src/cast.js'
import { Fight } from '../src/fight.js'
import { idle, place, attacking } from '../src/poses.js'
import { tools } from '../src/moves.js'
import { strikePoint } from '../src/choreo.js'
import { KEY } from '../src/keys.js'

test('Eight different idle rhythms, three distinct special sequences apiece', () => {
  const rhythms = new Set()
  for (const id of ids) {
    const poseList = Array.from({ length: 119 }, (_, n) => idle(id, n))
    rhythms.add(poseList.join(''))
    assert.equal(new Set(poseList).size, 4)
    const routes = new Set()
    for (const key of ['s', 'b', 'd']) {
      const m = tools[id][key],
        frames = new Set()
      for (let at = 0; at < m.total; at++) {
        const frame = attacking({ key, m, at }, id)
        assert(Number.isInteger(frame) && frame >= 0 && frame < 60)
        frames.add(frame)
      }
      assert(frames.size >= 2)
      routes.add([...frames].join(','))
    }
    assert.equal(routes.size, 3, id)
  }
  assert.equal(rhythms.size, 8)
})

test('All Knells and Last Rites mirror correctly, with contact on each attack beat', () => {
  const tracks = new Set()
  for (const id of ids)
    for (const rite of [false, true]) {
      const player0 = new Fight({ p1: id, p2: cast[id].rival, skip: true })
      const player1 = new Fight({ p2: id, p1: cast[id].rival, skip: true })
      const actors = [player0, player1]
      for (const [i, g] of actors.entries()) {
        g.startCinema(g.fighters[i], g.fighters[1 - i], rite)
        g.drain()
      }
      const cues = [],
        track = []
      for (let n = 0; n < 94; n++) {
        for (const k of [0, 1]) {
          const a = place(player0.fighters[k], player0)
          const b = place(player1.fighters[1 - k], player1)
          assert.equal(a.frame, b.frame)
          assert.equal(a.face, -b.face)
          assert(Math.abs(a.x + b.x - 1920) < 0.00001)
          assert(a.y === b.y && a.y >= 0)
          assert(a.alpha >= 0 && a.alpha <= 1)
          assert(Number.isInteger(a.frame) && a.frame >= 0 && a.frame < 60)
          if (!k) track.push([a.x, a.y, a.frame])
        }
        for (const g of actors) {
          g.step()
          for (const e of g.drain()) {
            if (e.type !== 'strike') continue
            const contact = strikePoint(e, g)
            const receiver = place(g.fighters[1 - e.i], g)
            assert(Math.abs(contact.x - receiver.x) < 32)
            assert(contact.y > receiver.y)
            if (g === player0) cues.push(g.elapsed)
          }
        }
      }
      assert.deepEqual(cues, [29, 43, 66])
      assert.equal(player0.phase, rite ? 'outro' : 'fight')
      tracks.add(JSON.stringify(track))
    }
  assert.equal(tracks.size, 16)
})

test('Fighter tint expires during hit stop, even if the current move has frozen', () => {
  const game = new Fight({ skip: true })
  game.fighters[0].x = 997
  game.step([KEY.p, 0])
  for (let n = 0; n < 20 && !game.freeze; n++) game.step()
  const target = game.fighters[1]
  assert(game.tick < target.flashUntil)
  game.step()
  game.step()
  assert(game.freeze > 0)
  assert(game.tick >= target.flashUntil)
})
