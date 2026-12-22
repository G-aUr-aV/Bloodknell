import { cast } from './cast.js'
import { label, flat, panel, primary, iconBtn, small } from './screens.js'
import { buttonNames, KEY, padNames, keyLabel, keyMap } from './keys.js'
import { art } from './assets.js'
import { icon } from './icons.js'
import { tools } from './moves.js'

function fighterCard(id) {
  const c = cast[id]
  return `<div class="guide-fighter">
    ${iconBtn('guide-adjust:-1', 'back', 'Previous fighter')}<img src="${art(id)}" alt="">
    <div><strong>${c.name}</strong>${small(c.style + ' · ' + c.game)}</div>
    ${iconBtn('guide-adjust:1', 'next', 'Next fighter')}
  </div>`
}

function timings(id) {
  const book = tools[id]
  const row = (key) => {
    const m = book[key]
    const open = m.hits ? m.hits.length + ' × ' + m.window : m.active
    const recovery = m.rise ? 'Air' : m.recovery
    const type = m.parry
      ? 'Parry'
      : m.shot
        ? 'Projectile'
        : m.trap
          ? 'Trap'
          : m.level === 'over'
            ? 'Overhead'
            : m.level
    return `<tr><th scope="row">${m.name}${type.toLowerCase() === m.name.toLowerCase() ? '' : '<small>' + type + '</small>'}</th><td>${m.start}</td><td>${open}</td><td>${recovery}</td></tr>`
  }
  return (
    fighterCard(id) +
    '<p>One frame lasts 1/60 of a second. Try your fastest strike as a punish after you block a slow move.</p>' +
    '<table class="frame-data"><thead><tr><th>Move</th><th>Start</th><th>Active</th><th>Recover</th></tr></thead><tbody>' +
    ['p', 'k', 'lift', 'sweep', 'heel', 'grab', 'airP', 'airK', 's', 'b', 'd', 'super'].map(row).join('') +
    '</tbody></table><p class="subtle">Start counts frames before the first possible hit. Active shows hit windows. Projectiles list the release window. Recovery assumes a miss. Combos and landings can change these timings.</p>'
  )
}
function touchGuide() {
  const list = [
    ['p', 'Start a combo with two quick taps.'],
    ['k', 'Reach farther. Hold Down and tap to sweep.'],
    ['s', 'Use alone, with Down or with Back.'],
    ['block', 'Hold to defend. Crouch to block low attacks.'],
    ['grab', 'Throw a rival at close range, even through guard.'],
    ['echo', 'Tap your partner’s face for an assist.'],
    ['super', 'Spend three bars for a cinematic attack.'],
  ]
  return `<div class="touch-guide">
    <h3>Left thumb</h3>
    <p>Slide left or right to move. Up jumps, Down crouches. Tap a direction twice to dash. Back means away from your rival.</p>
    <h3>Right thumb</h3>${list
      .map(([key, tip]) => `<div>${icon(key)}<strong>${buttonNames[key]}</strong><span>${tip}</span></div>`)
      .join('')}
    <p>Turn your phone sideways for a wider view. Tap Pause during a fight to see moves.</p></div>`
}

export function keysFor(cmd, controls, index = 0) {
  const key = (name) => label(controls.label(name, index))
  const t = controls.touch && index === 0
  const back = label('Back')
  const down = t ? label('Down') : key('down')
  const add = (a, b) => a + ' + ' + b
  return (
    {
      d: add(down, key('s')),
      b: add(back, key('s')),
      lift: add(down, key('p')),
      sweep: add(down, key('k')),
      heel: add(back, key('k')),
      jump: key('up'),
      boost: add(key('block'), key('s')),
      dash: key('dash'),
      break: key('echo'),
      airK: add(key('up'), key('k')),
    }[cmd] || key(cmd)
  )
}
export function comboKeys(sequence, controls, i = 0) {
  return sequence
    .map(
      (k, n) => `<span class="combo-beat">${n ? '<i class="then"></i>' : ''}${keysFor(k, controls, i)}</span>`
    )
    .join(' ')
}

export function movesPanel(id, controls, tab, index, active) {
  const c = cast[id]
  const keyboard = index === 0 ? (controls.local ? 1 : 0) : 2
  const buttons = keyMap(keyboard, controls.settings.custom)
  const one = (key, move, description) =>
    `<div class="move-row"><div><strong>${move}</strong> <p>${description}</p></div><div class="keys">${keysFor(key, controls, index)}</div></div>`
  const chapter = (text) => `<h3>${text}</h3>`
  const tabs = `<div class="tabs">${['Controls', 'Techniques', 'Fighter', 'Frames'].map((t, i) => flat('tab:' + i, t, 'tab ' + (i === tab ? 'selected' : ''), 'aria-pressed="' + (i === tab) + '"')).join('')}</div>`
  const players = controls.local
    ? '<div class="tabs">' +
      [0, 1]
        .map((i) => flat('player:' + i, 'Player ' + (i + 1), 'tab ' + (i === index ? 'selected' : '')))
        .join('') +
      '</div>'
    : ''
  const details =
    tab === 0
      ? controls.touch && index === 0
        ? players + touchGuide()
        : `<p>Move in, tap Strike twice and finish with Special. Hold Guard to block. Every fighter has three different specials.</p>
     ${players}
     <div class="guide-map"><div class="guide-cols">${small('Action')}${small('Keyboard')}${small('Gamepad')}</div>
       ${Object.keys(KEY)
         .map(
           (name) =>
             `<div>${buttonNames[name]}${label(keyLabel(buttons[name]))}${label(padNames[name])}</div>`
         )
         .join('')}
     </div><p>Double tap left or right to dash. Back means away from the other fighter. Press Esc to pause and M for moves. Use Start to pause on a controller.</p>`
      : tab === 1
        ? chapter('Offense') +
          one('lift', 'Launcher', 'Send a rival up. Jump immediately after the hit, then kick.') +
          one('sweep', 'Low sweep', 'Trips a standing guard. Block it while crouching.') +
          one('heel', 'Overhead', 'Cracks a crouching guard. Hold back and kick.') +
          one('grab', 'Throw', 'Beats guard up close. Jump to dodge. Simultaneous throws clash.') +
          chapter('Defense') +
          one(
            'block',
            'Timed guard',
            'Block just before impact to gain meter and recover early. Hold down for lows.'
          ) +
          one('echo', 'Echo', 'Your partner joins in. The line under their name refills over time.') +
          one('break', 'Combo break', 'Call a ready Echo during hit stun. Costs two full bars.') +
          chapter('Power') +
          one('boost', 'Amplify', 'Hold Guard and press Special. Spend one bar for armor and more damage.') +
          one(
            'super',
            'Knell',
            'Land a cinematic attack once per round. Costs three bars. Below 30% life you can use one free attempt per match.'
          ) +
          one(
            's',
            'Last Rite',
            'Win the deciding round with a regular knockout. Press Special before the bell fades or Guard to spare your opponent.'
          )
        : tab === 3
          ? timings(id)
          : `${fighterCard(id)}<p>${c.tip}</p><p class="route">${c.combo} ${comboKeys(c.string, controls, index)}
    ${active ? '' : flat('train:' + id + ':combo', icon('play') + 'Practice combo', 'combo-play')}</p>
    <p class="subtle">Use quick taps. Hold away from your rival for Back.</p>
    ${c.specials.map(([name, desc], i) => one(['s', 'b', 'd'][i], name, desc)).join('')}
    ${one('lift', c.lift, 'Launch and chase with a jumping attack.')}
    ${one('super', c.super, 'Three bars or a low-health comeback. Get within striking distance.')}
    ${chapter('As an echo') + one('echo', c.assist, c.aid)}
    ${chapter('The wager')}<p>${c.goal}</p>`
  return panel(
    active ? 'Move list' : 'How to play',
    active ? 'Fight paused' : 'Bloodknell',
    tabs + details + (active ? '' : primary('train:' + id, 'Try in training')),
    'guide-panel'
  )
}
export const dummies = ['Stand', 'Guard', 'Crouch guard', 'Strike back', 'Spar']
export const drills = [
  { key: 'p', name: 'First contact', copy: 'Land a standing strike.' },
  { key: 'sweep', name: 'Go low', copy: 'Sweep a standing guard.' },
  { key: 'heel', name: 'Go high', copy: 'Hold away and kick.' },
  { key: 'block', name: 'Guard', copy: 'Hold guard for the next strike.' },
  { key: 'route', name: 'Signature combo', copy: 'Tap quickly in sequence.' },
  { key: 'echo', name: 'Echo', copy: 'Call your partner to land a hit.' },
  { key: 'super', name: 'Knell', copy: 'Land your cinematic special.' },
]
// A lesson starts with P1 on the left. These are ordinary input bits for
// the fight, including releases between two presses of the same button.
export function demonstration(step, fighter, tick) {
  const action = drills[step].key
  const elapsed = tick - 14
  if (elapsed < 0) return null
  if (action === 'block') return elapsed < 27 ? { bits: KEY.block, beat: 0 } : null
  const beat = Math.floor(elapsed / 12)
  if (elapsed % 12 >= 8 || (beat > 0 && action !== 'route')) return null
  const key = action === 'route' ? fighter.string[beat] : action
  if (!key) return null
  let bits = KEY[key]
  if (key === 'sweep') bits = KEY.down | KEY.k
  if (key === 'heel') bits = KEY.left | KEY.k
  if (key === 'b') bits = KEY.left | KEY.s
  return { bits, beat }
}
export function passed(e, i) {
  if (i == null || i >= drills.length) return false
  const key = drills[i].key
  if (key === 'block') return e.type === 'impact' && e.i === 1 && e.blocking
  if (key === 'super') return e.type === 'cinema' && e.i === 0
  if (e.type !== 'impact' || e.i !== 0 || e.blocking) return false
  if (key === 'route') return e.route && e.combo >= 3
  return e.key === key
}
export function drillMarkup(step, f, controls, demo = false, reps = null) {
  if (step >= drills.length)
    return `<div>${icon('check')} Training complete</div>${flat('free', 'Free sparring', 'text-btn')}`
  const d = drills[step]
  const back = f.c.string.includes('b') && d.key === 'route'
  const tip = back ? 'Hold away on the last hit.' : d.copy
  const title = demo
    ? 'Demo · ½ speed'
    : reps !== null
      ? 'Drill · ' + reps + ' landed'
      : 'Lesson ' + (step + 1) + ' / ' + drills.length
  const sequence = d.key === 'route' ? comboKeys(f.c.string, controls) : keysFor(d.key, controls)
  const keys = demo ? sequence.replace(label('Back'), label(controls.label('left'))) : sequence
  return `<div>${small(title)}<strong>${d.key === 'route' ? f.c.combo : d.name}</strong><span>${tip}</span></div><div class="keys">${keys}</div>`
}
