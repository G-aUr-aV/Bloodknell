import { cinemaPose } from './choreo.js'
import { altitude, clamp } from './fight.js'
const cycles = {
  yara: [0, 3, 1, 2, 0, 1, 2],
  izen: [3, 0, 2, 1, 2, 0, 3],
  bram: [3, 0, 1, 2, 3],
  vela: [0, 2, 1, 3, 0],
  miri: [0, 1, 3, 1, 2, 3],
  sena: [2, 3, 1, 0, 2],
  kavi: [0, 3, 1, 2, 1, 3],
  nima: [3, 2, 1, 2, 0, 3],
}
const pace = { yara: 8, izen: 11, bram: 14, vela: 8, miri: 7, sena: 11, kavi: 7, nima: 15 }
const smooth = (t) => t * t * (3 - 2 * t)
// The cells are drawn as separate, full body cels. Each column gives
// a wind-up, contact or recovery beat lined up with the active window.
const activeFrames = {
  jab: [4, 5, 6, 6, 4],
  hook: [5, 5, 7, 7, 5],
  kick: [4, 8, 10, 8, 4],
  high: [5, 8, 9, 8, 4],
  sweep: [13, 13, 11, 11, 13],
  lift: [36, 37, 38, 39, 37],
  skill: [40, 41, 42, 43, 40],
  power: [44, 45, 46, 47, 44],
  airP: [32, 33, 35, 35, 32],
  airK: [32, 33, 34, 34, 33],
  heave: [5, 15, 37, 38, 39],
  thrust: [4, 5, 6, 6, 5],
  super: [40, 45, 42, 46, 47],
}
// A fighter's three commands can share hit rules while using very
// different drawings. For assists we only load the necessary atlas pages.
const specials = {
  yara: { s: [40, 41, 42, 43, 40], b: [4, 36, 7, 38, 37], d: [44, 45, 46, 47, 36] },
  izen: { s: [44, 45, 46, 47, 44], b: [40, 41, 41, 41, 40], d: [36, 37, 38, 39, 37] },
  bram: { s: [40, 41, 42, 43, 41], b: [5, 15, 37, 38, 39], d: [44, 45, 46, 47, 36] },
  vela: { s: [40, 41, 42, 43, 40], b: [44, 28, 6, 7, 4], d: [44, 45, 46, 47, 13] },
  miri: { s: [40, 41, 42, 43, 40], b: [44, 45, 46, 47, 44], d: [44, 13, 11, 47, 13] },
  sena: { s: [40, 41, 42, 43, 40], b: [4, 5, 6, 7, 4], d: [44, 45, 46, 47, 44] },
  kavi: { s: [40, 41, 42, 43, 40], b: [36, 37, 38, 39, 33], d: [44, 45, 46, 47, 8] },
  nima: { s: [40, 41, 42, 43, 40], b: [44, 45, 46, 47, 44], d: [36, 37, 38, 39, 37] },
}
export function attacking(a, id) {
  const { at, m } = a
  let poses = specials[id][a.key] || activeFrames[m.anim]
  if (m.anim === 'heave' && id === 'kavi') poses = [8, 10, 8, 9, 3]
  let slot
  if (at < m.start) slot = at < m.start * 0.35 ? 0 : 1
  else if (at < m.start + m.active) {
    if (m.hits) {
      const tick = at - m.start
      slot = m.hits.some((x) => tick >= x && tick <= x + 2) ? 2 : 1
      if (slot === 2 && tick >= m.hits[1] && id === 'miri')
        return a.key === 'd' ? 47 : tick >= m.hits[2] ? 42 : 7
      if (slot === 2 && tick >= m.hits[1] && id === 'vela') return 43
      if (slot === 2 && tick >= m.hits[1] && id === 'kavi') return 9
    } else slot = 2
  } else slot = at < m.start + m.active + m.recovery * 0.5 ? 3 : 4
  return poses[slot]
}
export const idle = (id, t) => cycles[id][Math.floor(t / pace[id]) % cycles[id].length]
export function pose(f, g) {
  const n = g.elapsed
  const won = g.winner === f.i
  if (g.phase === 'outro' || g.phase === 'over') {
    if (g.winner === -1) return 23
    if (!won) return n < 5 ? 16 : n < 14 ? 19 : 20
    return n < 12 ? idle(f.id, f.age + n) : 56 + Math.min(3, Math.floor((n - 12) / 13))
  }
  if (g.phase === 'rite') return won ? idle(f.id, n) : n % 40 < 21 ? 23 : 17
  if (g.phase === 'intro') return n < 56 ? 48 + Math.floor(n / 14) : idle(f.id, n + 7 * f.i)
  if (f.down) return f.down > 14 ? 20 : f.down > 8 ? 21 : 22
  if (f.knocked) return f.y > 31 ? 19 : 18
  if (f.stun) return f.hurt > 7 ? (f.lastLevel === 'low' ? 17 : 16) : f.stun > 7 ? 18 : 17
  if (f.action) return attacking(f.action, f.id)
  if (f.dash > 0) return f.dash > 10 ? 28 : f.dash > 4 ? 29 : 31
  if (f.y > 0) return f.vy > 7 ? 32 : f.vy > -6 ? 33 : 32
  if (f.guard || f.guarded) return f.crouch || f.input & 8 ? 14 : 12
  if (f.crouch) return 13
  if (f.landed) return 36
  if (f.walk) {
    const p = Math.floor(f.steps / (f.id === 'bram' ? 8 : 6)) % 4
    return 24 + (f.walk === f.face ? p : 3 - p)
  }
  return idle(f.id, f.age)
}

export function place(f, g) {
  let x = f.x,
    y = altitude(f),
    frame = pose(f, g),
    angle = 0,
    face = f.face,
    alpha = 1
  const n = g.elapsed
  if (g.phase === 'cinema') return cinemaPose(f, g)
  if (g.phase === 'outro' || g.phase === 'over') {
    y = 0
    if (g.winner !== -1 && g.winner !== f.i) {
      if (g.rites) alpha = 0
      else {
        const t = clamp(n / 15, 0, 1)
        x = clamp(f.x - f.face * 105 * t, 98, 1822)
        y = (1 - t) * f.y + Math.sin(t * Math.PI) * 60
      }
    } else if (g.winner === f.i && frame >= 57) {
      if (f.id === 'nima') y = 62 + 5 * Math.sin(n / 9)
      if (f.id === 'miri' && frame === 57) y = 63
    }
  } else if (g.phase === 'intro') {
    x -= face * 96 * (1 - smooth(clamp(n / 19, 0, 1)))
  } else if (f.knocked && f.y > 15) angle = -f.face * 0.13 * clamp(f.vy / -16, -1, 1)
  if (f.action?.m.warp && f.action.at > 5 && f.action.at < 15) alpha = 0.14
  return { x, y, frame, face, angle, alpha }
}
