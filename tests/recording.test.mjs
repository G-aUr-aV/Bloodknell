import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fight } from '../src/fight.js'
import { Recording } from '../src/replay.js'
import { Cpu } from '../src/cpu.js'
import { ids } from '../src/cast.js'
import { KEY } from '../src/keys.js'
for (const [j, id] of ids.entries()) {
  test('Replay reconstructs every ' + id + ' hit and the match verdict from inputs', () => {
    const g = new Fight({ p1: id, p2: ids[(j + 3) % 8], echo1: ids[(j + 2) % 8], echo2: ids[(j + 1) % 8] })
    const film = new Recording(g)
    const cpus = [new Cpu(0, j % 4, j + 44), new Cpu(1, 1, j + 78)]
    const recorded = []
    for (let n = 0; n < 20000 && g.phase !== 'over'; n++) {
      const inputs = cpus.map((cpu) => cpu.input(g))
      if (n % 300 === 0) g.autoStep[0] = !g.autoStep[0]
      if (g.phase === 'rite' && g.elapsed === 17) inputs[g.winner] = KEY.s
      film.push(inputs, g)
      g.step(inputs)
      recorded.push(...g.drain())
    }
    assert.equal(g.phase, 'over')
    assert.equal(g.tick, film.length)
    assert(film.rounds.length >= 2)
    const play = film.create()
    const playback = []
    while (film.apply(play)) playback.push(...play.drain())
    assert.deepEqual(playback, recorded)
    const part = film.seek(film.length - 340)
    while (film.apply(part)) part.drain()
    assert.deepEqual(part.fighters, g.fighters)
    assert.deepEqual(part.stats, g.stats)
    assert.equal(part.winner, g.winner)
  })
}
