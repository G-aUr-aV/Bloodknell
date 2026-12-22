import { Fight, EDGE, ARENA, SPAN } from '../src/fight.js'
import { Cpu } from '../src/cpu.js'
import { cast, ids } from '../src/cast.js'
import assert from 'node:assert/strict'
const times = Number(process.argv[2] || 4)
const wins = ids.map(() => [0, 0]),
  durations = [],
  effects = {},
  highlights = {},
  matchups = ids.map(() => ids.map(() => 0)),
  levels = [0, 0, 0, 0]
let count = 0,
  delays = 0,
  players = [0, 0]
for (const [i, p1] of ids.entries())
  for (const [j, p2] of ids.entries()) {
    if (i === j) continue
    for (let n = 0; n < times; n++) {
      const echo1 = ids[(i + (n % 7) + 1) % 8],
        echo2 = ids[(j + ((n + 1) % 7) + 1) % 8]
      const level = n % 4
      const g = new Fight({ p1, p2, echo1, echo2, skip: true, rounds: 1 })
      const cpus = [new Cpu(0, level, count * 652 + 119), new Cpu(1, level, count * 311 + 243)]
      while (g.tick < 10000 && g.phase !== 'over') {
        g.step(cpus.map((cpu) => cpu.input(g)))
        for (const e of g.drain()) {
          effects[e.type] = (effects[e.type] || 0) + 1
          if (e.type === 'impact' && e.amount) {
            const name = cast[e.id].name + ' ' + e.key
            highlights[name] = (highlights[name] || 0) + e.amount
          }
        }
        for (const f of g.fighters) {
          assert(f.hp >= 0 && f.hp <= f.max)
          assert(f.meter >= 0 && f.meter <= 300)
          assert(f.x >= EDGE - 1 && f.x <= ARENA - EDGE + 1 && f.y >= 0)
        }
        assert(Math.abs(g.fighters[0].x - g.fighters[1].x) <= SPAN + 1)
      }
      assert.equal(g.phase, 'over', p1 + ' ' + p2 + ' #' + n)
      const w = g.winner
      wins[w ? j : i][0]++
      wins[w ? i : j][1]++
      levels[level] += g.tick
      matchupAdd(i, j, w)
      players[w]++
      durations.push(g.tick / 60)
      if (g.cause === 'Time') delays++
      count++
    }
  }
function matchupAdd(i, j, w) {
  if (w === 0) matchups[i][j]++
  else matchups[j][i]++
}
durations.sort((a, b) => a - b)
console.table(
  ids.map((id, i) => ({
    id,
    pct: Math.round((100 * wins[i][0]) / (wins[i][0] + wins[i][1])),
    ...Object.fromEntries(ids.map((name, j) => [name, matchups[i][j]])),
  }))
)
console.log({
  count,
  delays,
  players,
  seconds: [0, 0.25, 0.5, 0.75, 1].map((q) => durations[Math.round((durations.length - 1) * q)].toFixed(1)),
  effects,
})
console.log(
  Object.entries(highlights)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
)
