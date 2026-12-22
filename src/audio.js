import { soundURL } from './assets.js'
export class Sound {
  constructor(prefs) {
    this.prefs = prefs
    this.bank = new Map()
    this.queue = 0
    this.theme = 'menu'
  }
  unlock() {
    if (!this.prefs.master) return
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
      return
    }
    try {
      const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({
        latencyHint: 'interactive',
      }))
      const master = ctx.createDynamicsCompressor()
      master.threshold.value = -9
      master.knee.value = 14
      master.ratio.value = 7
      master.attack.value = 0.003
      master.release.value = 0.19
      master.connect(ctx.destination)
      for (const name of ['music', 'voices', 'effects']) {
        this[name] = ctx.createGain()
        this[name].connect(master)
      }
      this.voiceSpace = ctx.createConvolver()
      const ir = ctx.createBuffer(2, Math.floor(0.93 * ctx.sampleRate), ctx.sampleRate)
      for (let j = 0; j < 2; j++) {
        const a = ir.getChannelData(j)
        for (let i = 820; i < a.length; i++) a[i] = (Math.random() - 0.5) * (1 - i / a.length) ** 3
      }
      this.voiceSpace.buffer = ir
      const wet = ctx.createGain()
      wet.gain.value = 0.26
      this.voiceSpace.connect(wet)
      wet.connect(this.voices)
      this.sync()
      this.playMusic(this.theme)
      for (const clip of [
        'swing',
        'crack',
        'thud',
        'clang',
        'gust',
        'select',
        'tap',
        'lock',
        'gong',
        'wind',
        'shatter',
        'one',
        'fight',
        'two',
        'final',
      ])
        this.load(clip)
    } catch {
      this.disabled = true
    }
  }
  sync() {
    if (!this.ctx || this.disabled) return
    const gain = this.prefs.master && !this.hidden ? 1 : 0
    for (const [key, k] of [
      ['music', 0.31],
      ['voices', 0.89],
      ['effects', 0.77],
    ]) {
      this[key].gain.setTargetAtTime(
        ((gain * k * this.prefs[key]) / 100) * (key === 'music' && this.paused ? 0.3 : 1),
        this.ctx.currentTime,
        0.04
      )
    }
  }
  suspend(hidden) {
    this.hidden = hidden
    this.sync()
    if (!this.ctx) return
    if (hidden) this.ctx.suspend().catch(() => {})
    else if (this.prefs.master) this.ctx.resume().catch(() => {})
  }
  load(id) {
    if (!this.ctx || this.disabled) return Promise.resolve(null)
    if (this.bank.has(id)) return this.bank.get(id)
    const url = soundURL(id)
    const job = (async () => {
      try {
        let data
        if (url.startsWith('data:')) {
          const text = atob(url.slice(url.indexOf(',') + 1))
          const bytes = new Uint8Array(text.length)
          for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
          data = bytes.buffer
        } else {
          const response = await fetch(url)
          if (!response.ok) throw new Error(String(response.status))
          data = await response.arrayBuffer()
        }
        return await this.ctx.decodeAudioData(data)
      } catch {
        this.bank.delete(id)
        return null
      }
    })()
    this.bank.set(id, job)
    // Bound decoded PCM when replaying several different arcade routes.
    if (this.bank.size > 46) {
      for (const key of this.bank.keys()) {
        if (key.includes('-') || /Call|Wins|Pick|Win/.test(key)) {
          this.bank.delete(key)
          if (this.bank.size < 39) break
        }
      }
    }
    return job
  }
  start(buffer, bus, amount, rate = 1, pan = 0, delay = 0, repeat = false) {
    const ctx = this.ctx
    const src = ctx.createBufferSource(),
      v = ctx.createGain()
    src.buffer = buffer
    src.playbackRate.value = rate
    src.loop = repeat
    v.gain.value = amount
    src.connect(v)
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = pan
      v.connect(p)
      p.connect(bus)
    } else v.connect(bus)
    if (bus === this.voices) v.connect(this.voiceSpace)
    src.start(ctx.currentTime + delay)
    return { src, v }
  }
  stop(play, fade = 0.04) {
    if (!play || !this.ctx) return
    try {
      const t = this.ctx.currentTime
      play.v.gain.cancelScheduledValues(t)
      play.v.gain.setTargetAtTime(0, t, fade)
      play.src.stop(t + fade * 4)
    } catch {}
  }
  async playMusic(name) {
    this.theme = name
    if (!this.ctx || this.disabled || this.track === name) return
    const buffer = await this.load(name)
    if (!buffer || this.theme !== name || this.track === name) return
    this.track = name
    this.stop(this.song, 0.25)
    this.song = this.start(buffer, this.music, 0, 1, 0, 0, true)
    this.song.v.gain.setTargetAtTime(1, this.ctx.currentTime, 0.29)
  }
  async hit(name = 'select', amount = 0.5, pitch = 1, pan = 0, delay = 0) {
    if (!this.prefs.master || !this.ctx || this.hidden || !this.prefs.effects) return
    const buffer = await this.load(name)
    if (buffer) this.start(buffer, this.effects, amount, pitch, pan, delay)
  }
  silence() {
    this.queue++
    this.stop(this.actor)
    this.actor = null
  }
  async say(id, delay = 0, pitch = 1) {
    this.silence()
    if (!this.prefs.master || !this.prefs.voices || !this.ctx || this.hidden) return
    const sample = this.queue
    const b = await this.load(id)
    if (sample !== this.queue || !b) return
    this.actor = this.start(b, this.voices, 1, pitch, 0, delay)
  }
  on(e, g) {
    const fighter = g.fighters[e.i]
    const pan = fighter ? Math.max(-0.55, Math.min(0.55, (960 - fighter.x) / 1240)) : 0.0
    const random = 0.92 + Math.random() * 0.16
    switch (e.type) {
      case 'round':
        if (e.skip) break
        this.hit('gong', 0.53, 1)
        this.say(e.round === 1 ? 'one' : e.round === 2 ? 'two' : 'final', 0.06)
        break
      case 'start':
        this.say('fight')
        this.hit('lock', 0.9, 0.8)
        this.hit('gust', 0.56, 1.13)
        break
      case 'swing':
        this.hit('swing', 0.39, e.key === 'k' ? 0.84 : random * 1.28, -pan)
        break
      case 'attack':
        if (['s', 'b', 'd'].includes(e.key)) {
          const rate = e.key === 's' ? 1.15 : e.key === 'b' ? 1 : 0.8
          this.hit(fighter.id + 'Skill', e.enhanced ? 0.69 : 0.48, rate, -pan)
        }
        if (e.enhanced) this.hit('clang', 0.53, 1.71, -pan)
        if (e.key === 'super') this.hit('wind', 0.54, 2, -pan)
        break
      case 'land':
      case 'jump':
        this.hit('tap', 0.12, random * 1.5, -pan)
        break
      case 'slam':
        this.hit('lock', 0.53, random, -pan)
        this.hit('thud', 0.41, 0.68, -pan)
        break
      case 'dash':
        this.hit('swing', 0.4, 1.05, -pan)
        break
      case 'echo':
        this.hit('gust', 0.45, 1.6, -pan)
        this.hit('select', 0.2, 1.27, -pan)
        this.hit(e.id + 'Skill', 0.38, 1.31, -pan, 0.12)
        break
      case 'impact':
        this.hit(
          e.blocking || e.armored ? 'clang' : e.heavy ? 'crack' : 'thud',
          e.blocking ? 0.49 : 0.88,
          e.perfect ? 1.33 : e.heavy ? random * 0.84 : random * 1.14,
          pan
        )
        if (e.heavy && !e.blocking) this.hit('lock', 0.71, 0.87, pan, 0.03)
        if (e.id === 'vela' || e.id === 'sena') this.hit('clang', 0.18, 1.35, pan)
        break
      case 'mark':
      case 'warp':
      case 'shot':
        this.hit('wind', 0.39, 1.85, -pan)
        break
      case 'clash':
      case 'tech':
      case 'parry':
        this.hit('clang', 0.68, 1.18)
        this.hit('gust', 0.72, 1.9)
        break
      case 'break':
        this.hit('shatter', 0.72, 0.95)
        this.hit('clang', 0.89, 1.35)
        break
      case 'cinema':
        this.hit('wind', 0.75, 1.2)
        this.hit('gong', 0.35, 0.7)
        this.hit(e.id + 'Skill', 0.62, 0.76, -pan, 0.31)
        this.say(e.id + (e.rite ? 'Rite' : 'Call'), 0, 1.03)
        break
      case 'strike':
        this.hit(e.last ? 'shatter' : 'crack', 0.89, random)
        this.hit('lock', 0.86, random * 0.75)
        break
      case 'rite':
        this.say('rite')
        this.hit('gong', 0.65, 0.73)
        break
      case 'outro':
        if (e.i < 0) this.say('draw')
        else if (!e.rite && e.cause === 'Knockout') this.say('knockout')
        this.hit('shatter', 0.46, 0.72)
        break
      case 'announce':
        if (e.i >= 0) {
          const f = g.fighters[e.i]
          this.say(f.hp === f.max ? 'perfect' : f.id + 'Wins', 0.08)
        }
        break
    }
  }
}
