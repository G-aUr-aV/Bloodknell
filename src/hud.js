import { cast, stages } from './cast.js'
import { art } from './assets.js'
import { canKnell, ECHO_TIME, BREAK_COST, command } from './moves.js'
import { clamp } from './fight.js'
import { icon, brush } from './icons.js'
import { flat, iconBtn, small, label } from './screens.js'
import { drillMarkup, drills, dummies } from './guide.js'
import { KEY } from './keys.js'

function side(f, local, rounds) {
  const title = f.i ? (local ? 'P2' : 'CPU') : 'P1'
  return `<section class="lifebar player-${f.i}" style="--accent:${f.c.color}" aria-label="${title} ${f.c.name}">
    <div class="badge"><img src="${art(f.id)}" alt=""></div>
    <div class="health">
      <div class="fighter-name"><b>${f.c.name}</b> ${small(title)}
        <div class="round-dots">${Array.from({ length: rounds }, () => '<i></i>').join('')}</div>
      </div>
      <div class="hp-shell">
        <div class="hp-track" role="meter" aria-label="${f.c.name} health" aria-valuemin="0" aria-valuemax="${f.max}" aria-valuenow="${f.hp}"><b class="chip"></b><b class="life"></b></div>
      </div>
      <div class="resources">
        <div class="echo-label"><div class="mini"><img src="${art(f.echo)}" alt=""></div><div class="echo-title">${cast[f.echo].name}<i></i></div></div>
        <div class="bars"><b></b><b></b><b></b></div>
        <div class="powered">${icon('super')} Knell</div>
      </div>
    </div>
    <div class="report" aria-live="polite"><div class="combo"></div><div class="notice"></div></div>
  </section>`
}

function cache(node) {
  const one = (sel) => node.querySelector(sel)
  return {
    root: node,
    life: one('.life'),
    track: one('.hp-track'),
    chip: one('.chip'),
    echo: one('.echo-label'),
    echoBar: one('.echo-title i'),
    bars: [...node.querySelectorAll('.bars b')],
    powered: one('.powered'),
    rounds: [...node.querySelectorAll('.round-dots i')],
    combo: one('.combo'),
    notice: one('.notice'),
    clearN: -1,
    clearC: -1,
    lifeValue: -1,
    energy: -1,
    cd: -1,
    roundScore: -1,
  }
}
const hint = (key, name, control, i = 0) => `<span>${label(control.label(key, i))}${name}</span>`
function movement(ctrl, i) {
  const keys = ['up', 'left', 'down', 'right'].map((k) => ctrl.label(k, i))
  if (keys[0] === 'Up') return label('D-pad')
  return label(keys.every((k) => k.length === 1) ? keys.join('') : keys.join(' '))
}
export class HUD {
  constructor(match, opt, control, run, training) {
    this.match = match
    this.controls = control
    this.opt = opt
    this.training = training
    this.local = opt.mode === 'local'
    this.root = document.getElementById('hud')
    const [a, b] = match.fighters
    const one = (f) => side(f, this.local, match.lab ? 0 : match.target)
    this.root.innerHTML = `<div class="headshade"></div><header class="match-head">
       ${one(a)}${one(b)}
       <div class="round-slot"><div class="clock"><span></span></div>${iconBtn('pause', 'pause', 'Pause', 'pause-btn')}</div>
    </header>
    <div class="banner" aria-live="polite"></div>
    <div class="cinema"></div>
    <div class="rite-prompt"></div>
    <div class="hud-bottom"></div>
    ${match.lab ? '<div class="practice-tools"></div><div class="lesson"></div><div class="inputs"></div>' : ''}
    ${run ? `<div class="chapter-hud">${icon('arcade')} ${run.index + 1} / 5</div>` : ''}`
    this.sides = [...this.root.querySelectorAll('.lifebar')].map(cache)
    this.clock = this.root.querySelector('.clock span')
    this.banner = this.root.querySelector('.banner')
    this.cine = this.root.querySelector('.cinema')
    this.rite = this.root.querySelector('.rite-prompt')
    this.list = this.root.querySelector('.inputs')
    this.history = []
    this.foot()
    if (match.lab) this.train()
    this.render(true)
  }
  foot() {
    const ctrl = this.controls
    let html = ''
    if (ctrl.settings.hints && !ctrl.touch) {
      if (this.local)
        html = [0, 1]
          .map(
            (i) =>
              `<span class="local-hint"><b>P${i + 1}</b> <span class="move-hint">${movement(ctrl, i)}</span>${hint('p', 'Strike', ctrl, i)}${hint('k', 'Kick', ctrl, i)}${hint('s', 'Special', ctrl, i)}${hint('block', 'Guard', ctrl, i)}</span>`
          )
          .join('')
      else
        html =
          `<span>${movement(ctrl, 0)} Move</span>` +
          hint('p', 'Strike', ctrl) +
          hint('k', 'Kick', ctrl) +
          hint('s', 'Special', ctrl) +
          hint('block', 'Guard', ctrl) +
          hint('grab', 'Throw', ctrl) +
          hint('echo', 'Echo', ctrl) +
          hint('super', 'Knell', ctrl)
    }
    if (!ctrl.touch) html += flat('guide', icon('book') + ' Moves', 'hud-moves')
    this.root.querySelector('.hud-bottom').innerHTML = html
    this.touchEcho = document.querySelector('.key-echo')
    this.echoText = this.touchEcho?.querySelector('span')
    this.touchPower = document.querySelector('.key-super')
    this.touchSkill = document.querySelector('.key-s')
  }
  bind(game) {
    this.match = game
    this.banner.replaceChildren()
    this.rite.replaceChildren()
    this.cine.replaceChildren()
    for (const side of this.sides) {
      side.combo.classList.remove('show')
      side.notice.classList.remove('show')
      side.clearN = side.clearC = -1
    }
  }
  train() {
    const t = this.training
    const guided = t.step !== null
    const shortcut =
      !this.controls.touch && !this.controls.padCount && !this.controls.keyTable.KeyV ? label('V') : ''
    const show = (t.demo ? icon('pause') + 'Stop demo' : icon('play') + 'Show me') + shortcut
    this.root.querySelector('.practice-tools').innerHTML =
      flat('dummy', guided ? 'Free sparring' : 'Dummy · ' + dummies[t.dummy], 'hud-moves') +
      (guided && t.step < drills.length
        ? flat('demo', show, 'hud-moves demonstrate')
        : flat('lessons', guided ? 'Restart lessons' : 'Lessons', 'hud-moves')) +
      iconBtn('reset', 'reset', 'Reset positions')
    const lesson = this.root.querySelector('.lesson')
    lesson.innerHTML = guided
      ? drillMarkup(t.step, this.match.fighters[0], this.controls, t.demo, t.reps)
      : ''
    lesson.classList.remove('good')
    lesson.classList.toggle('demo', !!t.demo)
    this.beat = -1
    this.highlight(null)
  }
  highlight(cue) {
    if (this.beat === cue?.beat) return
    this.beat = cue?.beat
    const bits = cue?.bits || 0
    const chord = this.training.step !== 4
    this.root.querySelectorAll('.lesson kbd').forEach((key, i) => {
      key.classList.toggle('cue', (chord ? 0 : Math.min(i, 2)) === this.beat)
    })
    if (this.controls.stick) {
      const stick = this.controls.stick
      stick.classList.toggle('cue-left', !!(bits & KEY.left))
      stick.classList.toggle('cue-down', !!(bits & KEY.down))
      for (const el of document.querySelectorAll('.touch-key')) {
        el.classList.toggle('cue', !!(bits & KEY[el.dataset.key]))
      }
    }
  }
  text(i, s, duration = 57) {
    const ui = this.sides[i]
    ui.notice.textContent = s
    ui.notice.classList.remove('show')
    void ui.notice.offsetHeight
    ui.notice.classList.add('show')
    ui.clearN = this.match.tick + duration
  }
  score(e) {
    if (e.combo < 2 || e.blocking) return
    const ui = this.sides[e.i]
    ui.combo.innerHTML = `<b>${e.combo}</b><div>hits<span>${e.loss} damage</span></div>`
    ui.combo.classList.remove('show')
    void ui.combo.offsetWidth
    ui.combo.classList.add('show')
    ui.clearC = this.match.tick + 82
  }
  big(text, sub = '', style = '') {
    this.banner.innerHTML = `<div class="callout ${style}">${brush()}<strong>${text}</strong>${sub ? small(sub) : ''}</div>`
  }
  event(e) {
    const g = this.match
    const f = g.fighters[e.i]
    switch (e.type) {
      case 'round':
        for (const side of this.sides) {
          side.combo.classList.remove('show')
          side.notice.classList.remove('show')
          side.lifeValue = -1
          side.energy = -1
        }
        this.history = []
        if (this.list) this.list.textContent = ''
        if (!e.skip)
          this.big(
            e.round > 2 ? 'Final round' : 'Round ' + e.round,
            stages[this.opt.stage].name,
            'round-call'
          )
        break
      case 'start':
        this.big('Fight', '', 'fight-call')
        break
      case 'impact':
        this.score(e)
        if (e.perfect) this.text(1 - e.i, 'Perfect guard')
        else if (e.armored) this.text(1 - e.i, 'Armor')
        else if (e.route && !e.blocking) this.text(e.i, f.c.combo)
        else if (e.counter) this.text(e.i, 'Counter')
        else if (e.level === 'throw') this.text(e.i, 'Throw')
        break
      case 'strike':
        this.score(e)
        break
      case 'echo':
        this.text(e.i, cast[e.id].assist)
        break
      case 'break':
        this.text(e.i, 'Combo break')
        break
      case 'tech':
        this.text(e.i, 'Throw escape')
        break
      case 'parry':
        this.text(e.i, 'Reversal')
        break
      case 'notice':
        this.text(e.i, e.message)
        break
      case 'attack':
        if (f.action?.m.special) this.text(e.i, (e.enhanced ? 'Amplified · ' : '') + e.name)
        if (this.list && e.i === 0) {
          this.history.push(command[e.key] || e.name)
          this.list.textContent = this.history.slice(-4).join(' · ')
          if (this.history.length > 6) this.history.shift()
        }
        break
      case 'rite':
        {
          this.banner.replaceChildren()
          const cpu = e.i === 1 && !this.local
          this.rite.innerHTML = `<div class="rite-panel"><span class="eyebrow">Last Rite</span>
          <h2>${f.c.rite}</h2>
          ${cpu ? '' : `<div>${flat('rite', label(this.controls.label('s', e.i)) + ' Finish', 'rite-act')}${flat('spare', label(this.controls.label('block', e.i)) + ' Spare', 'rite-act')}</div>`}
          <div class="countdown"></div></div>`
        }
        break
      case 'cinema':
        this.rite.replaceChildren()
        this.banner.replaceChildren()
        this.cine.innerHTML = `<div class="cutin player-${e.i}" style="--accent:${f.c.color}">
          <div class="cut-portrait" style="background-image:url('${art(f.id)}')"></div>
          <strong>${e.rite ? f.c.rite : f.c.super}</strong></div>`
        break
      case 'outro':
        this.rite.replaceChildren()
        this.cine.replaceChildren()
        {
          const where = e.i < 0 ? '' : f.x < g.fighters[1 - e.i].x ? ' right' : ' left'
          this.big(
            e.i < 0 ? 'Draw' : e.rite ? 'Last Rite' : e.cause === 'Time' ? 'Time up' : 'K.O.',
            e.i !== -1 ? f.c.name + ' wins' : '',
            'knockout' + where
          )
        }
        break
    }
  }
  render(first = false) {
    const g = this.match
    if (this.phase !== g.phase) {
      this.phase = g.phase
      this.root.dataset.phase = g.phase
    }
    const time = g.lab ? '∞' : String(Math.ceil(g.time / 60)).padStart(2, '0')
    if (time !== this.clock.textContent) {
      this.clock.textContent = time
      this.clock.parentNode.classList.toggle('danger', g.time <= 600)
    }
    for (const f of g.fighters) {
      const u = this.sides[f.i]
      if (f.hp !== u.lifeValue || first) {
        const amount = f.hp / f.max
        u.life.style.transform = u.chip.style.transform = 'scaleX(' + amount + ')'
        u.track.setAttribute('aria-valuenow', Math.ceil(f.hp))
        u.lifeValue = f.hp
        u.root.classList.toggle('critical', amount <= 0.3)
      }
      if (g.wins[f.i] !== u.roundScore) {
        u.roundScore = g.wins[f.i]
        u.rounds.forEach((dot, i) => dot.classList.toggle('lit', u.roundScore > i))
      }
      if (f.meter !== u.energy || first) {
        u.bars.forEach((bar, i) => {
          const amount = clamp((f.meter - i * 100) / 100, 0, 1)
          bar.style.setProperty('--full', amount * 100 + '%')
          bar.classList.toggle('full', amount === 1)
        })
        u.energy = f.meter
      }
      if (f.echoCd !== u.cd || first) {
        u.cd = f.echoCd
        u.echo.classList.toggle('empty', !!f.echoCd)
        u.echoBar.style.transform = 'scaleX(' + (1 - u.cd / ECHO_TIME) + ')'
        if (this.touchEcho && !f.i) {
          this.touchEcho.classList.toggle('empty', !!f.echoCd)
        }
      }
      if (!f.i && this.echoText) {
        const canBreak =
          g.phase === 'fight' && !f.down && !f.echoCd && f.meter >= BREAK_COST && !!(f.stun || f.knocked)
        const title = canBreak ? 'Break' : f.echoCd ? Math.ceil(f.echoCd / 60) + 's' : 'Echo'
        if (first || this.echoText.textContent !== title) {
          this.echoText.textContent = title
          this.touchEcho.setAttribute(
            'aria-label',
            canBreak ? 'Break combo' : f.echoCd ? 'Echo ready in ' + title : 'Echo'
          )
          this.touchEcho.classList.toggle('breaker', canBreak)
        }
      }
      const charged = canKnell(f)
      if (charged !== u.charged || first) {
        u.charged = charged
        u.powered.classList.toggle('ready', charged)
        if (!f.i) this.touchPower?.classList.toggle('ready', charged)
      }
      if (u.clearC === g.tick) u.combo.classList.remove('show')
      if (u.clearN === g.tick) u.notice.classList.remove('show')
    }
    if (g.phase === 'fight' && g.elapsed > 35 && this.banner.firstChild) this.banner.replaceChildren()
    if (g.phase !== 'cinema' && this.cine.firstChild) this.cine.replaceChildren()
    if (g.phase === 'rite') this.rite.style.setProperty('--duration', Math.max(0, 1 - g.elapsed / 167))
  }
}
