import { cast } from './cast.js'

// Startup, active, recovery, range (includes the target's front edge), raw damage.
// One tick is 1/60 second. Poses are indexed in the fighter's five 12-cell sheets.
function move(name, anim, start, active, recovery, range, dmg, extra = {}) {
  return {
    name,
    anim,
    start,
    active,
    recovery,
    range,
    dmg,
    level: 'mid',
    push: 6,
    stun: 18,
    ...extra,
    total: start + active + recovery,
  }
}

const techniques = {
  yara: [
    [10, 6, 20, 221, 112, { drive: 182, push: 14, knock: true }],
    [17, 5, 19, 238, 130, { evade: [3, 12], slip: 93, drive: 185, push: 12, anim: 'hook', launch: 12 }],
    [19, 6, 25, 325, 122, { level: 'low', floor: true, knock: true, push: 8 }],
  ],
  izen: [
    [18, 1, 27, 0, 90, { shot: 'wave', level: 'low', velocity: 15, anim: 'power' }],
    [5, 15, 22, 0, 125, { parry: true, anim: 'skill' }],
    [14, 7, 26, 244, 114, { drive: 54, launch: 21, anim: 'power', anti: true }],
  ],
  bram: [
    [16, 7, 30, 219, 132, { drive: 216, armor: 1, push: 20, knock: true }],
    [10, 3, 31, 181, 164, { level: 'throw', drive: 24, knock: true, anim: 'heave', push: 13 }],
    [26, 9, 25, 435, 135, { level: 'low', floor: true, knock: true, armor: 1 }],
  ],
  vela: [
    [9, 4, 20, 230, 64, { drive: 124, hits: [0, 8], second: 'low', push: 9, knock: true }],
    [19, 5, 20, 240, 110, { warp: true, evade: [6, 15], push: 9, anim: 'skill' }],
    [16, 7, 22, 237, 120, { level: 'over', hop: 75, drive: 222, knock: true, push: 13 }],
  ],
  miri: [
    [10, 4, 16, 213, 42, { drive: 76, hits: [0, 6, 12], stun: 22, push: 5 }],
    [21, 5, 19, 238, 138, { level: 'over', hop: 63, drive: 92, anim: 'power', launch: 13 }],
    [13, 6, 17, 240, 64, { level: 'low', duck: true, drive: 110, hits: [0, 8], anim: 'skill', knock: true }],
  ],
  sena: [
    [16, 7, 17, 257, 129, { hop: 158, level: 'over', drive: 239, knock: true }],
    [13, 6, 18, 350, 95, { slip: 54, tip: 251, drive: 65, anim: 'thrust', push: 11 }],
    [16, 7, 20, 335, 103, { level: 'low', floor: true, knock: true }],
  ],
  kavi: [
    [12, 5, 22, 245, 61, { hop: 62, drive: 145, hits: [0, 9], push: 12, knock: true, anti: true }],
    [11, 6, 15, 227, 96, { drive: 47, launch: 23, rise: true, anti: true, anim: 'lift' }],
    [18, 6, 22, 233, 141, { drive: 110, hop: 78, level: 'over', knock: true }],
  ],
  nima: [
    [15, 1, 24, 0, 88, { shot: 'orb', velocity: 18 }],
    [20, 1, 20, 0, 103, { shot: 'lantern', velocity: 7, anim: 'power' }],
    [28, 5, 26, 95, 119, { trap: true, launch: 14, anti: true }],
  ],
}
export const SUPER_COST = 300
export const BREAK_COST = 200
export const ECHO_TIME = 490
export const STUN_LIMIT = 8
export function canKnell(f) {
  return !f.usedSuper && (f.meter >= SUPER_COST || (!f.lastChance && f.hp <= f.max * 0.3 && f.hp > 0))
}
export const command = {
  p: 'Strike',
  k: 'Kick',
  s: 'Special',
  b: 'Back + Special',
  d: 'Down + Special',
  hook: 'Cross',
  sweep: 'Sweep',
  lift: 'Launcher',
  heel: 'Overhead',
  grab: 'Throw',
  airP: 'Diving strike',
  airK: 'Flying kick',
  echo: 'Echo',
  super: 'Knell',
  counter: 'Reversal',
}
export function movesFor(id) {
  const c = cast[id]
  const plus = id === 'bram' ? 3 : id === 'nima' || id === 'izen' || id === 'sena' ? 1 : 0
  const punchRange = {
    yara: 199,
    bram: 210,
    izen: 220,
    vela: 236,
    miri: 200,
    sena: 280,
    kavi: 201,
    nima: 223,
  }[id]
  const kickRange = id === 'kavi' ? 270 : id === 'miri' ? 225 : 249
  const list = {
    p: move('Strike', 'jab', 6 + plus, 4, 10 + plus, punchRange, 33 + c.power * 4, {
      drive: 22,
      level: 'high',
      push: 2.6,
      stun: 17,
      basic: 1,
    }),
    hook: move('Cross', 'hook', 7 + plus, 4, 13, punchRange + 8, 40 + c.power * 5, {
      drive: 31,
      push: 3.3,
      stun: 19,
      basic: 2,
    }),
    end: move('Haymaker', 'hook', 10 + plus, 5, 19, punchRange + 16, 62 + c.power * 5, {
      drive: 40,
      push: 12,
      knock: true,
    }),
    k: move('Kick', 'kick', id === 'kavi' ? 8 : 10 + plus, 5, 16, kickRange, 57 + c.power * 4, {
      drive: 24,
      push: 4.9,
      stun: 20,
      basic: 1,
      anti: true,
    }),
    knee: move('High kick', 'high', 8 + plus, 5, 16, kickRange + 4, 67 + c.power * 4, {
      drive: 46,
      push: 4.8,
      stun: 20,
      basic: 2,
      anti: true,
    }),
    heel: move('Overhead', 'high', 17 + plus, 5, 19, kickRange, 100, {
      level: 'over',
      knock: true,
      drive: 39,
      push: 9,
    }),
    sweep: move('Sweep', 'sweep', 12 + plus, 6, 20, kickRange + 4, 82 + c.power * 3, {
      level: 'low',
      knock: true,
      duck: true,
      drive: 32,
      push: 7,
    }),
    lift: move(c.lift, 'lift', 11 + plus, 6, 19, punchRange + 16, 88 + c.power * 3, {
      launch: 22,
      drive: 49,
      anti: true,
      push: 5,
      duckStart: true,
    }),
    grab: move('Throw', 'heave', 8, 3, 24, id === 'bram' ? 171 : 149, id === 'bram' ? 141 : 119, {
      level: 'throw',
      drive: 12,
      knock: true,
      push: 13,
    }),
    airP: move('Diving strike', 'airP', 5, 13, 10, punchRange + 20, 65, { level: 'over', push: 4, stun: 20 }),
    airK: move('Flying kick', 'airK', 7, 15, 11, kickRange, 79, { level: 'over', push: 6, stun: 22 }),
    counter: move('Still Water', 'skill', 4, 5, 13, 342, 135, {
      drive: 76,
      push: 13,
      launch: 13,
      anti: true,
    }),
    super: move(c.super, 'super', 11, 6, 34, 278, 275, {
      drive: 218,
      armor: 1,
      anti: true,
      push: 21,
      knock: true,
      cinematic: true,
    }),
  }
  const keys = ['s', 'b', 'd']
  for (const [i, t] of techniques[id].entries()) {
    const [start, active, lag, reach, dmg, extra] = t
    const offsets = extra.hits || [0],
      key = keys[i]
    list[key] = move(
      c.specials[i][0],
      i === 2 ? 'power' : 'skill',
      start,
      active + offsets.at(-1),
      lag,
      reach,
      dmg,
      { special: true, window: active, ...extra }
    )
  }
  return list
}
export const tools = Object.fromEntries(Object.keys(cast).map((id) => [id, movesFor(id)]))

// An echo has an independent active window. Its operator can move as soon as it appears.
export const aidSpec = {
  yara: ['lift', 11, 217, 76, { launch: 21, anti: true }],
  izen: ['power', 19, 0, 68, { level: 'low', shot: 'wave', velocity: 14 }],
  bram: ['power', 31, 402, 83, { level: 'low', floor: true, knock: true }],
  vela: ['skill', 12, 227, 39, { hits: [0, 8], second: 'low' }],
  miri: ['skill', 11, 204, 28, { hits: [0, 6, 12], stun: 24 }],
  sena: ['skill', 19, 249, 79, { level: 'over', hop: 95, knock: true }],
  kavi: ['skill', 12, 255, 46, { hits: [0, 9], hop: 65, anti: true }],
  nima: ['power', 19, 0, 76, { shot: 'lantern', velocity: 8 }],
}
export function echoMove(id) {
  const [anim, delay, range, amount, extra] = aidSpec[id]
  return move(cast[id].assist, anim, delay, 4 + (extra.hits?.at(-1) ?? 0), 17, range, amount, {
    push: 4,
    special: true,
    window: 4,
    ...extra,
  })
}
