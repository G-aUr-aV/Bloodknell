import { KEY as K } from './keys.js'
import { canKnell, tools } from './moves.js'
import { clamp, altitude } from './fight.js'

export function randomStream(seed) {
  let n = seed >>> 0 || 1
  return () => {
    n ^= n << 13
    n ^= n >>> 17
    n ^= n << 5
    return (n >>> 0) / 4294967296
  }
}
const profiles = {
  yara: ['p', 'p', 'lift', 's', 'k', 'b', 'grab', 'd'],
  izen: ['p', 'p', 'b', 'k', 'lift', 's', 'd'],
  vela: ['p', 's', 'b', 'p', 'k', 'd', 'sweep'],
  bram: ['grab', 'p', 'b', 'p', 'd', 'lift', 's', 'b'],
  kavi: ['k', 'k', 'p', 's', 'lift', 'd', 'b'],
  sena: ['b', 'k', 'p', 'd', 'k', 'p', 's'],
  miri: ['p', 'p', 'k', 's', 'b', 's', 'd'],
  nima: ['s', 'k', 'p', 'd', 'p', 'lift', 'b'],
}
const styleDistance = {
  yara: 145,
  izen: 194,
  bram: 137,
  kavi: 202,
  sena: 225,
  miri: 155,
  vela: 184,
  nima: 282,
}
function keypress(key, back) {
  return (
    {
      p: K.p,
      k: K.k,
      lift: K.down | K.p,
      sweep: K.down | K.k,
      heel: back | K.k,
      s: K.s,
      d: K.down | K.s,
      b: back | K.s,
      grab: K.grab,
      super: K.super,
      echo: K.echo,
    }[key] || 0
  )
}
// Decisions run on delayed public positions and animations, never on another player's inputs.
export class Cpu {
  constructor(index, level = 1, seed = 0) {
    this.i = index
    this.level = clamp(level, 0, 3)
    this.rate = this.level / 3
    this.rng = randomStream(seed || Math.random() * 0xffffffff)
    this.history = []
    this.wait = 0
    this.plan = []
    this.press = 0
    this.last = null
    this.round = 0
    this.counterClock = 0
    this.openers = []
    this.response = 0
  }
  chance(x) {
    return this.rng() < x
  }
  pick(xs) {
    return xs[Math.floor(this.rng() * xs.length)]
  }
  hold(mask, n) {
    this.press = mask
    this.wait = Math.max(0, Math.round(n) - 1)
    return mask
  }
  input(game) {
    const f = game.fighters[this.i],
      t = game.fighters[1 - this.i]
    const skill = this.rate
    if (game.phase === 'rite')
      return game.winner === this.i && game.elapsed === 66 && this.chance(0.37 + skill * 0.55) ? K.super : 0
    if (game.phase !== 'fight') return 0
    if (game.freeze) return this.press
    if (this.round !== game.round) {
      this.round = game.round
      this.history = []
      this.plan = []
      this.openers = []
      this.lastSeen = null
      this.response = 0
      this.counterClock = 0
      this.wait = 18 + Math.ceil(this.rng() * 16) - this.level * 4
      this.press = 0
    }
    const away = f.face === 1 ? K.left : K.right,
      forward = f.face === 1 ? K.right : K.left
    this.history.push({
      x: t.x,
      y: altitude(t),
      action: t.action,
      at: t.action?.at,
      low: t.crouch,
      guard: t.guard,
      down: t.down,
    })
    if (this.history.length > Math.round(16 - skill * 12)) this.history.shift()
    const seen = this.history[0],
      d = Math.abs(f.x - seen.x)
    const fresh = seen.action && seen.action !== this.lastSeen
    if (fresh) {
      this.lastSeen = seen.action
      if (!['end', 'hook', 'knee'].includes(seen.action.key)) {
        this.openers.push(seen.action.key)
        if (this.openers.length > 6) this.openers.shift()
      }
    }
    // Respond to visible patterns. A guard takes a commitment and can be
    // baited with a low or a throw if the player changes the string.
    const threat = seen.action?.m
    const frequent =
      this.openers.length > 1 &&
      this.openers.filter((key) => key === this.openers.at(-1)).length >= Math.min(3, this.openers.length)
    if (this.counterClock > 0) this.counterClock--
    if (f.stun || f.knocked || f.down) {
      this.plan = []
      this.wait = 0
      this.press = 0
      this.response = 0
      if (!f.down && f.combo >= 2 && !f.echoCd && f.meter >= 200 && this.chance(0.004 + skill ** 2 * 0.08))
        return this.hold(K.echo, 2)
      if (f.stun < 7 && this.chance(0.12 + skill * 0.54))
        return this.hold(K.block | (seen.low ? K.down : 0), 13)
      return 0
    }
    if (f.action?.m.basic && f.action.contact && !f.action.blocked && this.last !== f.action) {
      this.last = f.action
      this.plan = []
      if (this.chance(0.28 + 0.68 * skill)) {
        const c = f.c.string
        const next =
          canKnell(f) && this.chance(0.26 + skill * 0.45)
            ? 'super'
            : this.chance(0.58 + skill * 0.42)
              ? c[f.action.m.basic]
              : this.pick(['k', 'p', 'lift', 's'])
        return this.hold(keypress(next, away), 6)
      }
    }
    if (f.action?.key === 'lift' && f.action.contact && this.last !== f.action) {
      this.last = f.action
      if (this.chance(0.22 + skill * 0.65)) {
        this.plan = [[K.k, 4]]
        return this.hold(K.up | forward, 11)
      }
    }
    if (f.action || f.dash > 7) {
      this.press = 0
      return 0
    }
    if (skill > 0.1 && !f.y) {
      if (f.guarded) {
        if (!this.response && f.guarded > 2 && this.chance(skill * 0.36 + (frequent ? 0.31 : 0))) {
          this.response = 1
          this.plan = []
        }
        this.wait = 0
        return (this.press = K.block | (threat?.level === 'low' ? K.down : 0))
      }
      if (this.response) {
        this.response = 0
        if (d < 365 && !seen.down) {
          if (canKnell(f) && this.chance(0.4 + 0.45 * skill)) return this.hold(K.super, 5)
          if (d < tools[f.id].p.range + 15 && !seen.low) return this.hold(K.p, 5)
          if (d < 251) return this.hold(K.k, 5)
          if (f.meter >= 100) return this.hold(K.s | K.block, 6)
          return this.hold(K.s, 4)
        }
      }
      if (
        fresh &&
        threat &&
        !threat.shot &&
        !threat.parry &&
        d < Math.max(347, threat.range + (threat.drive || 0)) &&
        this.chance(0.04 + skill * skill * 0.68 + (frequent ? 0.6 * skill : 0))
      ) {
        this.plan = []
        this.counterClock = 14
        if (threat.level === 'throw') {
          this.plan = [[K.k, 5]]
          return this.hold(K.up | forward, 15)
        }
        if (f.id === 'izen' && !threat.floor && threat.start > 7 && this.chance(0.42))
          return this.hold(away | K.s, 8)
        const evade = threat.level === 'low' && this.chance(0.27)
        if (evade) {
          this.plan = [[K.k, 6]]
          return this.hold(K.up | forward, 18)
        }
        return this.hold(
          K.block | (threat.level === 'low' ? K.down : 0),
          threat.start + Math.min(11, threat.active)
        )
      }
    }
    if (this.wait > 0) {
      this.wait--
      return this.press
    }
    if (this.plan.length) return this.hold(...this.plan.shift())
    const shot = game.shots.find((s) => s.i !== f.i && (f.x - s.x) * s.face > 0 && Math.abs(s.x - f.x) < 225)
    const danger = seen.action?.m
    if ((shot || (danger && d < 325)) && !this.counterClock && this.chance(0.17 + 0.65 * skill)) {
      const low = (shot?.m.level || danger?.level) === 'low'
      this.counterClock = 19
      if ((shot || danger?.level === 'throw' || low) && this.chance(0.15 + skill * 0.55)) {
        this.plan = [[K.k, 7]]
        return this.hold(forward | K.up, 19)
      }
      if (f.id === 'izen' && !shot && this.chance(0.35)) return this.hold(away | K.s, 9)
      return this.hold(K.block | (low && this.chance(0.36 + skill * 0.63) ? K.down : 0), 11 + this.rng() * 10)
    }
    // Give both players real gaps to move and to punish missed attacks.
    if (this.chance(0.38 - 0.3 * skill))
      return this.hold(this.pick([0, 0, away, K.block]), 10 + this.rng() * 24 * (1.1 - skill))
    if (seen.down > 9) return this.hold(d < 213 ? this.pick([away, K.block]) : forward, 11)
    if (!f.echoCd && d < 475 && this.chance(0.1 + 0.22 * skill)) return this.hold(K.echo | forward, 10)
    if (canKnell(f) && d < 379 && this.chance(0.27 + skill * 0.48)) return this.hold(K.super, 6)
    const target = styleDistance[f.id]
    if (d > target + 50) {
      if (f.id === 'nima' && this.chance(0.6))
        return this.hold(this.pick([K.s, K.s, away | K.s, K.s | K.down]), 16)
      if (f.id === 'izen' && this.chance(0.35)) return this.hold(K.s, 12)
      if (d < 380 && this.chance(0.26 + skill * 0.2)) return this.hold(f.id === 'vela' ? K.s | away : K.s, 8)
      if (d < 480 && this.chance(0.14 + skill * 0.1)) {
        this.plan = [[K.k, 5]]
        return this.hold(K.up | forward, 20)
      }
      const dash = d > 350 && this.chance(0.2 + 0.36 * skill)
      return this.hold(forward | (dash ? K.dash : 0), dash ? 13 : clamp((d - target) / f.c.stride, 6, 29))
    }
    if (f.y > 0) return this.hold(K.k, 8)
    if (seen.y > 85 && d < 222 && this.chance(0.21 + 0.7 * skill)) return this.hold(K.down | K.p, 8)
    if (seen.guard && this.chance(0.23 + 0.57 * skill)) {
      if (d < 142) return this.hold(K.grab, 10)
      return this.hold(K.k | (seen.low ? away : K.down), 10)
    }
    if (d < 154 && this.chance(f.id === 'nima' ? 0.46 : 0.14))
      return this.hold(away | (this.chance(0.4) ? K.dash : 0), 10)
    let move = this.pick(profiles[f.id])
    if (move === 'grab' && d > 153) move = 'p'
    if (d > 230 && move === 'p' && f.id !== 'sena') move = 'k'
    if (this.chance(0.16)) move = this.pick(['sweep', 'heel'])
    const enhance = tools[f.id][move]?.special && f.meter >= 100 && this.chance(0.04 + skill * 0.21)
    this.plan = [
      [this.chance(0.12 + 0.35 * skill) ? K.block : 0, Math.round(4 + (1 - skill) * this.rng() * 27)],
    ]
    return this.hold(keypress(move, away) | (enhance ? K.block : 0), 5)
  }
}
