import { ids, stages } from './cast.js'
import { layouts, bindable } from './keys.js'
const name = 'bloodknell.v1'
const count = (v) => Number.isSafeInteger(v) && v >= 0
function validRun(r) {
  return (
    r &&
    ids.includes(r.p1) &&
    ids.includes(r.echo1) &&
    r.p1 !== r.echo1 &&
    count(r.index) &&
    r.index < 5 &&
    count(r.difficulty) &&
    r.difficulty <= 3 &&
    count(r.score) &&
    count(r.best) &&
    (!r.complete || r.index === 4) &&
    Array.isArray(r.ladder) &&
    r.ladder.length === 5 &&
    r.ladder.every(
      (b) =>
        b &&
        ids.includes(b.p2) &&
        ids.includes(b.echo2) &&
        new Set([r.p1, r.echo1, b.p2, b.echo2]).size === 4 &&
        typeof b.stage === 'string' &&
        Object.hasOwn(stages, b.stage)
    ) &&
    new Set(r.ladder.map((b) => b.p2)).size === 5
  )
}
export function profile() {
  const prefs = {
    master: true,
    music: 55,
    effects: 82,
    voices: 86,
    shake: true,
    motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    low: false,
    control: 'auto',
    assist: true,
    hints: true,
    custom: [],
    difficulty: 1,
  }
  const state = {
    prefs,
    last: 'yara',
    partner: 'miri',
    rival: 'izen',
    stage: 'dusk',
    arcade: null,
    trained: false,
    records: {},
    wins: 0,
    losses: 0,
    high: 0,
    combo: 0,
    storage: true,
  }
  try {
    const data = JSON.parse(localStorage.getItem(name) || '{}') || {}
    for (const field of Object.keys(prefs)) {
      const v = data.prefs?.[field]
      if (typeof v === 'boolean' && typeof prefs[field] === 'boolean') prefs[field] = v
      if (typeof prefs[field] === 'number' && count(v) && v <= (field === 'difficulty' ? 3 : 100))
        prefs[field] = v
    }
    if (['auto', 'keys', 'touch'].includes(data.prefs?.control)) prefs.control = data.prefs.control
    for (const [i, layout] of layouts.entries()) {
      const v = data.prefs?.custom?.[i]
      if (Array.isArray(v) && v.length === layout.length && v.every(bindable) && new Set(v).size === v.length)
        prefs.custom[i] = v
    }
    const p1 = prefs.custom[1] || layouts[1],
      p2 = prefs.custom[2] || layouts[2]
    if (p1.some((code) => p2.includes(code))) prefs.custom.length = prefs.custom[0] ? 1 : 0
    for (const key of ['last', 'partner', 'rival']) if (ids.includes(data[key])) state[key] = data[key]
    if (typeof data.stage === 'string' && Object.hasOwn(stages, data.stage)) state.stage = data.stage
    if (validRun(data.arcade)) {
      const { p1, echo1, score, best, seed, index, difficulty, complete, ladder } = data.arcade
      state.arcade = {
        p1,
        echo1,
        score,
        best,
        index,
        difficulty,
        seed: count(seed) ? seed : 0,
        ladder: ladder.map(({ p2, echo2, stage }) => ({ p2, echo2, stage })),
      }
      if (complete === true) state.arcade.complete = true
    }
    for (const k of ids) {
      const vals = data.records?.[k]
      if (Array.isArray(vals)) state.records[k] = [0, 1].filter((n) => vals.includes(n))
    }
    state.trained = data.trained === true
    for (const key of ['wins', 'losses', 'high', 'combo']) if (count(data[key])) state[key] = data[key]
  } catch {
    state.storage = false
  }
  state.write = () => {
    try {
      localStorage.setItem(name, JSON.stringify(state))
      state.storage = true
    } catch {
      state.storage = false
    }
  }
  state.write()
  return state
}
