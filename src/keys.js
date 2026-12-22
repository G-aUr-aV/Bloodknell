export const KEY = {
  left: 1,
  right: 2,
  up: 4,
  down: 8,
  p: 16,
  k: 32,
  s: 64,
  block: 128,
  echo: 256,
  super: 512,
  grab: 1024,
  dash: 2048,
}
export const direction = (mask) => Number(!!(mask & KEY.right)) - Number(!!(mask & KEY.left))
export const buttonNames = {
  left: 'Left',
  right: 'Right',
  up: 'Jump',
  down: 'Crouch',
  p: 'Strike',
  k: 'Kick',
  s: 'Special',
  block: 'Guard',
  echo: 'Echo',
  super: 'Knell',
  grab: 'Throw',
  dash: 'Dash',
}
const move = ['KeyA', 'KeyD', 'KeyW', 'KeyS']
const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
const right = ['KeyJ', 'KeyK', 'KeyL', 'Space', 'KeyU', 'KeyI', 'KeyO', 'ShiftLeft']
const localOne = ['KeyF', 'KeyG', 'KeyH', 'Space', 'KeyR', 'KeyT', 'KeyY', 'ShiftLeft']
export const layouts = [
  [...move, ...right],
  [...move, ...localOne],
  [...arrows, 'KeyJ', 'KeyK', 'KeyL', 'Slash', 'KeyU', 'KeyI', 'KeyO', 'ShiftRight'],
]
const accepted =
  /^(Key[A-Z]|Digit\d|Numpad\d|NumpadEnter|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|ShiftLeft|ShiftRight|Space|Slash|Minus|Period|Comma|Quote|Semicolon|Backslash)$/
export const bindable = (code) =>
  typeof code === 'string' && accepted.test(code) && code !== 'KeyM' && code !== 'KeyP'
export const padNames = {
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
  p: 'X',
  k: 'A',
  s: 'Y',
  block: 'RT',
  echo: 'LB',
  super: 'LT',
  grab: 'B',
  dash: 'RB',
}
export function keyLabel(code) {
  return (
    {
      ArrowLeft: '←',
      ArrowRight: '→',
      ArrowDown: '↓',
      ArrowUp: '↑',
      ShiftLeft: 'Shift',
      ShiftRight: 'R Shift',
      Slash: '/',
      Semicolon: ';',
      Period: '.',
      Comma: ',',
      Quote: "'",
      Backslash: '\\',
    }[code] ?? code.replace(/^Key|^Digit/, '')
  )
}
export function keyMap(index, custom) {
  const list = custom?.[index] || layouts[index]
  return Object.fromEntries(Object.keys(KEY).map((k, i) => [k, list[i]]))
}
export const isStrike = KEY.p | KEY.k | KEY.s | KEY.grab | KEY.super
