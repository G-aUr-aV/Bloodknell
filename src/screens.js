import { cast, ids, modes, difficulties, stages } from './cast.js'
import { art, landscape } from './assets.js'
import { icon, brush } from './icons.js'
import { premise } from './story.js'
import { KEY, keyLabel, buttonNames, keyMap } from './keys.js'

export const brand = () => `<img class="brand" src="${art('logo')}" alt="Bloodknell">`
export const flat = (action, content, cls = '', attr = '') =>
  `<button type="button" data-act="${action}" class="${cls}" ${attr}>${content}</button>`
export const iconBtn = (action, glyph, label, cls = '') =>
  flat(action, icon(glyph), 'icon-btn ' + cls, `aria-label="${label}" title="${label}"`)
export const primary = (action, text) =>
  flat(action, brush() + `<span>${text}</span>`, 'primary', 'data-default')
export const back = (key = 'back') => flat(key, icon('back') + 'Back', 'back')
export const small = (value) => `<span class="sub">${value}</span>`
export const label = (v) =>
  `<kbd>${String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</kbd>`
const group = (n) =>
  `<span class="rating" role="img" aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= n ? 'lit' : ''}"></i>`).join('')}</span>`
export const embers = () =>
  `<div class="embers" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--a:${(i * 29 + 38) % 100}%;--b:${(i * 53 + 1) % 102}%;--time:${4 + (i % 8)}s;--off:-${i * 0.87}s"></i>`).join('')}</div>`

export function title(save, active, touch) {
  const entries = Object.keys(modes)
  const run = save.arcade
  if (run) entries.unshift('continue')
  const items = {
    ...modes,
    continue: run
      ? run.complete
        ? [
            'Choose ending',
            `${cast[run.p1].name}  ·  ${run.score.toLocaleString('en-US')} points  ·  The bell awaits`,
          ]
        : [
            'Resume arcade',
            `${cast[run.p1].name}  ·  Fight ${run.index + 1} of 5  ·  ${difficulties[run.difficulty]}`,
          ]
      : null,
  }
  const tools =
    iconBtn(
      'sound',
      save.prefs.master ? 'sound' : 'mute',
      save.prefs.master ? 'Mute' : 'Enable sound',
      'sound'
    ) +
    (document.fullscreenEnabled || document.webkitFullscreenEnabled
      ? iconBtn('full', document.fullscreenElement ? 'compress' : 'expand', 'Toggle fullscreen', 'full')
      : '')
  return `<section class="screen main-menu ${run ? 'has-run' : ''}">
    <div class="cover"></div>${embers()}
    <header class="quick-tools">${tools}</header>
    <div class="title-zone">
      <h1>${brand()}</h1>
      <nav class="mode-list" aria-label="Game mode">${entries
        .map((k) =>
          flat(
            'mode:' + k,
            brush() + icon(k === 'continue' ? 'save' : k) + `<span>${items[k][0]}</span>`,
            'mode' + (active === k ? ' current' : ''),
            `data-mode="${k}" data-tip="${items[k][1]}" ${active === k ? 'data-default' : ''}`
          )
        )
        .join('')}</nav>
      <div class="mode-tip" aria-live="polite">${items[active][1]}</div>
    </div>
    <footer class="home-tools">
      ${flat('guide', icon('book') + 'How to play', 'text-btn')}
      ${flat('prefs', icon('settings') + 'Settings', 'text-btn')}
      ${save.wins || save.losses ? flat('records', icon('cup') + 'Records', 'text-btn') : ''}
    </footer>
    ${!touch ? '<div class="home-nav">' + label('↑') + label('↓') + ' Move ' + label('Enter') + ' Select</div>' : ''}
  </section>`
}
export function difficulty(n) {
  return flat(
    'level',
    `<span>Difficulty</span><b>${difficulties[n]}</b>${icon('next')}`,
    'difficulty',
    'aria-label="Change difficulty, currently ' + difficulties[n] + '"'
  )
}
export function picker(opts) {
  const { mode, phase, choice, p1, p2, diff, records } = opts
  const player = phase < 2 ? 1 : 2
  const assist = phase % 2 === 1
  const main = player === 1 ? p1 : p2
  const single = mode !== 'local',
    cpu = player === 2 && single
  const id = choice,
    c = cast[id]
  const prompts = [
    'Choose your fighter',
    'Choose your echo',
    cpu ? 'Choose a rival' : 'Choose your fighter',
    cpu ? 'Rival’s echo' : 'Choose your echo',
  ]
  const intro = single ? modes[mode][0] : 'Player ' + player
  const button =
    phase === 0
      ? 'Choose ' + c.name
      : phase === 2
        ? 'Choose ' + c.name
        : mode === 'arcade'
          ? 'Begin arcade'
          : mode === 'lab'
            ? 'Start training'
            : 'Choose echo'
  return `<section class="screen pick" style="--accent:${c.color}">
    <div class="pick-bg"></div><div class="portrait"><img src="${art(id)}" alt=""></div>
    ${embers()}
    <header class="pick-head">${back()}<div>${small(intro)}<h2>${prompts[phase]}</h2></div>
      ${!assist ? flat('guide', icon('book') + 'Moves', 'text-btn') : `<div class="fighter-badge"><img src="${art(main)}" alt="">${cast[main].name}</div>`}
    </header>
    <div class="identity">
      <div class="eyebrow">${c.title}</div>
      <h1>${c.name}</h1>
      <div class="archetype">${assist ? 'Echo' : c.style}<i></i>${assist ? c.assist : c.game}</div>
      <p>${assist ? c.aid : mode === 'arcade' ? c.goal : c.tip}</p>
      ${
        !assist
          ? `<div class="ratings">${[
              ['Speed', c.speed],
              ['Power', c.power],
              ['Reach', c.reach],
            ]
              .map(([key, n]) => `<span>${key}${group(n)}</span>`)
              .join('')}</div>`
          : `<div class="echo-note">Call your echo mid-combo or use it to escape one.</div>`
      }
    </div>
    <div class="roster" aria-label="Roster">${ids
      .map((k) => {
        const locked = assist && k === main
        return flat(
          'pick:' + k,
          `<span><img src="${art(k)}" alt=""></span><em>${locked ? 'Lead' : cast[k].name}</em>${locked ? icon('lock') : records[k]?.length ? icon('cup') : ''}`,
          'tile' + (id === k ? ' selected' : '') + (locked ? ' locked' : ''),
          `aria-label="${cast[k].name}" aria-pressed="${id === k}" ${locked ? 'disabled' : ''}`
        )
      })
      .join('')}</div>
    <footer class="pick-foot">
      <div class="pick-options">${mode === 'arcade' || mode === 'duel' ? difficulty(diff) : flat('random', icon('dice') + 'Random', 'text-btn')}
        ${mode === 'duel' && cpu ? flat('auto', icon('dice') + 'Random rival', 'text-btn') : ''}
        ${mode === 'local' && player === 2 ? `<div class="fighter-badge"><img src="${art(p1)}" alt="">P1 · ${cast[p1].name}</div>` : ''}
      </div>
      ${primary('select', button)}
    </footer>
  </section>`
}
export function venue(opt) {
  const { p1, p2, echo2, mode, diff, stage } = opt
  return `<section class="screen venue">
    <div class="terrain" style="background-image:url('${landscape(stage)}')"></div>
    <header class="pick-head">${back()}<div>${small(modes[mode][0])}<h2>Choose an arena</h2></div>
    ${flat('random', icon('dice') + 'Random', 'text-btn')}</header>
    <div class="venue-label"><div class="eyebrow">${cast[p1].name} &nbsp; vs &nbsp; ${cast[p2].name}</div><h1>${stages[stage].name}</h1></div>
    <div class="venues">${Object.entries(stages)
      .map(([k, v]) =>
        flat(
          'stage:' + k,
          `<span><img src="${landscape(k)}" alt=""></span><em>${v.name}</em>`,
          'tile' + (stage === k ? ' selected' : ''),
          `aria-pressed="${stage === k}"`
        )
      )
      .join('')}</div>
    <footer class="pick-foot">
      <div class="pick-options">${mode === 'duel' ? difficulty(diff) + flat('cpu-echo', `Echo &nbsp; <b>${cast[echo2].name}</b>${icon('next')}`, 'text-btn') : small('Two players')}</div>
      ${primary('fight', 'Fight')}
    </footer>
  </section>`
}

export function arrival(opt, failed = false) {
  const fighter = cast[opt.p1]
  return `<section class="loading arrival">
    <img class="arrival-art" alt="" src="${art(opt.p1)}">
    <div class="arrival-title">
      <span class="eyebrow">${modes[opt.mode][0]} · ${fighter.name}</span>
      <h1>${stages[opt.stage].name}</h1>
    </div>
    ${
      failed
        ? `<p role="alert">The arena couldn’t load.</p>${primary('retry', 'Retry')}`
        : `<div class="arrival-progress" role="progressbar" aria-label="Loading arena" aria-valuenow="0">
      <span>Loading arena</span><b>0%</b><i></i>
    </div>`
    }
    ${flat('home', icon('back') + 'Main menu', 'text-btn')}
  </section>`
}
export function versus(opt, run) {
  const { p1, p2, echo1, echo2, stage } = opt
  const column = (id, echo, side) => `<div class="opponent side-${side}" style="--accent:${cast[id].color}">
    <div class="foe"><img src="${art(id)}" alt=""></div>
    <div class="name"><h1>${cast[id].name}</h1><div class="pairing"><img src="${art(echo)}" alt=""> Echo · ${cast[echo].name}</div></div>
  </div>`
  return `<section class="screen versus">
    ${column(p1, echo1, 1)}${column(p2, echo2, 2)}
    <i class="cleave"></i>
    ${embers()}
    <header class="vs-top">
      <div>${small(run ? 'Arcade &nbsp; / &nbsp; ' + (run.index + 1) + ' of 5' : modes[opt.mode][0])}<strong>${stages[stage].name}</strong></div>
      ${flat('skip', 'Skip', 'back', 'data-default')}
    </header>
    <div class="vs-mark">VS</div>
    <div id="line" role="status"></div>
    <div class="vs-load"></div>
  </section>`
}
function ladder(run, isWin) {
  if (!run) return ''
  const ahead = run.index + Number(isWin)
  const entries = run.ladder.map(({ p2 }, i) => {
    const cleared = i < ahead
    const name = cast[p2].name
    const label = name + (cleared ? ' defeated' : i === ahead ? ' next' : '')
    return `<span class="${cleared ? 'cleared' : i === ahead ? 'next' : ''}" title="${label}">
      <img src="${art(p2)}" alt="${label}">${cleared ? icon('check') : ''}</span>`
  })
  return `<div class="ladder" aria-label="Arcade opponents">${entries.join('')}</div>`
}
export function resultScreen(opt, match, score, run) {
  const i = match.winner
  const isWin = i === 0 || opt.mode === 'local'
  const f = match.fighters[i],
    id = f.id
  const stats = match.stats[opt.mode === 'local' ? i : 0]
  const header = opt.mode === 'local' ? 'Player ' + (i + 1) + ' wins' : isWin ? 'Victory' : 'Defeat'
  const next = run
    ? isWin
      ? run.index >= 4
        ? 'The bell'
        : 'Next · ' + cast[run.ladder[run.index + 1].p2].name
      : 'Retry'
    : 'Rematch'
  return `<section class="screen result" style="--accent:${f.c.color}">
    <div class="pick-bg"></div><div class="portrait"><img src="${art(id)}" alt=""></div>${embers()}
    <div class="outcome ${run ? 'arcade-result' : ''}">
      <div class="eyebrow">${run ? 'Arcade &nbsp; / &nbsp; ' + (run.index + 1) + ' of 5' : modes[opt.mode][0]} &nbsp; · &nbsp; ${match.wins.join(' – ')}</div>
      <h1>${header}</h1>
      <div class="quote"><strong>${f.c.name}</strong> “${f.c.win}”</div>
      <div class="stat-line">${[
        ['Best combo', stats.best + ' hits'],
        ['Damage', stats.damage],
        ['Score', score.toLocaleString('en-US')],
      ]
        .map(([k, v]) => `<div>${small(k)}<b>${v}</b></div>`)
        .join('')}</div>
      ${ladder(run, isWin)}
      ${primary('again', next)}
      <div class="under">${flat('watch', icon('play') + 'Replay', 'text-btn')}${!run ? flat('repick', 'Change fighters', 'text-btn') : !isWin ? flat('level', difficulties[opt.diff] + icon('next'), 'text-btn') : ''}${flat('home', 'Main menu', 'text-btn')}</div>
    </div>
  </section>`
}
export function ending(run, num) {
  const c = cast[run.p1]
  return `<section class="screen ending">
    <div class="terrain" style="background-image:url('${landscape('dusk')}')"></div>
    ${embers()}
    <div class="end-copy">
      ${icon('bell', 'end-bell')}
      <div class="eyebrow">${c.name} &nbsp; · &nbsp; ${run.score.toLocaleString('en-US')} points</div>
      <h1>${num == null ? 'One name' : num === 0 ? 'The toll' : 'The silence'}</h1>
      <p>${num == null ? c.goal : c.ending[num]}</p>
      ${
        num == null
          ? `<p class="cost">${premise}</p><div>${primary('ending:0', 'Ring the bell')}${flat('ending:1', 'Walk away', 'text-btn')}</div>`
          : `<div>${primary('home', 'Main menu')}${flat('records', 'Records', 'text-btn')}</div>`
      }
    </div>
  </section>`
}

export function panel(title, caption, content, cls = '') {
  return `<div class="panel ${cls}"><header> <div>${small(caption)}<h2 id="dialog-title">${title}</h2></div>${iconBtn('close', 'close', 'Close')}</header><div class="panel-body">${content}</div></div>`
}
export const row = (act, title, value = '', attr = '') =>
  flat(act, `<span>${title}</span><span>${value} ${icon('next')}</span>`, 'row', attr)
export function options(state) {
  const p = state.prefs
  const toggle = (name, t) =>
    row(
      'toggle:' + name,
      t,
      `<b class="switch ${p[name] ? 'on' : ''}">${p[name] ? 'On' : 'Off'}</b>`,
      `role="switch" aria-checked="${p[name]}"`
    )
  const slider = (id, text) =>
    `<label class="slider"><span>${text}</span><input type="range" min="0" max="100" value="${p[id]}" data-volume="${id}"><output>${p[id]}</output></label>`
  return panel(
    'Settings',
    'Bloodknell',
    toggle('master', 'Sound') +
      slider('music', 'Music') +
      slider('effects', 'Effects') +
      slider('voices', 'Voices') +
      row('cycle-control', 'On-screen controls', { auto: 'Auto', touch: 'Always', keys: 'Off' }[p.control]) +
      row('bindings', 'Keyboard layout', 'Customize') +
      toggle('assist', 'Step in on touch attacks') +
      toggle('hints', 'Control hints') +
      toggle('shake', 'Screen shake') +
      toggle('motion', 'Reduce motion') +
      toggle('low', 'Battery saver') +
      row('credits', 'Credits') +
      '<p class="subtle">' +
      (state.storage
        ? 'Settings and arcade progress save in this browser.'
        : 'Storage is unavailable. Progress lasts for this tab only.') +
      '</p>'
  )
}
export function bindings(p, index, waiting) {
  const map = keyMap(index, p.custom)
  const body = `<div class="tabs">${['Solo', 'Local P1', 'Local P2'].map((label, i) => flat('layout:' + i, label, i === index ? 'tab selected' : 'tab')).join('')}</div>
  <p class="subtle">${waiting ? 'Press a key. Escape cancels.' : 'Select a binding, then press the new key. Controller buttons follow the standard gamepad layout.'}</p>
  <div class="remaps">${Object.keys(KEY)
    .map((k) =>
      flat(
        'bind:' + k,
        `<span>${buttonNames[k]}</span>${label(waiting === k ? '…' : keyLabel(map[k]))}`,
        'row ' + (waiting === k ? 'waiting' : '')
      )
    )
    .join('')}</div>
  ${row('reset-keys', 'Restore default keys')}`
  return panel('Keyboard', 'Controls', body)
}
export function records(save) {
  const summary = `<div class="stat-line">${[
    ['Wins', save.wins],
    ['Losses', save.losses],
    ['Best combo', save.combo],
    ['Arcade best', save.high],
  ]
    .map(([k, v]) => `<div>${small(k)}<b>${v}</b></div>`)
    .join('')}</div>`
  return panel(
    'Records',
    'Single player',
    summary +
      '<p class="subtle">Win Arcade to reveal each fighter’s two endings.</p>' +
      ids
        .map(
          (id) =>
            `<div class="recrow"><img src="${art(id)}" alt=""><span>${cast[id].name}</span>${['Toll', 'Silence'].map((v, i) => flat('replay:' + id + ':' + i, save.records[id]?.includes(i) ? v : icon('lock'), 'text-btn', save.records[id]?.includes(i) ? '' : 'disabled aria-label="Locked ending"')).join('')}</div>`
        )
        .join('')
  )
}
