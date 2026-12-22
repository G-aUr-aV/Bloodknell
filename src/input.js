import { KEY as K, keyMap, buttonNames, padNames, keyLabel } from './keys.js'
import { icon } from './icons.js'
const gamepadButtons = [
  'k',
  'grab',
  'p',
  's',
  'echo',
  'dash',
  'super',
  'block',
  null,
  null,
  null,
  null,
  'up',
  'down',
  'left',
  'right',
]
const coarse = () => matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints > 0
export class Controls {
  constructor(profile, ui) {
    this.settings = profile.prefs
    this.ui = ui
    this.clear()
    this.kind = coarse() ? 'touch' : 'keys'
    this.padCount = 0
    this.pads = []
    this.layout(0)
    addEventListener('keydown', (e) => this.key(e, true))
    addEventListener('keyup', (e) => this.key(e, false))
    addEventListener('gamepaddisconnected', () => {
      this.clear()
      if (ui.live()) ui.pause()
    })
    this.poll = this.poll.bind(this)
    requestAnimationFrame(this.poll)
  }
  clear() {
    this.held = new Set()
    this.sticky = [0, 0]
    this.padBits = [0, 0]
    this.fingers = new Map()
    this.joystick = null
    this.prevPad ??= [0, 0]
    this.stickBits = 0
    this.resetStick()
    document.querySelectorAll('.touch-key.held').forEach((b) => b.classList.remove('held'))
  }
  layout(local) {
    this.local = !!local
    this.bindings = [keyMap(local ? 1 : 0, this.settings.custom), keyMap(2, this.settings.custom)]
    this.keyTable = Object.create(null)
    const add = (code, i, mask) => {
      if (!this.keyTable[code]) this.keyTable[code] = [i, mask]
    }
    this.bindings.forEach((set, i) => {
      if (i && !local) return
      Object.entries(set).forEach(([key, code]) => add(code, i, K[key]))
    })
    if (!local) {
      for (const arrow of ['Left', 'Right', 'Up', 'Down']) add('Arrow' + arrow, 0, K[arrow.toLowerCase()])
    } else {
      const extra = {
        Numpad1: K.p,
        Numpad2: K.k,
        Numpad3: K.s,
        Numpad0: K.block,
        Numpad4: K.echo,
        Numpad5: K.super,
        Numpad6: K.grab,
        NumpadEnter: K.dash,
      }
      for (const [key, bit] of Object.entries(extra)) add(key, 1, bit)
    }
    this.clear()
  }
  get touch() {
    if (this.local)
      return (
        this.padCount === 1 &&
        (this.settings.control === 'touch' || (this.settings.control === 'auto' && coarse()))
      )
    return (
      this.settings.control === 'touch' ||
      (this.settings.control === 'auto' && coarse() && this.padCount === 0)
    )
  }
  label(key, i = 0) {
    if (this.touch && i === 0) return buttonNames[key]
    if (this.padCount && (!this.local || this.padCount > 1 || i === 1)) return padNames[key]
    return keyLabel(this.bindings[i][key])
  }
  key(e, down) {
    if (!down) {
      this.held.delete(e.code)
      return
    }
    if (e.altKey || e.metaKey || e.ctrlKey) return
    this.ui.unlock()
    if (this.ui.capture?.(e)) return
    if (this.ui.live()) {
      if (['KeyP', 'Escape', 'Enter'].includes(e.code)) {
        e.preventDefault()
        if (!e.repeat) this.ui.pause()
        return
      }
      if (e.code === 'Tab' || e.code === 'KeyM') {
        e.preventDefault()
        if (!e.repeat) this.ui.guide()
        return
      }
      if (e.code === 'Backspace') {
        e.preventDefault()
        if (!e.repeat) this.ui.reset()
        return
      }
      if (e.code === 'KeyV' && !this.keyTable.KeyV && !e.repeat && this.ui.demo?.()) {
        e.preventDefault()
        return
      }
      const tuple = this.keyTable[e.code]
      if (!tuple) return
      e.preventDefault()
      if (e.repeat) return
      this.kind = 'keys'
      const [i, mask] = tuple
      this.held.add(e.code)
      this.sticky[i] |= mask
    } else {
      this.kind = 'keys'
      this.ui.navigate(e.code, e)
    }
  }
  poll() {
    requestAnimationFrame(this.poll)
    let pads
    try {
      pads = Array.from(navigator.getGamepads?.() || [])
        .filter((p) => p && p.connected)
        .slice(0, 2)
    } catch {
      return
    }
    const changed = this.padCount !== pads.length
    if (changed) {
      this.prevPad = [0, 0]
      this.padBits = [0, 0]
    }
    this.padCount = pads.length
    this.pads = pads
    if (changed) this.ui.onControllers?.()
    if (!pads.length) return
    for (const [j, pad] of pads.entries()) {
      const i = this.local && pads.length === 1 ? 1 : j
      let bits = 0
      const push = (k) => {
        bits |= K[k]
      }
      const pressed = (n) => pad.buttons[n]?.pressed
      for (let btn = 0; btn < gamepadButtons.length; btn++)
        if (gamepadButtons[btn] && pressed(btn)) push(gamepadButtons[btn])
      const [dx, dy] = pad.axes
      if (dx < -0.4) push('left')
      if (dx > 0.4) push('right')
      if (dy < -0.52) push('up')
      if (dy > 0.48) push('down')
      const pause = pressed(9) ? 0x10000 : 0
      const fresh = (bits | pause) & ~this.prevPad[j]
      this.prevPad[j] = bits | pause
      if (fresh) {
        this.kind = 'pad'
        this.ui.unlock()
      }
      if (this.ui.live()) {
        this.padBits[i] = bits
        if (fresh & 0x10000) this.ui.pause()
      } else if (fresh) {
        const code =
          fresh & K.k || fresh & 0x10000
            ? 'Enter'
            : fresh & K.grab
              ? 'Escape'
              : fresh & K.left
                ? 'ArrowLeft'
                : fresh & K.right
                  ? 'ArrowRight'
                  : fresh & K.up
                    ? 'ArrowUp'
                    : fresh & K.down
                      ? 'ArrowDown'
                      : ''
        if (code) {
          this.ui.navigate(code, { preventDefault() {}, repeat: false, gamepad: true })
        }
      }
    }
  }
  sample() {
    const bits = [this.sticky[0] | this.padBits[0] | this.stickBits, this.sticky[1] | this.padBits[1]]
    this.sticky[0] = 0
    this.sticky[1] = 0
    for (const code of this.held) {
      const binding = this.keyTable[code]
      if (binding) bits[binding[0]] |= binding[1]
    }
    for (const entry of this.fingers.values()) bits[0] |= entry.mask
    return bits
  }
  rumble(index, big) {
    const pad = this.pads[this.local && this.pads.length === 1 ? index - 1 : index]
    if (!pad || this.settings.motion || !this.settings.shake) return
    try {
      pad.vibrationActuator
        ?.playEffect('dual-rumble', {
          duration: big ? 93 : 46,
          weakMagnitude: 0.21,
          strongMagnitude: big ? 0.45 : 0.17,
        })
        ?.catch(() => {})
    } catch {}
  }
  resetStick() {
    if (!this.stick) return
    this.stick.style.setProperty('--x', '0px')
    this.stick.style.setProperty('--y', '0px')
    this.stick.classList.remove('active')
  }
  mount(el, echoURL) {
    this.stick = null
    el.replaceChildren()
    if (!this.touch) return
    const button = (k, title = buttonNames[k]) =>
      '<button class="touch-key key-' +
      k +
      '" aria-label="' +
      title +
      '" data-key="' +
      k +
      '">' +
      (k === 'echo' ? '<img src="' + echoURL + '" alt="">' : icon(k)) +
      '<span>' +
      title +
      '</span></button>'
    el.innerHTML =
      '<div class="stick-base" role="group" aria-label="Move. Slide up to jump or down to crouch."><div class="stick-ring">' +
      ['up', 'right', 'down', 'left'].map((id, i) => '<i style="--turn:' + i * 90 + 'deg"></i>').join('') +
      '<b></b></div></div><div class="touch-bank">' +
      button('block') +
      button('p') +
      button('k') +
      button('s') +
      button('grab') +
      button('echo') +
      button('super') +
      '</div>'
    const base = (this.stick = el.querySelector('.stick-base'))
    const thumb = base.firstElementChild
    const steer = (e) => {
      const b = thumb.getBoundingClientRect(),
        radius = b.width * 0.5
      const x = (e.clientX - b.left - radius) / radius,
        y = (e.clientY - b.top - radius) / radius
      const length = Math.hypot(x, y)
      const limit = (radius * 0.54) / Math.max(1, length)
      base.style.setProperty('--x', x * limit + 'px')
      base.style.setProperty('--y', y * limit + 'px')
      let bits = 0
      if (length > 0.19) {
        if (x < -0.29 * length) bits |= K.left
        if (x > 0.29 * length) bits |= K.right
        if (y < -0.62 * length && length > 0.48) bits |= K.up
        if (y > 0.52 * length && length > 0.34) bits |= K.down
      }
      this.sticky[0] |= bits & ~this.stickBits
      this.stickBits = bits
    }
    base.onpointerdown = (e) => {
      e.preventDefault()
      if (!this.ui.live() || this.joystick !== null) return
      this.kind = 'touch'
      this.joystick = e.pointerId
      base.setPointerCapture(e.pointerId)
      base.classList.add('active')
      steer(e)
    }
    base.onpointermove = (e) => {
      if (this.joystick === e.pointerId) steer(e)
    }
    base.onpointerup =
      base.onpointercancel =
      base.onlostpointercapture =
        (e) => {
          if (this.joystick !== e.pointerId) return
          this.joystick = null
          this.stickBits = 0
          this.resetStick()
        }
    for (const b of el.querySelectorAll('.touch-key')) {
      const mask = K[b.dataset.key]
      b.onpointerdown = (e) => {
        e.preventDefault()
        if (!this.ui.live()) return
        this.kind = 'touch'
        this.ui.unlock()
        this.fingers.set(e.pointerId, { button: b, mask })
        this.sticky[0] |= mask
        b.classList.add('held')
        b.setPointerCapture(e.pointerId)
      }
      b.onpointerup =
        b.onpointercancel =
        b.onlostpointercapture =
          (e) => {
            this.fingers.delete(e.pointerId)
            if (![...this.fingers.values()].some((entry) => entry.button === b)) b.classList.remove('held')
          }
    }
  }
}
