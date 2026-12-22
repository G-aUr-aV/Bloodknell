import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Fight } from '../src/fight.js'
import { cast, ids } from '../src/cast.js'
import { KEY as K } from '../src/keys.js'
import { passed, drills, demonstration } from '../src/guide.js'

const mask = (name) => (name === 'b' ? K.left | K.s : K[name])
const attempt = (p1, step, interval = 12, echo1 = ids.find((x) => x !== p1)) => {
  const arena = new Fight({ p1, lab: true, echo1 })
  arena.practiceReset()
  const cmd = cast[p1].string.map(mask)
  let hits = []
  for (let i = 0; i < 128; i++) {
    const m = [
      K.p,
      K.down | K.k,
      K.left | K.k,
      K.block,
      !(i % interval) ? cmd[i / interval] || 0 : 0,
      K.echo,
      K.super,
    ][step]
    const opp = step === 1 ? K.block : step === 2 ? K.block | K.down : step === 3 && i === 18 ? K.p : 0
    arena.step([i > 0 && step !== 3 && step !== 4 ? 0 : m, opp])
    for (const event of arena.drain()) {
      if (event.type === 'impact') hits.push([arena.tick, event.key, event.combo])
      if (passed(event, step)) return true
    }
  }
  assert.fail(
    'Could not complete ' +
      cast[p1].name +
      ' ' +
      drills[step].name +
      ' at ' +
      interval +
      ' ticks, with ' +
      echo1 +
      ' / ' +
      JSON.stringify(hits)
  )
}
for (const id of ids) {
  test(cast[id].name + ' can complete the full training sequence', () => {
    for (let i = 0; i < drills.length; i++) attempt(id, i)
    for (const echo of ids) if (echo !== id) attempt(id, 5, 12, echo)
  })
  test(cast[id].name + ' accepts fast taps and linked hits at different speeds', () => {
    for (let n = 6; n <= 19; n++) attempt(id, 4, n)
  })
}

test('Every Show me example performs the actual drill with every legal partner', () => {
  for (const p1 of ids)
    for (const echo1 of ids.filter((id) => id !== p1))
      for (const [step, drill] of drills.entries()) {
        const g = new Fight({
          p1,
          echo1,
          p2: ids.find((id) => id !== p1 && id !== echo1),
          lab: true,
          autoStep: [true, false],
        })
        g.practiceReset()
        const seen = new Set()
        let success = false
        for (let tick = 1; tick <= 146; tick++) {
          const cue = demonstration(step, cast[p1], tick)
          if (cue) seen.add(cue.beat)
          const dummy =
            step === 1 ? K.block : step === 2 ? K.block | K.down : step === 3 && tick % 48 === 19 ? K.p : 0
          g.step([cue?.bits || 0, dummy])
          if (g.drain().some((e) => passed(e, step))) {
            success = true
            break
          }
        }
        assert(success, p1 + ' / ' + echo1 + ' / ' + drill.key)
        assert.equal(seen.size, drill.key === 'route' ? 3 : 1)
      }
})
