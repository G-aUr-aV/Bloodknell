// Each input pair fits into a 32-bit word, including the touch auto-step bit.
// Store inputs, not pixels. The CPU is only consulted in the original match.
import { Fight, clamp } from './fight.js'
import { flat, iconBtn } from './screens.js'

export class Recording {
  constructor(game) {
    const [p1, p2] = game.ids,
      [echo1, echo2] = game.echoes
    this.options = {
      p1,
      p2,
      echo1,
      echo2,
      rounds: game.target,
      seconds: game.seconds,
      skip: game.phase === 'fight',
    }
    this.data = new Uint32Array(60 * 100)
    this.length = 0
    this.rounds = []
  }
  push(inputs, g) {
    if (this.length === this.data.length) {
      const full = new Uint32Array(this.length * 2)
      full.set(this.data)
      this.data = full
    }
    if (this.rounds.length < g.round) this.rounds.push(this.length)
    const bits = (inputs[0] & 4095) | ((inputs[1] & 4095) << 12)
    this.data[this.length++] = bits | ((g.autoStep[0] ? 1 : 0) << 24) | ((g.autoStep[1] ? 1 : 0) << 25)
  }
  create() {
    return new Fight(this.options)
  }
  apply(game) {
    if (game.tick >= this.length) return false
    const data = this.data[game.tick]
    game.autoStep[0] = !!(data & (1 << 24))
    game.autoStep[1] = !!(data & (1 << 25))
    game.step([data & 4095, (data >>> 12) & 4095])
    return true
  }
  seek(tick) {
    const game = this.create()
    while (game.tick < Math.min(this.length, tick)) {
      this.apply(game)
      game.drain()
    }
    return game
  }
}
const minutes = (t) => {
  const seconds = Math.floor(t / 60)
  return String(Math.floor(seconds / 60)) + ':' + String(seconds % 60).padStart(2, '0')
}
export class Playback {
  constructor(recording) {
    this.clip = recording
    this.playing = true
    this.rate = 1
    this.clipStart = Math.max(0, this.clip.length - 60 * 14)
    this.game = this.clip.seek(this.clipStart)
  }
  mount(root) {
    root.innerHTML = `<div class="playback">
      ${iconBtn('replay-back', 'back', 'Back to result')}
      <b>Replay</b>
      ${iconBtn('replay-zero', 'reset', 'Watch from the beginning')}
      ${iconBtn('replay-toggle', 'pause', 'Pause replay')}
      <output></output>
      <div class="track">
        <input type="range" min="0" max="${this.clip.length}" value="${this.game.tick}" aria-label="Seek replay">
        ${this.clip.rounds
          .slice(1)
          .map((t) => `<i style="left:${(100 * t) / this.clip.length}%"></i>`)
          .join('')}
      </div>
      ${flat('replay-speed', '1×', 'rate', 'aria-label="Change replay speed"')}
    </div>`
    this.root = root
    this.slider = root.querySelector('input')
    this.output = root.querySelector('output')
    this.update()
  }
  update() {
    const tick = this.game.tick
    if (!this.slider) return
    this.slider.value = tick
    this.slider.style.setProperty('--played', (100 * tick) / this.clip.length + '%')
    const time = minutes(tick) + ' / ' + minutes(this.clip.length)
    if (this.output.textContent !== time) this.output.textContent = time
  }
  speed(dir = 1) {
    const rates = [0.25, 0.5, 1, 1.5, 2]
    this.rate = rates[(rates.indexOf(this.rate) + dir + rates.length) % rates.length]
    this.root.querySelector('.rate').textContent = this.rate + '×'
  }
  toggle(on = !this.playing) {
    this.playing = on
    this.root.querySelector('[data-act="replay-toggle"]').outerHTML = iconBtn(
      'replay-toggle',
      on ? 'pause' : 'play',
      on ? 'Pause replay' : 'Play replay'
    )
  }
  jump(tick) {
    this.game = this.clip.seek(clamp(Math.floor(tick), 0, this.clip.length))
    this.update()
  }
}
