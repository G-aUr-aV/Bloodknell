import { randomStream } from './cpu.js'
import { cast } from './cast.js'
import { clamp } from './fight.js'
import { sigils, signature } from './signatures.js'
const tau = 2 * Math.PI
const rng = randomStream(144)
const copy = (color, a) =>
  color +
  Math.max(0, Math.min(255, Math.round(255 * a)))
    .toString(16)
    .padStart(2, '0')
function canvas(scene, id, w, h, paint) {
  const source = document.createElement('canvas')
  source.width = w
  source.height = h
  const ctx = source.getContext('2d')
  ctx.translate(w * 0.5, h * 0.5)
  paint(ctx, w, h)
  scene.textures.addCanvas(id, source)
}
function wash(ctx, r, colors) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
  ctx.fillStyle = g
  ctx.fillRect(-r, -r, r * 2, r * 2)
}
function slash(ctx, r, width, start, end, col) {
  ctx.beginPath()
  for (let j = 0; j <= 60; j++) {
    const t = j / 60,
      q = start + (end - start) * t
    const d = r + Math.sin(Math.PI * t) * width * 0.18
    ctx.lineTo(d * Math.cos(q), d * Math.sin(q))
  }
  for (let j = 60; j >= 0; j--) {
    const t = j / 60,
      q = start + (end - start) * t
    const d = r - Math.sin(Math.PI * t) * width * (0.5 + rng() * 0.45)
    ctx.lineTo(d * Math.cos(q), d * Math.sin(q))
  }
  ctx.fillStyle = col
  ctx.fill()
}
function thorn(ctx, len, w, col, offset = 0) {
  ctx.fillStyle = col
  ctx.beginPath()
  ctx.moveTo(offset, 0)
  ctx.lineTo(0.36 * len + offset, -0.61 * w)
  ctx.lineTo(len + offset, 0)
  ctx.lineTo(offset + 0.22 * len, 0.52 * w)
  ctx.closePath()
  ctx.fill()
}
export function buildTextures(scene) {
  sigils(scene, canvas)
  for (const name of ['P1', 'P2', 'CPU']) {
    canvas(scene, 'tag-' + name, 144, 93, (c) => {
      c.beginPath()
      c.moveTo(-62, -42)
      c.lineTo(68, -42)
      c.lineTo(60, 19)
      c.lineTo(16, 19)
      c.lineTo(0, 40)
      c.lineTo(-16, 19)
      c.lineTo(-69, 19)
      c.closePath()
      c.fillStyle = name === 'P1' ? '#931c18' : '#16418c'
      c.fill()
      c.lineWidth = 4
      c.strokeStyle = '#fff3d1'
      c.stroke()
      c.fillStyle = '#fff7e0'
      c.font = 'bold 44px sans-serif'
      c.textAlign = 'center'
      c.fillText(name, 0, 4)
    })
  }
  canvas(scene, 'shadow', 256, 256, (c) => wash(c, 126, ['#07040afe', '#090409bf', '#0b06098a', '#00000000']))
  canvas(scene, 'haze', 128, 128, (c) => wash(c, 64, ['#ffe3ba55', '#f9deb129', '#fcd6b00e', '#ffcc9900']))
  canvas(scene, 'gold', 64, 64, (c) => {
    wash(c, 32, ['#ffffffff', '#ffa22755', '#ff8a0000'])
    thorn(c, 20, 9, '#ffda88', -10)
  })
  canvas(scene, 'dust', 128, 128, (c) => {
    for (let j = 0; j < 65; j++) {
      c.save()
      c.translate((rng() - 0.5) * 78, (rng() - 0.5) * 68)
      wash(c, 6 + rng() * 17, ['#e7d9c134', '#ac94751f', '#bf9b6300'])
      c.restore()
    }
  })
  canvas(scene, 'shard', 42, 10, (c) => thorn(c, 42, 8, '#fff6c9', -21))
  canvas(scene, 'ink', 256, 256, (c) => {
    c.fillStyle = '#240710'
    for (let j = 0; j < 96; j++) {
      c.save()
      c.rotate(rng() * tau)
      c.beginPath()
      c.ellipse(13 + 99 * rng() ** 1.75, 0, 1 + rng() * 10, rng() * 3, 0, 0, tau)
      c.fill()
      if (j < 22) thorn(c, 35 + rng() * 84, rng() * 12, '#210414')
      c.restore()
    }
  })
  canvas(scene, 'rain', 3, 84, (c) => {
    const g = c.createLinearGradient(0, -42, 0, 42)
    g.addColorStop(0, '#caffff00')
    g.addColorStop(1, '#b6efffee')
    c.fillStyle = g
    c.fillRect(-1, -42, 2, 84)
  })
  canvas(scene, 'flake', 48, 48, (c) => wash(c, 24, ['#ffffffff', '#dff7ffb0', '#b7e5ff00']))
  canvas(scene, 'petal', 32, 24, (c) => {
    c.fillStyle = '#ffd6e6'
    c.beginPath()
    c.moveTo(-16, 0)
    c.quadraticCurveTo(-3, -14, 14, -5)
    c.lineTo(10, -1)
    c.lineTo(15, 0)
    c.quadraticCurveTo(6, 16, -16, 0)
    c.fill()
  })
  canvas(scene, 'guard', 256, 256, (c) => {
    wash(c, 127, ['#e1fff263', '#73cbff28', '#9cedff00'])
    for (let j = 0; j < 18; j++) {
      const a = rng() * tau
      slash(c, 78 + rng() * 40, 2 + rng() * 10, a, a + 2.1, j % 2 ? '#e5ffffde' : '#71ceffe1')
    }
  })
  canvas(scene, 'sigil', 512, 512, (c) => {
    for (let i = 0; i < 36; i++) {
      c.rotate(tau / 36)
      thorn(c, 50 + (i % 3) * 4, 16, '#f6c78e', 189)
      if (i % 3 === 1) thorn(c, 85, 35, '#ffdc9c', 125)
    }
    for (const radius of [122, 175, 182, 190, 247]) {
      c.lineWidth = radius === 190 ? 5 : 2
      c.strokeStyle = '#ffe4a7'
      c.beginPath()
      c.arc(0, 0, radius, 0, tau)
      c.stroke()
    }
  })
  canvas(scene, 'white', 4, 4, (c) => {
    c.fillStyle = '#fff5da'
    c.fillRect(-2, -2, 4, 4)
  })
  canvas(scene, 'shade', 4, 4, (c) => {
    c.fillStyle = '#070409'
    c.fillRect(-2, -2, 4, 4)
  })
  for (const [id, { color, spark }] of Object.entries(cast)) {
    canvas(scene, 'lume' + id, 256, 256, (c) =>
      wash(c, 125, ['#fffadd', copy(spark, 0.75), copy(color, 0.39), copy(color, 0.12), copy(color, 0)])
    )
    canvas(scene, 'streak' + id, 120, 16, (c) => {
      thorn(c, 120, 14, color, -60)
      thorn(c, 84, 6, spark, -40)
    })
    canvas(scene, 'burst' + id, 384, 384, (c) => {
      wash(c, 162, ['#fff9ce', copy(spark, 0.8), copy(color, 0.34), copy(color, 0)])
      for (let j = 0; j < 63; j++) {
        c.rotate(rng() * tau)
        const big = j % 8 === 0
        const l = big ? 134 + rng() * 55 : 22 + rng() ** 2 * 120
        thorn(c, l, (big ? 12 : 3) + rng() * 12, j % 3 === 0 ? spark : color)
        if (big || j < 22) thorn(c, l * 0.86, 8, '#fff9db')
      }
      wash(c, 68, ['#ffffff', '#fffcd2fa', copy(spark, 0.5), copy(color, 0)])
    })
    canvas(scene, 'arc' + id, 480, 480, (c) => {
      for (let j = 0; j < 23; j++) {
        const r = 132 + rng() * 90
        const a = -1.7 + rng() - 0.5,
          b = 0.4 + rng() * 1.4
        slash(c, r, rng() * 10, a, b, copy(color, rng() * 0.55 + 0.3))
      }
      slash(c, 179, 45, -1.92, 1.63, color)
      slash(c, 187, 21, -1.89, 1.43, spark)
      slash(c, 181, 12, -1.39, 1.01, '#fffad8')
      if (id === 'vela') {
        for (const r of [139, 214]) slash(c, r, 19, -1.63, 1.69, spark)
      }
    })
    canvas(scene, 'charge' + id, 320, 320, (c) => {
      wash(c, 160, ['#fff6cf', copy(spark, 0.75), copy(color, 0.41), copy(color, 0)])
      for (let i = 0; i < 44; i++) {
        const a = rng() * tau,
          len = 0.2 + rng() * 3,
          r = 35 + rng() * 91
        slash(c, r, rng() * 15, a, a + len, copy(i % 2 ? color : spark, 0.18 + rng() * 0.75))
      }
      wash(c, 58, ['#fffffa', '#fffdb1dd', copy(spark, 0.33), copy(color, 0)])
    })
    canvas(scene, 'rift' + id, 360, 400, (c) => {
      for (let i = 0; i < 38; i++) {
        c.save()
        c.translate((rng() - 0.5) * 118, 190)
        c.rotate(-1.57 + (rng() - 0.5) * 0.65)
        thorn(c, rng() * 253 + 103, rng() * 36, i % 3 ? copy(color, 0.78) : spark)
        c.restore()
      }
      c.save()
      c.scale(0.62, 1.45)
      wash(c, 134, ['#fffcbb', copy(spark, 0.73), copy(color, 0.44), copy(color, 0)])
      c.restore()
    })
  }
}

export class Effects {
  constructor() {
    this.particles = []
    this.rng = randomStream(73)
    this.trails = []
    this.shake = 0
    this.flash = 0
    this.light = false
  }
  add(type, x, y, w, h, life, props = {}) {
    if (this.light && this.particles.length > 42 && !type.startsWith('mark-')) return
    if (this.particles.length > 145) this.particles.shift()
    this.particles.push({
      type,
      x,
      y,
      w,
      h,
      life,
      n: 0,
      alpha: 1,
      vx: 0,
      vy: 0,
      gravity: 0,
      angle: 0,
      spin: 0,
      grow: 0,
      ...props,
    })
  }
  sparks(id, x, y, num = 8, dir = 1) {
    const rng = this.rng
    for (let i = 0; i < (this.light ? num * 0.48 : num); i++) {
      const a = rng() * tau,
        v = 2 + Math.pow(rng(), 1.5) * 22
      this.add(
        i % 4 ? 'streak' + id : 'shard',
        x,
        y,
        12 + v * 2.6,
        2 + rng() * 5,
        8 + Math.floor(rng() * 20),
        {
          angle: -a,
          vx: Math.cos(a) * v + dir * 2,
          vy: Math.sin(a) * v,
          gravity: 0.44,
          spin: (rng() - 0.5) * 0.11,
          grow: -0.55,
        }
      )
    }
  }
  smoke(x, y, n = 6, d = 0) {
    const rng = this.rng
    for (let j = 0; j < (this.light ? n * 0.42 : n); j++)
      this.add('dust', x + (rng() - 0.5) * 104, y, 78 + rng() * 47, 46 + rng() * 28, 15 + rng() * 16, {
        vx: (rng() - 0.5) * 9 + d * 4,
        vy: rng() * 2.3,
        spin: (rng() - 0.5) * 0.08,
        grow: 1.4,
        alpha: 0.54,
      })
  }
  on(e, g) {
    const f = g.fighters[e.i],
      id = e.id || f?.id
    const x = e.x ?? f?.x,
      y = e.y ?? f?.y
    switch (e.type) {
      case 'round':
        this.particles = []
        this.trails = []
        this.flash = this.shake = 0
        break
      case 'dash':
      case 'land':
      case 'jump':
        this.smoke(x, 10, 5, e.type === 'dash' ? -f.face : 0)
        break
      case 'slam':
        this.smoke(x, 9, 10)
        this.shake = 4
        break
      case 'attack':
        if (e.enhanced) {
          this.add('sigil', x, 144, 308, 308, 15, { spin: 0.1, alpha: 0.75, grow: 0.5 })
          this.sparks(id, x, 151)
        }
        break
      case 'swing':
        if (!f.action) break
        {
          const a = f.action.m
          if (a.shot || a.parry || a.trap) break
          const rise = a.anim === 'lift',
            low = a.level === 'low'
          const angle = rise ? -0.97 : low ? 0.87 : a.level === 'over' ? -0.47 : -0.08
          const size = a.special ? 470 : rise || e.key === 'heel' ? 389 : 304
          const arc = a.anim !== 'jab' && a.anim !== 'hook' && a.anim !== 'thrust'
          if (arc)
            this.add(
              'arc' + id,
              x + f.face * (a.special ? 74 : 30),
              y + (rise ? 196 : low ? 58 : 175),
              size,
              size,
              12,
              {
                angle: angle * f.face,
                spin: (rise ? -0.12 : 0.1) * f.face,
                flip: f.face < 0,
                alpha: a.special ? 0.91 : 0.47,
                grow: 0.22,
                vx: f.face * (a.drive || 0) * 0.021,
                vy: rise ? 6 : 0,
              }
            )
          if (!arc || a.drive > 110)
            this.add('streak' + id, x + f.face * 136, y + (low ? 60 : 216), 218, 28, 9, {
              vx: 6 * f.face,
              alpha: 0.78,
            })
          if (a.floor || a.drive > 75) this.smoke(f.x, 13, 7, -f.face)
        }
        break
      case 'warp':
      case 'echo':
        this.add('charge' + id, x, 180, 235, 436, 18, { spin: 0.11, alpha: 0.7 })
        this.sparks(id, x, 156, 14)
        break
      case 'mark':
        this.add('sigil', x, 5, 196, 55, e.duration, { alpha: 0.98, grow: 0.41, solid: true })
        break
      case 'cinema':
        this.trails = []
        this.particles = []
        break
      case 'impact':
      case 'strike':
      case 'break':
      case 'parry':
      case 'tech':
      case 'clash': {
        const scale =
          e.type === 'strike' ? (e.last ? 2.15 : 1.35) : e.type === 'break' ? 1.8 : e.heavy ? 1.15 : 0.76
        const guard = e.blocking || e.type === 'parry' || e.type === 'tech'
        const big = scale > 1.1 || e.perfect
        if (!guard)
          this.add('ink', x, y, 210 * scale, 210 * scale, 13, {
            grow: 0.61,
            alpha: 0.66,
            angle: this.rng() * 4,
          })
        this.add(guard ? 'guard' : 'burst' + id, x, y, 264 * scale, 264 * scale, big ? 14 : 10, {
          grow: 0.38,
          angle: this.rng() * 4,
          spin: 0.025,
        })
        this.add('lume' + id, x, y, 345 * scale, 345 * scale, 13, { alpha: guard ? 0.48 : 0.88 })
        if (!guard && e.level === 'low' && e.heavy) this.add('rift' + id, x, 88, 240, 179, 15, { vy: 3 })
        this.sparks(id, x, y, big ? 22 : 11, e.face || 1)
        this.shake = guard ? 2 : big ? 10 : 4
        this.flash = e.last && e.type === 'strike' ? 0.32 : e.perfect ? 0.15 : big ? 0.09 : 0
        if (e.type === 'strike') {
          signature(this, id, x, y, g.fx.side, e.last ? (e.rite ? 'rite' : 'super') : 'link', this.light)
        } else if (!guard && e.last && ['s', 'b', 'd', 'echo', 'counter'].includes(e.key)) {
          signature(this, id, x, y, e.face, 'skill', this.light)
        }
        if (e.type === 'strike' && e.last) {
          this.smoke(x, 27, 12)
        }
        break
      }
      case 'outro':
        this.flash = 0.15
        break
    }
  }
  step() {
    this.shake *= 0.78
    this.flash *= 0.68
    for (const p of this.particles) {
      p.n++
      p.x += p.vx
      p.y += p.vy
      p.vy -= p.gravity
      p.angle += p.spin
      if (p.drag) {
        p.vx *= p.drag
        p.vy *= p.drag
      }
    }
    this.particles = this.particles.filter((p) => p.n < p.life && p.y > -50)
    for (const p of this.trails) p.n++
    this.trails = this.trails.filter((p) => p.n < 11)
  }
  paint(draw) {
    for (const p of this.particles) {
      const t = p.n / p.life
      const scale = 1 + p.grow * t
      draw(
        p.type,
        p.x,
        p.y,
        p.w * scale,
        p.h * scale,
        p.alpha * (p.solid ? 1 : clamp((1 - t) * 1.34, 0, 1)),
        p.angle,
        p.flip
      )
    }
  }
}
