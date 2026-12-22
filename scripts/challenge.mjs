import { Fight } from '../src/fight.js'
import { Cpu } from '../src/cpu.js'
import { KEY as K } from '../src/keys.js'
import { arcade } from '../src/story.js'
const keys = {
  J: K.p,
  K: K.k,
  L: K.s,
  U: K.echo,
  I: K.super,
  O: K.grab,
  X: K.dash,
  D: K.right,
  A: K.left,
  H: K.block,
  S: K.down,
  W: K.up,
}
const mask = (s) => [...s].reduce((r, x) => r | keys[x], 0)
const routes = [
  'D D DL D D DJ DJ DL D DK D DL',
  'D DL D DK DL D D D DJ DJ DL D',
  'DL D D D DL D D D',
  'D D D DJ DJ DJ D D DK D DL D',
  'D D DK DK DL D D D DK DK DL D D D',
  'D D DK D DJ D DJ D DL D D DK D D DL D',
  'L _ _ _ L _ _ _ L _ _ _',
  'K _ K _ K _ K _',
]
const tests = Number(process.argv[2] || 10)
for (const p1 of process.argv.length > 3 ? process.argv.slice(3) : ['miri', 'sena', 'yara', 'kavi']) {
  const leadEcho = p1 === 'miri' ? 'sena' : 'miri'
  const rates = []
  for (const route of routes) {
    const seq = route.split(' ').map(mask)
    const rank = { p1, route }
    for (let level = 0; level < 4; level++) {
      let wins = 0,
        rounds = 0,
        total = 0
      for (let j = 0; j < tests; j++) {
        const { ladder } = arcade(p1, leadEcho, level, 12313 + j * 4354)
        for (const [index, r] of ladder.entries()) {
          const g = new Fight({ p1, echo1: leadEcho, ...r, skip: true, rounds: 1 })
          const bot = new Cpu(1, level > 0 ? level + (index - 2) * 0.21 : 0, j * 731 + index * 87 + 248)
          for (let f = 0; g.phase === 'fight' || g.phase === 'cinema'; f++) {
            const t = Math.floor(f / 6)
            let input = seq[t % seq.length]
            if (f % 6 === 0) {
              if (g.fighters[0].hp / g.fighters[0].max <= 0.3 && t % 4 === 0) input = K.super
              if (t % 9 === 7 && t > 2 && route.includes('D')) input |= K.echo
            }
            if (f % 6 > 3) input &= K.right
            g.step([input, bot.input(g)])
            g.drain()
          }
          wins += g.winner === 0 ? 1 : 0
          rounds++
          total += g.tick / 60
        }
      }
      rank[level] = Math.round((wins * 100) / rounds) + '% / ' + (total / rounds).toFixed(1)
    }
    rates.push(rank)
  }
  console.table(rates)
}
