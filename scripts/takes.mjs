// A score for two local players. Keys are held for one tick unless an
// interval is specified. Regenerate the fight reel using only legal inputs.
import { Fight } from '../src/fight.js'
import { KEY } from '../src/keys.js'
import { pathToFileURL } from 'node:url'
import { canKnell } from '../src/moves.js'

const buttons = { ...KEY }
function hold(t, list) {
  return list
    .filter(([start, , length = 1]) => t >= start && t < start + length)
    .reduce(
      (bits, [, names]) =>
        names.split(' ').reduce((v, name) => {
          if (!buttons[name]) throw Error('Unknown button ' + name)
          return v | buttons[name]
        }, bits),
      0
    )
}
export const clips = [
  {
    roster: ['miri', 'izen', 'sena', 'bram'],
    stage: 'garden',
    first: 49,
    last: 261,
    keys: [
      [
        [0, 'right', 25],
        [25, 'p'],
        [35, 'k'],
        [43, 'left s'],
        [134, 'echo'],
        [155, 'right', 34],
        [187, 'p'],
        [197, 'p'],
        [205, 's'],
      ],
      [
        [0, 'left', 17],
        [122, 's'],
        [169, 'right s'],
      ],
    ],
  },
  {
    roster: ['yara', 'kavi', 'izen', 'miri'],
    stage: 'tide',
    first: 85,
    last: 201,
    keys: [
      [
        [0, 'right', 12],
        [10, 'up right'],
        [29, 'k'],
        [68, 'p'],
        [77, 'p'],
        [86, 's'],
        [118, 'echo'],
        [140, 'right', 25],
        [170, 'down p'],
      ],
      [
        [1, 's'],
        [56, 'right s'],
        [128, 'down s'],
      ],
    ],
  },
  {
    roster: ['bram', 'yara', 'vela', 'sena'],
    stage: 'forge',
    first: 90,
    last: 211,
    keys: [
      [
        [0, 'right', 23],
        [25, 'down s'],
        [57, 'echo'],
        [98, 's'],
      ],
      [
        [0, 'left', 8],
        [19, 'right s'],
        [62, 's'],
        [117, 'echo'],
        [148, 'down s'],
      ],
    ],
  },
  {
    roster: ['kavi', 'vela', 'nima', 'sena'],
    stage: 'vault',
    first: 85,
    last: 201,
    keys: [
      [
        [1, 'up right'],
        [22, 'k'],
        [48, 'left s'],
        [69, 'k'],
        [43, 'echo'],
        [149, 'right', 18],
        [168, 's'],
      ],
      [
        [0, 'left s'],
        [55, 'p'],
        [106, 'down s'],
        [158, 'echo'],
      ],
    ],
  },
  {
    roster: ['sena', 'kavi', 'yara', 'bram'],
    stage: 'summit',
    first: 0,
    last: 0,
    dynamic(g) {
      const [p, b] = g.fighters
      if (g.phase === 'cinema') return [0, 0]
      if (
        canKnell(p) &&
        !p.action &&
        !p.knocked &&
        !p.stun &&
        !b.down &&
        !b.immune &&
        !b.knocked &&
        !b.stun
      ) {
        return [Math.abs(p.x - b.x) < 292 ? KEY.super : KEY.right, 0]
      }
      const away = p.hp > p.max * 0.3
      const mask = away ? KEY.left : KEY.right
      return [mask, away ? KEY.left | (g.tick % 16 === 3 ? KEY.p : 0) : 0]
    },
    event: 'cinema',
    before: 55,
    after: 111,
  },
  {
    roster: ['miri', 'yara', 'sena', 'nima'],
    stage: 'dusk',
    first: 0,
    last: 0,
    dynamic(g) {
      if (g.phase === 'rite') return [g.elapsed === 33 ? KEY.s : 0, 0]
      if (g.phase !== 'fight') return [0, 0]
      const x = g.elapsed % 77
      const action = x === 4 ? KEY.p : x === 14 ? KEY.k : x === 26 ? KEY.s : x === 60 ? KEY.k : 0
      return [KEY.right | action, 0]
    },
    event: 'rite',
    before: 62,
    after: 195,
  },
]
export function take(clip, debug = false) {
  const [p1, echo1, p2, echo2] = clip.roster
  const game = new Fight({ p1, echo1, p2, echo2 })
  const events = [],
    inputs = []
  let start = clip.first,
    end = clip.last
  for (let t = 0; t < (end || 10800); t++) {
    const pair = clip.dynamic ? clip.dynamic(game) : clip.keys.map((keys) => hold(t - 79, keys))
    inputs.push(pair)
    game.step(pair)
    const [a, b] = game.fighters
    for (const e of game.drain()) {
      if (e.type === clip.event && !end) {
        start = t - clip.before
        end = t + clip.after
      }
      if (
        ![
          'attack',
          'echo',
          'impact',
          'parry',
          'warp',
          'shot',
          'cinema',
          'strike',
          'rite',
          'outro',
          'start',
          'jump',
        ].includes(e.type)
      )
        continue
      events.push([
        t - 79,
        e.type,
        e.i,
        e.key || e.id,
        e.amount || '',
        e.route ? 'string' : e.combo || '',
        Math.round(b.x - a.x),
      ])
    }
    if (game.phase === 'over') break
  }
  if (!end || inputs.length < end) throw Error('Incomplete ' + clip.stage + ' ' + end)
  if (debug)
    console.log(
      clip.stage,
      start,
      end,
      events
        .filter((e) => e[0] + 79 >= start)
        .map((e) => e.join(' '))
        .join('\n')
    )
  return { clip, inputs, start, end }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) for (const clip of clips) take(clip, true)
