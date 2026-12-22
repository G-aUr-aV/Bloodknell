// The match simulation is deterministic. Phaser advances it at 60 Hz, and consumes
// the same events and poses used in replays and the headless rules tests.
import { cast } from './cast.js'
import { tools, echoMove, canKnell, BREAK_COST, ECHO_TIME, STUN_LIMIT } from './moves.js'
import { KEY as K, direction, isStrike } from './keys.js'

export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export const ARENA = 1920,
  EDGE = 101,
  GRAVITY = 1.12,
  SPAN = 854
export const LIFE = 75
const noInput = [0, 0]
const bonus = (fighter, n) => {
  fighter.meter = clamp(fighter.meter + n, 0, 300)
}
const dist = (a, b) => Math.abs(a.x - b.x)
const air = (f) => f.y > 0 || f.vy > 0
const aim = (f) => (f.face > 0 ? K.right : K.left)
const inRange = (v, pair) => pair && v >= pair[0] && v <= pair[1]
const isFollowUp = (key) => key === 'p' || key === 'k'

function fighter(id, i, echo, meter) {
  const c = cast[id]
  return {
    id,
    i,
    echo,
    c,
    x: ARENA / 2 + (i ? 228 : -228),
    y: 0,
    vx: 0,
    vy: 0,
    face: i ? -1 : 1,
    hp: c.health,
    max: c.health,
    meter,
    lastChance: false,
    echoCd: 0,
    action: null,
    hurt: 0,
    knocked: false,
    down: 0,
    stun: 0,
    combo: 0,
    loss: 0,
    flashUntil: 0,
    brace: 0,
    immune: 0,
    sliding: 0,
    dash: 0,
    walk: 0,
    steps: 0,
    jumpTime: 0,
    airUsed: false,
    crouch: false,
    guard: false,
    guarded: 0,
    guardTap: 0,
    queue: [],
    prev: 0,
    input: 0,
    lastDir: 0,
    lastTap: -50,
    fall: 0,
    sequence: [],
    best: 0,
    resetTimer: 0,
    age: 0,
    recent: [],
    echoTime: 0,
    landed: 0,
  }
}

function intent(bits, held, f) {
  if (bits & K.super) return 'super'
  if (bits & K.grab || (bits & K.p && bits & K.k)) return 'grab'
  if (bits & K.s) return held & K.down ? 'd' : direction(held) * f.face < 0 ? 'b' : 's'
  if (bits & K.k) return held & K.down ? 'sweep' : direction(held) * f.face < 0 ? 'heel' : 'k'
  if (bits & K.p) return held & K.down ? 'lift' : 'p'
  return ''
}

export class Fight {
  constructor({
    p1 = 'yara',
    p2 = 'izen',
    echo1 = 'miri',
    echo2 = 'bram',
    rounds = 2,
    lab = false,
    skip = false,
    seconds = LIFE,
    autoStep = [false, false],
  } = {}) {
    this.ids = [p1, p2]
    this.echoes = [echo1, echo2]
    this.events = []
    this.stats = [0, 1].map(() => ({
      best: 0,
      damage: 0,
      hits: 0,
      blocks: 0,
      perfects: 0,
      breaks: 0,
      echos: 0,
      knells: 0,
    }))
    this.lab = lab
    this.labPower = true
    this.target = rounds
    this.seconds = seconds
    this.autoStep = autoStep
    this.wins = [0, 0]
    this.round = 0
    this.tick = 0
    this.frame = 0
    this.reset(skip || lab)
  }
  emit(type, fields = {}) {
    this.events.push({ type, ...fields })
  }
  drain() {
    const out = this.events
    this.events = []
    return out
  }
  phaseTo(value) {
    this.phase = value
    this.elapsed = 0
  }
  reset(skip = false) {
    this.winner = null
    this.cause = ''
    this.rites = false
    this.freeze = 0
    this.fx = null
    this.ghosts = []
    this.shots = []
    this.queuedHits = []
    this.round++
    this.time = this.seconds * 60
    const old = this.fighters
    this.fighters = this.ids.map((id, i) => {
      const f = fighter(id, i, this.echoes[i], this.lab && this.labPower ? 300 : (old?.[i].meter ?? 100))
      f.lastChance = !!old?.[i].lastChance
      return f
    })
    this.phaseTo(skip ? 'fight' : 'intro')
    this.emit('round', { round: this.round, skip })
  }
  practiceReset() {
    this.round = 0
    this.fighters = null
    this.reset(true)
    this.fighters[0].x = 876
    this.fighters[1].x = 1044
  }
  ready() {
    if (this.phase === 'intro') {
      this.phaseTo('fight')
      this.emit('start')
    }
  }
  read(f, held) {
    const bits = held & ~f.prev
    f.prev = held
    f.input = held
    if (!bits) return
    const add = (key, max = 12) => {
      if (!key) return
      if (f.queue.length >= 4) f.queue.shift()
      f.queue.push({ key, life: max, held })
    }
    if (bits & K.block) f.guardTap = 5
    if (bits & K.echo) add('echo', 10)
    if (bits & isStrike) {
      const key = intent(bits, held, f)
      if (key === 'grab' && f.queue.length && f.queue.at(-1).life >= 10) f.queue.pop()
      // Keep the last part of a rapidly typed string until the second move
      // can connect. This also lets thumbs roll across two adjacent buttons.
      const basic = f.action?.m.basic
      const keep = basic && f.queue.some((o) => isFollowUp(o.key)) ? 23 : basic === 2 ? 16 : 12
      add(key, keep)
    }
    if (bits & K.up) add('jump', 8)
    const lr = direction(held)
    let dash = !!(bits & K.dash)
    if (lr && bits & (K.left | K.right)) {
      if (f.lastDir === lr && this.tick - f.lastTap < 14) {
        dash = true
        f.lastTap = -100
      } else f.lastTap = this.tick
      f.lastDir = lr
    }
    if (dash) add('dash', 6)
  }
  step(inputs = noInput) {
    if (this.phase === 'over') return
    this.tick++
    if (this.phase === 'intro') {
      this.elapsed++
      if (this.elapsed >= 79) this.ready()
      return
    }
    if (this.phase === 'cinema' || this.phase === 'rite' || this.phase === 'outro') {
      this.finishStep(inputs)
      return
    }
    for (const f of this.fighters) this.read(f, inputs[f.i] || 0)
    if (this.freeze > 0) {
      this.freeze--
      return
    }
    this.frame++
    this.elapsed++
    if (!this.lab) this.time--
    const [a, b] = this.fighters
    for (const f of this.fighters) this.prep(f)
    this.control(a, b)
    this.control(b, a)
    this.integrate(a, b)
    this.integrate(b, a)
    this.space(a, b)
    for (const f of this.fighters) {
      const t = this.fighters[1 - f.i]
      if (f.action) this.contact(f, t, f, f.action)
    }
    this.advanceExtras()
    // Resolve both active windows before applying impact. Legitimate trades
    // survive either player order. A throw loses to a simultaneous strike.
    const hits = this.queuedHits
    this.queuedHits = []
    for (const hit of hits) {
      if (hit.m.level === 'throw' && hits.some((h) => h.target === hit.owner && h.m.level !== 'throw'))
        continue
      if (this.phase !== 'fight') break
      this.impact(hit)
    }
    if (this.phase === 'fight' && !this.lab && (a.hp <= 0 || b.hp <= 0 || this.time <= 0)) {
      const difference = a.hp / a.max - b.hp / b.max
      this.conclude(difference === 0 ? -1 : Number(difference < 0), this.time <= 0 ? 'Time' : 'Knockout')
    }
  }
  prep(f) {
    f.age++

    f.guard = f.crouch = false
    f.walk = 0
    for (const key of [
      'immune',
      'hurt',
      'stun',
      'guarded',
      'brace',
      'echoCd',
      'guardTap',
      'echoTime',
      'landed',
    ]) {
      if (f[key] > 0) f[key]--
    }
    if (f.down > 0) {
      f.down--
      if (!f.down) {
        f.knocked = false
        f.immune = 8
        f.combo = f.loss = 0
      }
    }
    if (f.action) {
      f.action.at++
      if (f.action.at >= f.action.m.total) f.action = null
    }
    if (!f.stun && !f.down && !f.knocked && !air(f)) {
      f.combo = f.loss = 0
    }
    if (this.lab) {
      if (this.labPower) {
        f.meter = 300
        f.echoCd = Math.min(90, f.echoCd)
      }
      if (f.resetTimer && --f.resetTimer === 0 && !f.stun && !f.down) f.hp = f.max
      if (f.hp < f.max && !f.resetTimer) f.resetTimer = 12
    }
    if (f.dash > 0) f.dash--
    f.queue = f.queue.filter((o) => --o.life >= 0)
  }
  control(f, t) {
    const held = f.input
    if (!f.action && !f.stun && !f.down && !f.dash && !f.knocked) f.face = t.x >= f.x ? 1 : -1
    const echoIdx = f.queue.findIndex((o) => o.key === 'echo')
    if (echoIdx !== -1 && !f.down) {
      f.queue.splice(echoIdx, 1)
      if (f.stun || f.knocked) this.breaker(f, t)
      else if (!f.echoCd) this.echo(f, t)
      else this.emit('notice', { i: f.i, message: 'Echo recharging' })
    }
    if (f.down || f.knocked || f.stun || f.guarded) return
    if (f.dash > 7) return
    const a = f.action
    const airborne = air(f)
    let next = f.queue[0]
    if (a) {
      if (!next) return
      const tick = a.at - a.m.start
      const linked = a.contact && tick >= 2 && tick <= a.m.active + 8
      if (next.key === 'jump' && a.key === 'lift' && linked && !a.blocked) {
        f.action = null
        this.jump(f, held | aim(f))
        f.queue.shift()
        return
      }
      if (!linked || !a.m.basic || ['jump', 'dash', 'grab', 'sweep', 'heel'].includes(next.key)) return
      if (next.key === 'super' && !canKnell(f)) return
    }
    if (next) {
      let key = next.key
      if (key === 'dash' || key === 'jump') {
        if (airborne) return
        if (key === 'jump') this.jump(f, next.held)
        else this.sprint(f, next.held)
        f.queue.shift()
        return
      }
      if (key === 'super' && !canKnell(f)) {
        f.queue.shift()
        this.emit('notice', {
          i: f.i,
          message: f.usedSuper ? 'Knell spent this round' : 'Knell needs 3 bars or low life',
        })
        return
      }
      if (airborne) {
        if (f.airUsed) return
        key = ['p', 'lift'].includes(key) ? 'airP' : 'airK'
        f.airUsed = true
      }
      // Buffered step-in for touch keeps a single attack tap meaningful at
      // middle distance. A held retreat, crouch or a skill always wins.
      if (
        !a &&
        !airborne &&
        this.autoStep[f.i] &&
        !(held & (K.left | K.right | K.down | K.block)) &&
        ['p', 'k', 'grab'].includes(key) &&
        dist(f, t) > tools[f.id][key].range + 10 &&
        next.life > 0
      ) {
        f.walk = f.face
        f.steps += 1.5
        f.vx = f.face * f.c.stride * 2.1
        return
      }
      f.queue.shift()
      const root = key
      if (a && (key === 'p' || key === 'k')) {
        key = a.m.basic === 2 ? 'end' : key === 'p' ? 'hook' : 'knee'
      }
      f.sequence = a ? [...f.sequence, root] : [root]
      const route = f.sequence.join('') === f.c.string.join('')
      this.begin(f, key, t, next.held, route)
      return
    }
    if (airborne || f.dash) return
    f.crouch = !!(held & K.down)
    f.guard = !!(held & K.block)
    const lr = direction(held)
    if (!f.guard && !f.crouch && lr) {
      f.walk = lr
      f.steps++
      f.vx = f.c.stride * lr * (lr === f.face ? 1 : 0.79)
    } else {
      f.vx *= 0.48
      f.steps = 0
    }
  }
  sprint(f, held) {
    const dir = direction(held) || f.face
    f.dash = 13
    f.vx = dir * (dir === f.face ? 16 : 13)
    if (dir !== f.face) f.immune = 4
    this.emit('dash', { i: f.i })
  }
  jump(f, held) {
    f.vy = f.c.jump
    f.vx = direction(held) * 8.25
    f.jumpTime = 0
    f.airUsed = false
    f.dash = 0
    this.emit('jump', { i: f.i })
  }
  begin(f, key, target, held = 0, route = false) {
    let m = tools[f.id][key]
    const enhanced = m.special && !!(held & K.block) && f.meter >= 100
    if (enhanced) {
      bonus(f, -100)
      m = { ...m, armor: Math.max(1, m.armor || 0), dmg: m.dmg * 1.28, stun: m.stun + 6 }
    }
    if (m.basic === 2 && f.sequence.join('') === f.c.string.slice(0, 2).join(''))
      m = { ...m, stun: m.stun + 5 }
    if (route) m = { ...m, dmg: m.dmg * 1.13, start: Math.max(4, m.start - 4), total: m.total - 4 }
    if (key === 'super') {
      if (f.meter >= 300) bonus(f, -300)
      else f.lastChance = true
    }
    const a = (f.action = {
      m,
      key,
      at: 0,
      hit: 0,
      contact: false,
      blocked: false,
      enhanced,
      route,
      from: f.x,
      armor: m.armor || 0,
      lock: target.x,
      armed: false,
    })
    if (!air(f)) f.vx = 0
    f.dash = 0
    f.recent = [...f.recent.slice(-6), { key, t: this.tick }]
    this.emit('attack', { i: f.i, name: m.name, key, enhanced, route })
    if (m.trap) this.emit('mark', { i: f.i, x: a.lock, duration: m.start })
  }
  integrate(f, t) {
    const a = f.action
    if (a) {
      const { at, m } = a
      const progress = at / Math.max(1, m.start)
      if (m.slip && at < m.start * 0.48) f.x -= (f.face * m.slip) / Math.ceil(m.start * 0.48)
      if (m.warp && at === 10) {
        const next = t.x + f.face * 160
        if (next >= EDGE && next <= ARENA - EDGE) {
          f.x = next
          f.face *= -1
          if (!t.action) t.face *= -1
        } else f.x = t.x - f.face * 164
        this.emit('warp', { i: f.i })
      }
      if (m.drive && progress <= 1) {
        const start = m.slip ? 0.48 : 0.1
        const q = (x) => 1 - (1 - clamp((x - start) / (1 - start), 0, 1)) ** 2
        const step = m.drive * (q(progress) - q((at - 1) / m.start))
        const gap = (t.x - f.x) * f.face
        f.x += f.face * Math.max(0, Math.min(step, gap - (f.c.width + t.c.width)))
      }
      if (m.rise && at === m.start) {
        f.vy = 17
        f.vx = 4 * f.face
        f.jumpTime = 0
        f.airUsed = false
      }
      if (at === Math.max(1, m.start - 3)) this.emit('swing', { i: f.i, key: a.key })
      if (m.rise && at > m.start + 6) f.action = null
    }
    if (f.dash > 0) f.vx *= 0.982
    else if (!air(f) && !f.walk) f.vx *= f.stun || f.guarded ? 0.8 : 0.68
    f.x += f.vx
    if (air(f)) {
      f.jumpTime++
      f.y += f.vy
      f.vy -= GRAVITY
      if (f.y <= 0) {
        f.y = 0
        f.vy = 0
        f.airUsed = false
        f.land = true
        f.landed = 4
        if (f.knocked) {
          f.down = 29
          f.stun = 0
          f.vx *= 0.55
          f.immune = 29
          this.emit('slam', { i: f.i })
        } else {
          if (f.action && f.action.key.startsWith('air')) f.action = null
          this.emit('land', { i: f.i })
        }
      }
    }
    f.x = clamp(f.x, EDGE, ARENA - EDGE)
  }
  space(a, b) {
    const [l, r] = a.x < b.x ? [a, b] : [b, a]
    const d = r.x - l.x
    const size = l.c.width + r.c.width
    if (d < size && Math.abs(l.y - r.y) < 155 && !l.down && !r.down) {
      const mid = clamp((l.x + r.x) / 2, EDGE + size / 2, ARENA - EDGE - size / 2)
      l.x = mid - size / 2
      r.x = mid + size / 2
    }
    if (d > SPAN) {
      const mid = (l.x + r.x) / 2
      if (l.vx < 0 && r.vx <= 0) l.x = r.x - SPAN
      else if (r.vx > 0 && l.vx >= 0) r.x = l.x + SPAN
      else {
        l.x = mid - SPAN / 2
        r.x = mid + SPAN / 2
      }
    }
  }
  contact(owner, target, source, a) {
    const { at, m } = a
    if (m.parry || at < m.start || at >= m.start + m.active) return
    if (m.shot) {
      if (a.armed) return
      a.armed = true
      const low = m.level === 'low'
      const shot = {
        i: owner.i,
        id: source.id,
        face: source.face,
        x: source.x + source.face * 108,
        y: low ? 51 : 173,
        v: m.velocity,
        age: 0,
        m,
        a,
      }
      this.shots.push(shot)
      this.emit('shot', { i: owner.i, id: source.id, x: shot.x, y: shot.y })
      return
    }
    const list = m.hits || [0]
    for (const [j, delay] of list.entries()) {
      const active = at - m.start - delay
      if (active < 0 || active >= (m.window || m.active) || a.hit & (1 << j)) continue
      const dx = m.trap ? Math.abs(target.x - a.lock) : (target.x - source.x) * source.face
      if (dx < -48 || dx > m.range) continue
      const level = j && m.second ? m.second : m.level
      const high = altitude(target)
      if (level === 'throw' && (high > 2 || target.knocked || target.guarded || (target.stun && !a.route)))
        continue
      if ((level === 'low' || m.floor) && high > 47) continue
      if (level === 'high' && isLow(target) && !target.guard) continue
      if (level !== 'low' && !m.anti && !m.trap && high - source.y > (level === 'high' ? 238 : 166)) continue
      if (source.y - high > (isLow(target) ? 148 : 225) && !m.hop) continue
      const last = j === list.length - 1
      const info = { owner, target, source, a, m, level, last, dx, face: source.face, stamp: 1 << j }
      this.queueImpact(info)
    }
  }
  queueImpact(info) {
    const { source, target, a, stamp } = info
    if (target.down || target.immune || target.hp <= 0 || avoids(target)) return false
    if (stamp) a.hit |= stamp
    this.queuedHits.push({ ...info, id: source.id })
    return true
  }
  echo(f, t) {
    const m = echoMove(f.echo)
    const dir = t.x >= f.x ? 1 : -1
    f.echoCd = ECHO_TIME
    f.echoTime = 50
    this.stats[f.i].echos++
    const slide = m.shot ? 135 : f.echo === 'bram' ? 147 : 315
    this.ghosts.push({
      i: f.i,
      id: f.echo,
      x: f.x - dir * 167,
      face: dir,
      y: 0,
      from: f.x - dir * 167,
      to: f.x + dir * Math.min(slide - 105, dist(f, t) - 121),
      action: { key: 'echo', at: 0, m, hit: 0, lock: t.x },
    })
    this.emit('echo', { i: f.i, id: f.echo })
  }
  advanceExtras() {
    for (const g of this.ghosts) {
      const a = g.action
      a.at++
      g.x = g.from + (g.to - g.from) * clamp(a.at / a.m.start, 0, 1)
      const f = this.fighters[g.i],
        t = this.fighters[1 - g.i]
      this.contact(f, t, g, a)
    }
    this.ghosts = this.ghosts.filter((g) => g.action.at < g.action.m.total)
    const remove = new Set()
    for (const s of this.shots) {
      s.x += s.face * s.v
      s.age++
      for (const b of this.shots) {
        if (
          b.i !== s.i &&
          Math.abs(b.x - s.x) < 58 &&
          Math.abs(b.y - s.y) < 83 &&
          !remove.has(b) &&
          !remove.has(s)
        ) {
          remove.add(s)
          remove.add(b)
          this.emit('clash', { x: s.x, y: s.y, id: s.id })
        }
      }
      if (remove.has(s)) continue
      const owner = this.fighters[s.i],
        t = this.fighters[1 - s.i]
      if (Math.abs(t.x - s.x) > 76) continue
      const h = altitude(t)
      if (h > s.y + 15 || h + (isLow(t) ? 138 : t.c.height) < s.y - 16) continue
      if (
        this.queueImpact({
          owner,
          target: t,
          source: s,
          a: s.a,
          m: s.m,
          level: s.m.level,
          last: true,
          face: s.face,
          projectile: true,
        })
      )
        remove.add(s)
    }
    this.shots = this.shots.filter((s) => !remove.has(s) && s.age < 180 && s.x > -30 && s.x < ARENA + 30)
  }
  breaker(f, t) {
    if (f.meter < BREAK_COST || f.echoCd) {
      this.emit('notice', { i: f.i, message: 'Break needs Echo + 2 bars' })
      return
    }
    this.stats[f.i].breaks++
    bonus(f, -BREAK_COST)
    f.echoCd = ECHO_TIME
    Object.assign(f, {
      y: 0,
      vy: 0,
      stun: 0,
      hurt: 0,
      knocked: false,
      combo: 0,
      loss: 0,
      immune: 25,
      flashUntil: 0,
      vx: 0,
      action: null,
      queue: [],
    })
    Object.assign(t, {
      action: null,
      stun: 23,
      vx: -(f.x > t.x ? 1 : -1) * 16,
      vy: 8,
      knocked: true,
      hurt: 17,
      queue: [],
    })
    this.ghosts.length = 0
    this.shots.length = 0
    this.ghosts.push({
      id: f.echo,
      i: f.i,
      x: f.x,
      face: f.face,
      y: 0,
      from: f.x,
      to: f.x + f.face * 92,
      action: { key: 'break', at: 8, m: { ...echoMove('yara'), range: 0, dmg: 0, total: 35 }, hit: 1 },
    })
    this.freeze = 8
    this.emit('break', { i: f.i, id: f.echo, x: f.x })
  }
  impact(hit) {
    const { owner: f, target: t, a, m, level, last, id, dx, face, projectile } = hit
    if (t.hp <= 0 || t.immune) return
    const grab = level === 'throw'
    const parry =
      t.action?.m.parry &&
      t.action.at >= t.action.m.start &&
      t.action.at < t.action.m.start + t.action.m.active
    if (parry && !grab && !projectile && !m.trap && !m.floor) {
      t.face = f.x > t.x ? 1 : -1
      this.begin(t, 'counter', f)
      t.immune = 10
      f.stun = 18
      f.action = null
      f.queue.length = 0
      this.freeze = 8
      this.emit('parry', { i: t.i, id: t.id, x: t.x, y: 178 })
      return
    }
    const blocking =
      (t.guard || t.guarded > 0) &&
      !grab &&
      !t.knocked &&
      (level === 'low' ? !!(t.input & K.down) : level === 'over' ? !(t.input & K.down) : true)
    const perfect = blocking && t.guardTap > 0
    const armored = t.action?.armor > 0 && !grab && t.action.at < t.action.m.start && !m.cinematic
    if (grab && t.action?.m.level === 'throw' && !m.special) {
      t.action = f.action = null
      for (const p of [f, t]) {
        p.vx = p.face * -15
        p.immune = 13
        p.stun = 13
        p.queue.length = 0
      }
      this.emit('tech', { i: t.i, id: t.id, x: (f.x + t.x) / 2, y: 168 })
      this.freeze = 6
      return
    }
    a.contact = true
    a.blocked = blocking
    if (m.cinematic && !blocking) {
      this.startCinema(f, t, false)
      return
    }
    const counter = t.action && !armored && t.action.at < t.action.m.start && !projectile
    const dmg = m.dmg * (m.tip && dx > m.tip ? 1.55 : 1) * (counter ? 1.13 : 1)
    const amount = Math.round(
      blocking
        ? perfect
          ? 0
          : m.special || m.cinematic
            ? dmg * 0.11
            : 0
        : dmg * Math.max(0.39, 1 - t.combo * 0.105)
    )
    const healthBefore = t.hp
    t.hp = Math.max(blocking || this.lab ? 1 : 0, t.hp - amount)
    const dealt = healthBefore - t.hp
    this.stats[f.i].damage += dealt
    if (this.lab) t.resetTimer = 90
    const impulse = face * (last ? m.push : 1.8)
    if (blocking) {
      const stat = this.stats[t.i]
      stat.blocks++
      if (perfect) stat.perfects++
      t.guarded = perfect ? 5 : Math.max(8, Math.min(16, m.stun - 6))
      t.vx = perfect ? 0 : impulse * 0.72
      t.brace = perfect ? 10 : 5
      if (perfect) f.vx = -face * 6
      bonus(t, perfect ? 35 : 12)
      bonus(f, 7)
    } else {
      if (!armored) {
        t.action = null
        t.dash = 0
        t.walk = 0
        t.stun = last ? m.stun : 13
        t.guard = false
        t.hurt = Math.min(14, t.stun)
        t.vx = impulse
        t.face = -face
        t.lastLevel = level
        const end = t.combo >= STUN_LIMIT - 1
        if ((last && (m.launch || m.knock)) || air(t) || end) {
          t.knocked = true
          t.vy = end ? 5 : last && m.launch ? m.launch : air(t) ? Math.max(6, 11 - t.combo) : 9
          t.vx = face * Math.max(3, Math.abs(impulse) * 0.72)
          if (end) t.immune = 24
        }
        t.combo++
        t.loss += dealt
        this.stats[f.i].best = Math.max(this.stats[f.i].best, t.combo)
      } else {
        t.action.armor--
        t.brace = 7
      }
      t.flashUntil = this.tick + 2
      this.stats[f.i].hits++
      bonus(f, 8 + dealt * 0.13)
      bonus(t, 9 + dealt * 0.14)
    }
    const y =
      level === 'low'
        ? 47
        : grab
          ? 161
          : level === 'over' || level === 'high'
            ? t.c.height * 0.78
            : isLow(t)
              ? 109
              : 189
    this.emit('impact', {
      i: f.i,
      id,
      x: t.x - face * 48,
      y: t.y + y,
      face,
      key: a.key,
      amount: dealt,
      level,
      last,
      combo: t.combo,
      loss: t.loss,
      counter: !!counter,
      enhanced: !!a.enhanced,
      blocking,
      perfect,
      armored,
      route: a.route,
      heavy: !!(last && (m.knock || m.launch || m.special || grab)),
    })
    this.freeze = Math.max(
      this.freeze,
      perfect ? 8 : blocking ? 3 : !last ? 3 : grab || m.knock || m.launch ? 8 : 5
    )
  }
  startCinema(f, t, rite) {
    this.phaseTo('cinema')
    this.freeze = 0
    this.ghosts = []
    this.shots = []
    this.rites = rite
    const side = f.x <= t.x ? 1 : -1
    const mid = clamp((t.x + f.x) / 2, EDGE + 240, ARENA - EDGE - 240)
    this.fx = { i: f.i, rite, mid, side, fromX: f.x, toX: t.x, y: t.y }
    if (!rite) {
      this.stats[f.i].knells++
      f.usedSuper = !this.lab
    }
    for (const p of [f, t]) {
      p.action = null
      p.vx = p.vy = 0
      p.guard = false
      p.walk = p.stun = p.down = 0
      p.queue.length = 0
      p.face = p === f ? side : -side
    }
    this.emit('cinema', { i: f.i, id: f.id, rite })
  }
  finishStep(inputs) {
    const n = ++this.elapsed
    if (this.phase === 'cinema') {
      const { i, rite, mid, side } = this.fx
      const f = this.fighters[i],
        t = this.fighters[1 - i]
      if ([29, 43, 66].includes(n)) {
        const last = n === 66
        const amount = rite ? 0 : Math.min(t.hp - (last && !this.lab ? 0 : 1), last ? 141 : 67)
        const value = Math.max(0, Math.round(amount * Math.max(0.65, 1 - 0.07 * Math.max(0, t.combo - 2))))
        this.stats[i].damage += value
        t.hp -= value
        t.loss += value
        if (!rite) {
          t.combo++
          this.stats[i].hits++
          this.stats[i].best = Math.max(this.stats[i].best, t.combo)
        }
        this.emit('strike', {
          i,
          id: f.id,
          rite,
          last,
          x: mid + side * 83,
          y: 180,
          n,
          combo: t.combo,
          loss: t.loss,
        })
      }
      if (n < 94) return
      this.fx = null
      f.x = mid - side * 110
      t.x = mid + side * 226
      t.y = 63
      t.vy = 1
      t.vx = side * 8
      t.knocked = true
      t.stun = 21
      f.y = 0
      f.vy = 0
      this.space(f, t)
      if (this.lab) t.resetTimer = 100
      if (rite) this.outro()
      else if (!this.lab && t.hp <= 0) this.conclude(i, 'Knell')
      else this.phaseTo('fight')
      return
    }
    if (this.phase === 'rite') {
      const f = this.fighters[this.winner],
        t = this.fighters[1 - this.winner]
      const mask = inputs[f.i] || 0
      const bits = mask & ~f.prev
      f.prev = mask
      if (n > 7 && bits & (K.s | K.super)) this.startCinema(f, t, true)
      else if (n >= 167 || (n > 7 && bits & K.block)) this.outro()
      return
    }
    if (this.phase === 'outro') {
      const announceAt = this.rites ? 13 : this.cause === 'Knockout' ? 58 : 25
      if (n === announceAt) this.emit('announce', { i: this.winner, final: this.final })
      if (n >= announceAt + 76) {
        if (this.final) {
          this.phaseTo('over')
          this.emit('result', { i: this.winner, cause: this.cause })
        } else this.reset()
      }
    }
  }
  conclude(winner, cause) {
    this.cause = cause
    this.winner = winner
    this.freeze = 0
    this.ghosts = []
    this.shots = []
    for (const f of this.fighters) {
      f.guard = false
      f.crouch = false
      f.walk = 0
      f.queue.length = 0
      f.action = null
      f.down = 0
    }
    if (winner !== -1) this.wins[winner]++
    this.final = winner !== -1 && this.wins[winner] >= this.target
    const rite = this.final && cause === 'Knockout'
    if (rite) {
      const f = this.fighters[winner],
        t = this.fighters[1 - winner]
      const side = t.x >= f.x ? 1 : -1
      const mid = clamp((f.x + t.x) / 2, EDGE + 170, ARENA - EDGE - 170)
      f.x = mid - side * 152
      t.x = mid + side * 152
      f.face = side
      t.face = -side
      f.y = t.y = 0
      this.phaseTo('rite')
      this.emit('rite', { i: winner })
    } else this.outro()
  }
  outro() {
    this.phaseTo('outro')
    this.emit('outro', { i: this.winner, final: this.final, rite: this.rites, cause: this.cause })
  }
}

export function altitude(f) {
  const a = f.action
  const hop = a?.m.hop || 0
  if (!hop) return f.y
  return f.y + hop * Math.sin(Math.PI * clamp(a.at / (a.m.start + a.m.active + 3), 0, 1))
}
export function isLow(f) {
  return f.crouch || f.action?.m.duck || (f.action?.m.duckStart && f.action.at < f.action.m.start * 0.52)
}
export function avoids(f) {
  return f.action && inRange(f.action.at, f.action.m.evade)
}
