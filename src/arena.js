/* global Phaser */
import { atlasURL, landscape, loadImage } from './assets.js'
import { cast, stages } from './cast.js'
import { buildTextures, Effects } from './effects.js'
import { ARENA, clamp, altitude } from './fight.js'
import { attacking, place } from './poses.js'
import { strikePoint } from './choreo.js'
import { randomStream } from './cpu.js'
import sheets from 'bloodknell:atlas'

const color = (str) => parseInt(str.slice(1), 16)
function gpuUsable() {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true, antialias: false })
    if (!gl) return false
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return max >= 2048 && !/swiftshader|llvmpipe|software/i.test(name)
  } catch {
    return false
  }
}
const pages = 'abcde'
const pageKey = (id, n) => id + '-' + pages[n]
const keyFor = (id, frame) => pageKey(id, Math.floor(frame / 12))
const poseScale = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.22, 1, 1, 1]
const accents = {
  yara: [0, 0, 0, 0, 0, 0, 11, 7, 3, 5, 9, 8],
  bram: [0, 0, 0, 0, 0, 0, 8, 7, 0, 11, 5, 4],
  izen: [0, 0, 0, 0, 0, 0, 8, 8, 2, 10, 2, 3],
}

// Images in this pool retain their display-list order. The arena redraws only
// the required layers, and no game objects are allocated on a typical tick.
class ArenaScene extends Phaser.Scene {
  constructor(bridge) {
    super('Bloodknell')
    this.bridge = bridge
  }
  create() {
    this.pool = []
    this.offset = 0
    this.current = new Set()
    this.pixelRatio = 1
    this.zoom = 1
    this.center = ARENA / 2
    this.gpu = this.game.renderer.type === Phaser.WEBGL
    buildTextures(this)
    this.cameraY = 0
    this.adaptive = false
    this.samples = 0
    this.slow = 0
    this.world = this.world.bind(this)
    this.bridge.ready(this)
  }
  update(time, dt) {
    this.bridge.advance(dt)
    if (!this.g || !this.onStage) return
    // Do not penalize the first few frames spent decoding images. Back off
    // when *sustained* missed frames make timing harder, and only once.
    if (
      !this.bridge.paused &&
      !this.adaptive &&
      !this.bridge.settings.low &&
      this.g.phase === 'fight' &&
      dt < 150
    ) {
      this.samples++
      if (dt > 27) this.slow++
      if (this.samples === 90) {
        if (this.slow > 42) {
          this.adaptive = true
          this.resize()
        }
        this.samples = 0
        this.slow = 0
      }
    }
    this.draw(this.g, dt)
  }
  hide() {
    this.onStage = false
    this.game.loop.sleep()
  }
  resize() {
    const box = this.bridge.element.getBoundingClientRect()
    if (!box.height || !box.width) return
    const limit = this.bridge.settings.low ? 1100 : this.adaptive ? 1160 : this.gpu ? 2048 : 1600
    const ratio = Math.min(2, window.devicePixelRatio || 1, limit / Math.max(box.width, box.height))
    const w = Math.round(box.width * ratio),
      h = Math.round(box.height * ratio)
    if (this.scale.width !== w || this.scale.height !== h) this.scale.resize(w, h)
    this.baseH = h
    this.baseW = w
    this.ratio = w / h
    this.pixelRatio = ratio
    this.game.canvas.style.width = '100%'
    this.game.canvas.style.height = '100%'
    this.zoom = 1
    this.invalidate = true
  }
  async stage(match, stage, signal, progress) {
    this.onStage = false
    const wanted = new Map([['arena-' + stage, landscape(stage)]])
    for (const id of new Set(match.ids))
      for (let j = 0; j < pages.length; j++) wanted.set(pageKey(id, j), atlasURL(id, pages[j]))
    for (const id of match.echoes) {
      // Echoes use the special poses, plus two normal strike cel sequences.
      wanted.set(pageKey(id, 3), atlasURL(id, 'd'))
      if (id === 'miri' || id === 'kavi') wanted.set(pageKey(id, 0), atlasURL(id, 'a'))
    }
    for (const obj of this.pool) obj.setVisible(false).setTexture('__WHITE')
    for (const key of this.current)
      if (!wanted.has(key) && this.textures.exists(key)) this.textures.remove(key)
    this.current = new Set(wanted.keys())
    let completed = 0
    const install = async (key, url) => {
      const img = await loadImage(url, signal)
      if (signal.aborted) return
      const tex = this.textures.addImage(key, img)
      if (key.startsWith('arena')) return
      const [id, page] = key.split('-')
      for (let i = 0; i < 12; i++) {
        const idx = i + 12 * pages.indexOf(page)
        const [x, y, w, h] = sheets[id][idx]
        tex.add('f' + idx, 0, x, y, w, h)
      }
    }
    await Promise.all(
      Array.from(wanted, async ([key, url]) => {
        if (!this.textures.exists(key)) await install(key, url)
        if (!signal.aborted) progress?.(++completed, wanted.size)
      })
    )
    if (signal.aborted) return
    this.stageKey = stage
    this.fx = new Effects()
    this.g = match
    this.clock = 0
    this.lastFrame = -1
    this.cameraY = 0
    this.rng = randomStream(712)
    this.weather = Array.from({ length: 80 }, () => [this.rng(), this.rng(), this.rng(), this.rng()])
    this.center = ARENA / 2
    this.resize()
    this.onStage = true
    this.draw(match, 16)
    this.game.loop.wake()
  }
  event(e) {
    if (!this.g) return
    this.fx.on(e.type === 'strike' ? strikePoint(e, this.g) : e, this.g)
    if (e.type === 'round') {
      this.center = ARENA / 2
      this.zoom = 1
      this.cameraY = 0
    }
  }
  addCell(
    key,
    x,
    y,
    w,
    h,
    opacity = 1,
    angle = 0,
    flip = false,
    frame = undefined,
    tint = 0xffffff,
    flipY = false
  ) {
    if (
      opacity <= 0.009 ||
      w <= 0 ||
      h <= 0 ||
      x + w < 0 ||
      y + h < 0 ||
      x - w > this.baseW ||
      y - h > this.baseH
    )
      return
    let p = this.pool[this.offset]
    if (!p) {
      p = this.pool[this.offset] = this.add.image(0, 0, key, frame)
    }
    this.offset++
    if (p.texture.key !== key || p.frame.name !== (frame || '__BASE')) p.setTexture(key, frame)
    p.setPosition(x, y)
      .setRotation(angle)
      .setDisplaySize(w, h)
      .setFlip(!!flip, flipY)
      .setVisible(true)
      .setAlpha(Math.min(1, opacity))
    if (this.gpu) {
      p.setTint(tint).setTintMode(Phaser.TintModes.MULTIPLY)
    }
    return p
  }
  world(key, x, y, w, h, opacity, angle, flip, frame, tint, flipY) {
    return this.addCell(
      key,
      this.X(x),
      this.Y(y),
      w * this.unit,
      h * this.unit,
      opacity,
      angle,
      flip,
      frame,
      tint,
      flipY
    )
  }
  X(x) {
    return this.baseW * 0.5 + (x - this.center) * this.unit + this.sx
  }
  Y(y) {
    return this.ground - y * this.unit + this.sy
  }
  body(id, p, options = {}) {
    const { frame, face, angle = 0, alpha = 1 } = p
    const cell = sheets[id][frame]
    if (!cell) return
    const [, , w, h, offset] = cell
    const scale = (cast[id].height / sheets[id][0][3]) * (poseScale[frame] || 1) * (options.factor || 1)
    const anchor = (offset - 0.5 * w) * 0.67
    const cx = p.x + face * ((accents[id] || accents.yara)[frame] || 0) - anchor * scale * face
    const cy = p.y + (h * 0.5 - 4) * scale
    const key = keyFor(id, frame)
    const name = 'f' + frame
    if (options.mirror) {
      this.world(
        key,
        cx,
        -(h * 0.5 * scale - 5 + p.y) * 0.65,
        w * scale,
        h * scale * 0.65,
        alpha * 0.14,
        -angle,
        face < 0,
        name,
        0x978b90,
        true
      )
      return
    }
    const obj = this.world(key, cx, cy, w * scale, h * scale, alpha, angle, face < 0, name, options.tint)
    if (options.flash && this.gpu && obj) obj.setTint(options.flash).setTintMode(Phaser.TintModes.FILL)
    return obj
  }
  weatherLayer(front, reduced, low) {
    const mode = stages[this.stageKey].weather
    const time = this.clock
    const w = this.baseW,
      h = this.baseH
    const count = reduced ? 6 : low ? 15 : mode === 'rain' ? 56 : 31
    for (let i = 0; i < count; i++) {
      const [u, v, o, r] = this.weather[i + (front ? 20 : 0)]
      if (front && i % 3 !== 0) continue
      const k = (front ? 1.6 : 1) * (0.51 + o)
      let dx = 0,
        dy = 0,
        angle = 0,
        opacity = 0.7,
        size = 9 * k,
        height = size,
        key = 'gold'
      if (mode === 'rain') {
        dy = time * 0.028 * k
        dx = -dy * 0.12
        angle = 0.21
        height = 55 * k
        size = 1.5
        opacity = 0.28
        key = 'rain'
      } else if (mode === 'snow' || mode === 'petals') {
        dy = time * (mode === 'snow' ? 0.0018 : 0.0023) * k
        dx = Math.sin(r * 23 + time * 0.014) * 0.028 - time * 0.0013 * k
        angle = time * r * 0.063 + o * 13
        opacity = 0.79
        key = mode === 'snow' ? 'flake' : 'petal'
        if (key === 'petal') {
          height = size * 0.75
          size *= 0.84 + Math.cos(angle) * 0.28
        }
      } else {
        dy = -time * (mode === 'fire' ? 0.0026 : 0.0014) * k
        dx = Math.sin(r * 13 + time * 0.024) * 0.014 + time * 0.00075 * k
        angle = 0.8 + dx
        opacity = 0.64 + Math.sin(time * 0.041 + i) * 0.3
        key = mode === 'spirits' ? 'lumenima' : 'gold'
        size = k * (mode === 'spirits' ? 16 : 18)
        height = size * 0.58
      }
      const x = ((((u + dx) % 1) + 1) % 1) * w,
        y = ((((v + dy) % 1) + 1) % 1) * h
      this.addCell(key, x, y, size * this.unit, height * this.unit, opacity, angle)
    }
  }
  draw(g, ms) {
    if (!this.baseW || !this.baseH) return
    const settings = this.bridge.settings
    if (this.bridge.paused && !this.invalidate) return
    this.invalidate = false
    const reduced = settings.motion,
      low = settings.low || this.adaptive
    const dt = clamp(ms / 16.667, 0.05, 3)
    this.clock += dt * (reduced ? 0.17 : 1)
    const [a, b] = g.fighters
    const cin = g.phase === 'cinema'
    const out = g.phase === 'outro' || g.phase === 'over'
    const d = Math.abs(a.x - b.x)
    const viewW = this.baseW,
      viewH = this.baseH
    const poses = g.fighters.map((f) => place(f, g))
    const fx = this.fx
    fx.light = low || reduced
    const near = this.ratio < 1.22
    let goal = clamp(1.12 - (d - 205) * 0.00033, 0.88, 1.12)
    if (near) goal = clamp(1.49 - (d - 160) * 0.00095, 0.85, 1.47)
    if (g.phase === 'intro') goal += 0.22 * (1 - clamp(g.elapsed / 55, 0, 1))
    const victory = out && g.winner >= 0 && !reduced ? clamp((g.elapsed - 5) / 42, 0, 1) : 0
    if (out) goal += (near ? 0.07 : 0.19) * victory
    if (cin) goal = (near ? 1.58 : 1.39) + (g.elapsed < 25 ? 0.24 : g.elapsed > 60 ? 0.15 : 0)
    if (reduced) goal = near ? 1.23 : 1
    const ease = 1 - Math.exp(-(cin ? 0.23 : 0.11) * dt)
    this.zoom += (goal - this.zoom) * ease
    this.unit = Math.min(
      (viewH / 720) * this.zoom,
      viewW / (cin ? 700 : d * (1 - victory) + 295),
      viewW / (near ? 643 : 785),
      viewH / 509
    )
    let target = cin ? g.fx.mid : (a.x + b.x) / 2
    if (victory) {
      const hero = g.fighters[g.winner]
      const side = hero.x < g.fighters[1 - g.winner].x ? 1 : -1
      const third = hero.x + ((near ? 0.12 : 0.185) * side * viewW) / this.unit
      target += (third - target) * victory
    }
    this.center += (target - this.center) * Math.min(1, ease * 1.75)
    const padding = Math.max(0, viewW / this.unit / 2 - d / 2 - 114)
    if (!cin) this.center = clamp(this.center, target - padding, target + padding)
    const peak = Math.max(a.y, b.y)
    let rise = Math.max(peak - 118, 0) * 0.43
    if (cin) {
      const top = Math.max(
        ...poses.map((p, i) => {
          const fighter = g.fighters[i],
            cells = sheets[fighter.id]
          return p.y + (fighter.c.height * cells[p.frame][3]) / cells[0][3]
        })
      )
      this.unit = Math.min(this.unit, (viewH * 0.86) / Math.max(top, 1))
      rise = Math.max(0, top - (viewH * 0.71) / this.unit)
    }
    this.cameraY += (rise - this.cameraY) * ease
    this.sx = (this.rng() - 0.5) * fx.shake * this.unit * (reduced || !settings.shake ? 0 : 1.5)
    this.sy = (this.rng() - 0.5) * fx.shake * this.unit * (reduced || !settings.shake ? 0 : 0.95)
    this.ground =
      viewH * (this.bridge.touch && !near ? 0.796 : near ? 0.82 : 0.844) + this.cameraY * this.unit
    this.offset = 0
    const key = 'arena-' + this.stageKey
    const img = this.textures.get(key).getSourceImage()
    const aspect = img.width / img.height
    const bh = Math.max(viewH * 1.14, (viewW + 65) / aspect, viewH * 1.12 * (1 + 0.32 * (this.zoom - 1)))
    const bw = bh * aspect
    const parallax = clamp(
      (this.center - 960) * 0.31 * this.unit,
      -(bw - viewW) / 2 + 6,
      (bw - viewW) / 2 - 6
    )
    const by = clamp(this.ground - bh * 0.845, viewH - bh + 2, -2) + bh * 0.5
    this.addCell(key, viewW * 0.5 - parallax + this.sx * 0.44, by + this.sy * 0.39, bw, bh)
    if (this.stageKey === 'tide' && !reduced) {
      const pulse = this.clock % 616
      if (pulse < 13) this.addCell('white', viewW * 0.5, viewH * 0.5, viewW, viewH, pulse < 5 ? 0.17 : 0.07)
    }
    if (!low) {
      const v = Math.sin(this.clock * 0.003)
      this.addCell('haze', viewW * (0.21 + 0.14 * v), viewH * 0.57, viewW * 0.83, viewH * 0.5, 0.58)
      this.addCell('haze', viewW * (0.75 + 0.15 * v), viewH * 0.52, viewW * 0.94, viewH * 0.67, 0.57)
    }
    this.weatherLayer(false, reduced, low)
    if (cin || out || g.phase === 'rite') {
      const fade = cin ? 0.85 : out ? 0.37 : 0.46
      this.addCell('shade', viewW / 2, viewH / 2, viewW, viewH, fade)
    }
    if (cin) {
      const { mid, i } = g.fx,
        id = g.fighters[i].id
      this.world('lume' + id, mid, 190, 1109, 908, 0.69)
      this.world('sigil', mid, 186, 616, 616, 0.43, this.clock * 0.006)
      this.world('mark-' + id, mid, 171, 555, 555, 0.35, -this.clock * 0.017)
      this.world('charge' + id, mid, 201, 629, 610, 0.32, -this.clock * 0.024)
    }
    for (const f of g.fighters) {
      const p = poses[f.i]
      if (!low && !cin && p.alpha > 0) this.body(f.id, p, { mirror: true })
      const shadow = 1 - Math.min(0.49, p.y / 450)
      this.world('shadow', p.x, 1, 369 * shadow, 57 * shadow, 0.96 * p.alpha)
      this.world('shadow', p.x, 3, 205, 24, 0.92 * shadow * p.alpha)
    }
    if (g.frame !== this.lastFrame) {
      this.lastFrame = g.frame
      for (const f of g.fighters)
        if (
          !low &&
          !reduced &&
          g.frame % 3 === 0 &&
          (f.dash > 4 || (f.action?.m.drive >= 110 && f.action.at < f.action.m.start + 3))
        ) {
          fx.trails.push({ ...poses[f.i], id: f.id, n: 0 })
        }
    }
    for (const p of fx.trails)
      this.body(p.id, { ...p, alpha: 0.28 * (1 - p.n / 11) }, { flash: color(cast[p.id].color) })
    for (const ghost of g.ghosts) {
      const a = ghost.action
      const y = altitude(ghost)
      const alpha = Math.min(1, a.at / 5, (a.m.total - a.at) / 12)
      this.world('lume' + ghost.id, ghost.x, 134 + y, 388, 414, alpha * 0.77)
      this.body(
        ghost.id,
        { ...ghost, frame: attacking(a, ghost.id), y, alpha: alpha * 0.78 },
        { tint: 0x9ef3ff }
      )
    }
    const first = cin ? 1 - g.fx.i : a.action && !b.action ? 1 : 0
    for (const f of [g.fighters[first], g.fighters[1 - first]]) {
      const p = poses[f.i],
        same = a.id === b.id && f.i === 1
      // Fighter recovery pauses during hit stop. The tint expires on the
      // match clock so the last blow cannot leave a solid silhouette.
      const flash = !reduced && g.phase === 'fight' && g.tick < f.flashUntil
      if (f.action?.armor > 0) this.world('charge' + f.id, p.x, p.y + 173, 348, 415, 0.63, this.clock * 0.12)
      if (p.alpha > 0.1 && !low) {
        this.world('lume' + f.id, p.x, p.y + 174, 405, 417, 0.13)
      }
      this.body(f.id, p, { tint: same ? 0xa1ceff : 0xffffff, flash: flash ? 0xffdcc0 : 0 })
      if (f.brace && !out)
        this.world('guard', p.x + f.face * 79, p.y + 144, 88, 194, Math.min(0.82, f.brace * 0.12))
      if (g.phase === 'fight' && f.action) {
        const { m, at } = f.action
        if (m.trap && at >= m.start && at < m.start + m.active + 9) {
          this.world(
            'rift' + f.id,
            f.action.lock,
            138,
            183,
            335,
            Math.min(1, (m.start + m.active + 9 - at) / 9)
          )
        }
        if (m.parry) this.world('guard', p.x + f.face * 81, 192, 163, 216, 0.8, this.clock * 0.08)
        if (m.special && !m.trap && at < m.start + 4)
          this.world('lume' + f.id, p.x + f.face * 87, p.y + 163, 150, 150, 0.75)
      }
    }
    for (const s of g.shots) {
      const wave = s.m.shot === 'wave'
      this.world('streak' + s.id, s.x - s.face * 90, s.y, 228, wave ? 66 : 49, 0.7, 0, s.face < 0)
      this.world(
        wave ? 'arc' + s.id : 'charge' + s.id,
        s.x,
        s.y,
        wave ? 102 : 122,
        wave ? 202 : 122,
        1,
        wave ? -0.85 * s.face : s.age * 0.19,
        s.face < 0
      )
      this.world('lume' + s.id, s.x, s.y, 140, 130, 0.87)
    }
    fx.paint(this.world)
    if (a.id === b.id && !cin && !out) {
      const size = clamp(viewW * 0.05, 37 * this.pixelRatio, 63 * this.pixelRatio)
      for (const [i, p] of poses.entries()) {
        const x = clamp(this.X(p.x), size * 0.6, viewW - size * 0.6)
        const y = clamp(this.Y(p.y + a.c.height + 12) - size * 0.3, 0.22 * viewH, 0.74 * viewH)
        const tag = i === 0 ? 'P1' : this.bridge.local ? 'P2' : 'CPU'
        this.addCell('tag-' + tag, x, y, size, size * 0.65, 0.98)
      }
    }
    if (!cin) this.weatherLayer(true, reduced, low)
    if (fx.flash > 0.01 && !reduced) this.addCell('white', viewW * 0.5, viewH * 0.5, viewW, viewH, fx.flash)
    for (let i = this.offset; i < this.pool.length; i++) this.pool[i].setVisible(false)
  }
}

export class Arena {
  constructor(element, advance, settings) {
    this.element = element
    this.advance = advance
    this.settings = settings
    this.touch = false
    this.mounted = new Promise((resolve) => {
      this.ready = (scene) => {
        this.scene = scene
        resolve(scene)
      }
    })
    const type =
      window.__forceRenderer === 'canvas'
        ? Phaser.CANVAS
        : window.__forceRenderer === 'webgl'
          ? Phaser.WEBGL
          : gpuUsable()
            ? Phaser.AUTO
            : Phaser.CANVAS
    const config = {
      type,
      width: 1280,
      height: 720,
      parent: element,
      backgroundColor: '#0b0708',
      input: { touch: false, mouse: false, keyboard: false, gamepad: false },
      audio: { noAudio: true },
      scene: [new ArenaScene(this)],
      render: { antialias: true, transparent: false, powerPreference: 'high-performance' },
      banner: false,
      fps: { target: 60, smoothStep: false },
    }
    this.engine = new Phaser.Game(config)
    new ResizeObserver(() => this.scene?.resize()).observe(element)
  }
  async load(match, stage, progress) {
    this.loading?.abort()
    const batch = (this.loading = new AbortController())
    try {
      await this.mounted
      if (!batch.signal.aborted) await this.scene.stage(match, stage, batch.signal, progress)
    } catch (error) {
      // Don't let a late download install a texture in the next fight.
      batch.abort()
      throw error
    } finally {
      if (this.loading === batch) this.loading = null
    }
  }
  rewind(game) {
    const s = this.scene
    s.g = game
    s.fx = new Effects()
    s.lastFrame = -1
    s.cameraY = 0
    s.fx.light = this.settings.low || this.settings.motion || s.adaptive
  }
  event(e) {
    this.scene?.event(e)
  }
  tick() {
    this.scene?.fx?.step()
  }
  stop() {
    this.loading?.abort()
    this.scene?.hide()
  }
}
