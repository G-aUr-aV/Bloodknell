import { ids, cast, stages, modes, difficulties } from './cast.js'
import { Controls } from './input.js'
import { KEY, keyMap, bindable } from './keys.js'
import { profile } from './profile.js'
import { Fight, clamp } from './fight.js'
import { Cpu } from './cpu.js'
import { Arena } from './arena.js'
import { Sound } from './audio.js'
import { HUD } from './hud.js'
import { Recording, Playback } from './replay.js'
import { arcade, dialogue, voiceLines, premise } from './story.js'
import { art } from './assets.js'
import { icon } from './icons.js'
import { movesPanel, passed, drills, dummies, demonstration } from './guide.js'
import {
  title,
  picker,
  venue,
  arrival,
  versus,
  resultScreen,
  ending,
  panel,
  options,
  records,
  bindings,
  row,
  primary,
} from './screens.js'

const $ = (selector) => document.querySelector(selector)
const menu = $('#menu'),
  dialog = $('#dialog'),
  battle = $('#battle'),
  app = $('#app')
const save = profile(),
  prefs = save.prefs,
  sound = new Sound(prefs)
let view = 'home',
  active = save.arcade ? 'continue' : 'arcade',
  opt,
  run = null,
  previousRun,
  score = 0
let match = null,
  arena,
  hud,
  bot,
  training,
  clock = 0,
  returnFocus = null,
  waiting = '',
  forceLessons = false
let recording = null,
  playback = null,
  replayHUD = null
let transitions = 0,
  canStart = false,
  requested = false,
  loadPercent = 0,
  dialogStack = [],
  guideIndex = 0,
  guideId,
  guideTab = 0,
  bindingIndex = 0
let versusTimers = [],
  toastTimer = 0
const choose = (xs) => xs[Math.floor(Math.random() * xs.length)]
const next = (xs, x, step = 1) => xs[(xs.indexOf(x) + step + xs.length) % xs.length]
const root = () => (!dialog.hidden ? dialog : menu)
const visible = () => view === 'fight' && dialog.hidden
const controls = new Controls(save, {
  live: visible,
  pause,
  navigate,
  unlock: () => sound.unlock(),
  onControllers: () => {
    refreshControls()
    if (['guide', 'bindings'].includes(topDialog())) redraw()
  },
  guide: () => pause('guide'),
  demo: previewLesson,
  capture,
  reset: () => {
    if (match?.lab) resetLab()
  },
})
function toast(msg) {
  const el = $('#toast')
  el.textContent = msg
  el.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('visible'), 2500)
}
function applySettings() {
  app.classList.toggle('reduced', !!prefs.motion)
  app.classList.toggle('economy', !!prefs.low)
  sound.sync()
}
function wipe() {
  if (prefs.motion) return
  const el = $('#curtain')
  el.classList.remove('wipe')
  void el.offsetWidth
  el.classList.add('wipe')
}
function buttons() {
  return Array.from(root().querySelectorAll('button:not(:disabled),input')).filter(
    (e) => e.offsetWidth && e.offsetHeight
  )
}
function focus(el) {
  if (el && typeof el.focus === 'function') el.focus({ preventScroll: true })
  if (el?.dataset.mode) highlight(el)
}
function show(name, html, animate = true) {
  if (animate) wipe()
  view = name
  menu.hidden = false
  menu.innerHTML = html
  const canFocus = window.top === window || navigator.userActivation?.hasBeenActive || name !== 'home'
  if (canFocus && (controls.kind === 'keys' || controls.kind === 'pad'))
    focus(menu.querySelector('[data-default]'))
}
function highlight(el) {
  if (!el?.dataset.mode) return
  active = el.dataset.mode
  menu.querySelectorAll('.mode').forEach((b) => b.classList.toggle('current', el === b))
  const tip = menu.querySelector('.mode-tip')
  if (tip) tip.textContent = el.dataset.tip
}
function stopTimers() {
  versusTimers.forEach(clearTimeout)
  versusTimers = []
  sound.silence()
}
function resetUI() {
  stopTimers()
  transitions++
  dialogStack = []
  dialog.hidden = true
  dialog.innerHTML = ''
  menu.inert = false
  battle.inert = false
  waiting = ''
  sound.paused = false
  sound.sync()
  battle.hidden = true
  controls.clear()
  battle.classList.remove('watching')
  playback = null
  replayHUD = null
  $('#hud').replaceChildren()
  $('#touch').replaceChildren()
  controls.stick = null
  if (arena) {
    arena.paused = false
    arena.stop()
  }
}
function home(animate = true) {
  resetUI()
  controls.layout(false)
  run = null
  match = null
  opt = null
  forceLessons = false
  if (active === 'continue' && !save.arcade) active = 'arcade'
  if (save.arcade && active === 'arcade') active = 'continue'
  sound.playMusic('menu')
  show('home', title(save, active, controls.touch), animate)
}
function setup(mode, id = save.last) {
  resetUI()
  match = null
  run = null
  controls.layout(mode === 'local')
  const p1 = id
  const p2 = save.rival === id ? next(ids, id) : save.rival
  const echo1 = save.partner === p1 ? next(ids, p1) : save.partner
  opt = {
    mode,
    phase: 0,
    p1,
    p2,
    echo1,
    echo2: ids.find((id) => ![p1, p2, echo1].includes(id)),
    diff: prefs.difficulty,
    stage: save.stage,
    choice: id,
    records: save.records,
  }
  sound.playMusic('menu')
  sound.say('choose')
  showPick()
}
const pickKey = ['p1', 'echo1', 'p2', 'echo2']
function showPick(animate = true) {
  if (opt.phase === 4) show('arena', venue(opt), animate)
  else show('pick', picker(opt), animate)
}
function setPhase(n) {
  opt.phase = n
  if (n < 4) {
    opt.choice = opt[pickKey[n]]
    if (n % 2 === 1 && opt.choice === opt[pickKey[n - 1]]) opt.choice = next(ids, opt.choice)
  }
  showPick()
}
function possible() {
  return ids.filter((id) => opt.phase % 2 === 0 || opt[pickKey[opt.phase - 1]] !== id)
}
function setChoice(id) {
  if (!possible().includes(id) || id === opt.choice) return
  opt.choice = id
  sound.hit('tap', 0.39, 1.17)
  showPick(false)
}
function level() {
  opt.diff = (opt.diff + 1) % 4
  prefs.difficulty = opt.diff
  save.write()
  if (view === 'result') {
    if (run) {
      run.difficulty = opt.diff
      save.arcade = run
      save.write()
    }
    show('result', resultScreen(opt, match, score, previousRun), false)
  } else showPick(false)
}
function select() {
  if (opt.phase === 4) {
    start()
    return
  }
  opt[pickKey[opt.phase]] = opt.choice
  const phase = opt.phase
  if (phase === 0) {
    save.last = opt.p1
    sound.say(opt.p1)
    if (opt.echo1 === opt.p1) opt.echo1 = next(ids, opt.p1)
    setPhase(1)
    return
  }
  if (phase === 1 && [opt.p1, opt.echo1].includes(opt.p2)) {
    opt.p2 = ids.find((k) => ![opt.p1, opt.echo1].includes(k))
  }
  if (phase === 2) {
    sound.say(opt.p2)
    if ([opt.p1, opt.p2, opt.echo1].includes(opt.echo2)) {
      opt.echo2 = ids.find((k) => ![opt.p1, opt.p2, opt.echo1].includes(k))
    }
    if (opt.mode === 'duel') {
      setPhase(4)
    } else setPhase(3)
    return
  }
  save.partner = opt.echo1
  save.write()
  if (opt.mode === 'arcade') {
    if (save.arcade) {
      openDialog('replace')
      return
    }
    newRun()
  } else if (opt.mode === 'lab') {
    opt.p2 = ids.find((id) => ![opt.p1, opt.echo1].includes(id))
    opt.echo2 = ids.find((id) => ![opt.p1, opt.echo1, opt.p2].includes(id))
    opt.stage = cast[opt.p1].stage
    start(true)
  } else setPhase(phase + 1)
}
function newRun() {
  run = arcade(opt.p1, opt.echo1, opt.diff)
  save.arcade = run
  save.write()
  nextFight()
  if (!save.storage) toast('Arcade progress lasts until you close this tab.')
}
function nextFight() {
  opt = { mode: 'arcade', p1: run.p1, echo1: run.echo1, diff: run.difficulty, ...run.ladder[run.index] }
  if (run.complete) showEnding()
  else start()
}
function start(skip = false) {
  resetUI()
  const token = transitions
  const local = opt.mode === 'local',
    lab = opt.mode === 'lab'
  if (!run && !lab) {
    save.stage = opt.stage
    save.rival = opt.p2
    save.write()
  }
  controls.layout(local)
  guideId = opt.p1
  guideIndex = 0
  training = { step: lab && (!save.trained || forceLessons) ? 0 : null, dummy: 0, transition: 0, ticks: 0 }
  if (lab && opt.practiceCombo) {
    training.step = 4
    training.reps = 0
    training.autoDemo = true
    opt.practiceCombo = false
  }
  forceLessons = false
  match = new Fight({ ...opt, lab, autoStep: [controls.touch && prefs.assist, false] })
  if (prefs.master) for (const id of new Set([...match.ids, ...match.echoes])) sound.load(id + 'Skill')
  recording = lab ? null : new Recording(match)
  const adjustment = run && opt.diff > 0 ? (run.index - 2) * 0.21 : 0
  bot = new Cpu(1, clamp(opt.diff + adjustment, 0, 3))
  battle.hidden = false
  battle.classList.toggle('mobile', controls.touch)
  clock = 0
  canStart = false
  requested = skip
  loadPercent = 0
  if (!arena) arena = new Arena($('#phaser'), advance, prefs)
  arena.local = local
  arena.touch = controls.touch
  arena.paused = true
  if (skip) show('versus', arrival(opt))
  else {
    show('versus', versus(opt, run))
    sound.hit('gust', 0.9, 0.97)
    const lines = dialogue(opt.p1, opt.p2)
    for (const k of lines) sound.load(k)
    const speak = (k, i) => {
      if (token !== transitions || !$('#line') || requested) return
      const [id, text] = voiceLines[k]
      const left = id === opt.p1 && (opt.p1 !== opt.p2 || i === 0)
      $('#line').innerHTML =
        `<span class="line-in" style="--accent:${cast[id].color}"><b>${cast[id].name}</b> ${text}</span>`
      menu
        .querySelectorAll('.opponent')
        .forEach((el, j) => el.classList.toggle('speaking', j === (left ? 0 : 1)))
      sound.say(k)
    }
    let later = 300
    if (run && run.index === 0) {
      $('#line').innerHTML = `<span class="line-in premise">${premise}</span>`
      sound.say('bargain', 0.14)
      later = __VOICE_MS__.bargain + 500
    }
    lines.forEach((k, i) => {
      versusTimers.push(setTimeout(() => speak(k, i), later))
      later += Math.max(1650, __VOICE_MS__[k] + 260, voiceLines[k][1].length * 49 + 270)
    })
    versusTimers.push(
      setTimeout(() => {
        if (token === transitions) enter()
      }, later + 125)
    )
    $('.vs-load').style.setProperty('--speed', later + 'ms')
  }
  sound.playMusic(['summit', 'garden', 'tide'].includes(opt.stage) ? 'pass' : 'drums')
  loadArena(token)
}
function progress(percent) {
  loadPercent = percent
  const bar = $('.arrival-progress')
  if (!bar) return
  bar.setAttribute('aria-valuenow', percent)
  bar.querySelector('b').textContent = percent + '%'
  bar.style.setProperty('--fraction', percent / 100)
}
function loadArena(token) {
  arena
    .load(match, opt.stage, (count, total) => {
      if (transitions === token) progress(Math.floor((100 * count) / total))
    })
    .then(() => {
      if (transitions !== token) return
      canStart = true
      if (requested) enter()
    })
    .catch((err) => {
      if (transitions !== token) return
      console.warn(err)
      stopTimers()
      show('error', arrival(opt, true))
    })
}
function enter() {
  if (view !== 'versus') return
  if (!canStart) {
    if (requested) return
    requested = true
    stopTimers()
    $('#line').textContent = 'Loading arena…'
    // Keep the portraits in place on fast connections. A slow connection
    // gets the same measured progress and exit path as Training.
    versusTimers.push(
      setTimeout(() => {
        show('versus', arrival(opt), false)
        progress(loadPercent)
      }, 650)
    )
    return
  }
  stopTimers()
  controls.clear()
  controls.mount($('#touch'), art(opt.echo1))
  hud = new HUD(match, opt, controls, run, training)
  if (match.lab) resetLab(!!training.autoDemo)
  arena.paused = false
  view = 'fight'
  menu.innerHTML = ''
  menu.hidden = true
  arena.scene.resize()
  wipe()
  events()
  if (document.hidden) pause()
}
function previewLesson() {
  if (!match?.lab || training.step === null || training.step >= drills.length) return false
  resetLab(!training.demo)
  if (!dialog.hidden) resume()
  return true
}
function resetLab(demo = false, takeOver = false) {
  training.demo = demo
  training.transition = 0
  training.ticks = 0
  training.idle = 0
  const step = training.step
  if (step !== null) training.dummy = step === 1 ? 1 : step === 2 ? 2 : step === 3 ? 3 : 0
  match.practiceReset()
  bot = new Cpu(1, opt.diff)
  if (!takeOver) controls.clear()
  hud.train()
  events()
  hud.render(true)
  if (arena?.scene) arena.scene.invalidate = true
}
function dummy() {
  const { dummy } = training
  const t = ++training.ticks
  if (dummy === 1) return KEY.block
  if (dummy === 2) return KEY.block | KEY.down
  if (dummy === 3) {
    const [p, b] = match.fighters
    if (Math.abs(p.x - b.x) > 171) return b.x > p.x ? KEY.left : KEY.right
    return t % 48 === 19 ? KEY.p : 0
  }
  return dummy === 4 ? bot.input(match) : 0
}
// Return to a useful distance after a failed drill. Never snap the fighters
// away from a hit, an approaching projectile, or a player who is moving.
function coach(input) {
  if (training.step === null || training.step >= drills.length) return
  if (training.demo) {
    if ((training.transition && match.tick >= training.transition) || training.ticks > 205) {
      resetLab()
      hud.text(0, 'Your turn', 75)
    }
    return
  }
  if (training.transition) {
    if (match.tick >= training.transition) {
      if (training.reps != null) training.reps++
      else if (++training.step === drills.length) {
        save.trained = true
        save.write()
      }
      resetLab()
    }
    return
  }
  const [p, b] = match.fighters
  if (
    input ||
    match.phase !== 'fight' ||
    match.freeze ||
    match.ghosts.length ||
    match.shots.length ||
    match.fighters.some((f) => f.action || f.stun || f.down || f.knocked || f.y || f.dash)
  ) {
    training.idle = 0
    return
  }
  if (++training.idle >= 63 && (b.x - p.x > 195 || b.x < p.x || p.echoCd || p.hp < p.max || b.hp < b.max)) {
    resetLab()
  }
}
function events() {
  for (const e of match.drain()) {
    arena.event(e)
    sound.on(e, match)
    hud.event(e)
    if (e.type === 'impact' && !training?.demo) controls.rumble(1 - e.i, e.heavy)
    if (match.lab && !training.transition && passed(e, training.step)) {
      if (training.demo) {
        training.transition = match.tick + (training.step === 6 ? 104 : 34)
        continue
      }
      training.transition = match.tick + (training.step === 6 ? 104 : 45)
      sound.hit('select', 0.6, 1.2)
      $('.lesson').classList.add('good')
      hud.text(0, 'Complete')
    }
    if (e.type === 'result') {
      finish()
      return
    }
  }
}
function advance(dt) {
  if (view === 'watch') {
    playRecording(dt)
    return
  }
  if (!visible() || !match) return
  clock += Math.min(100, dt) * (training.demo && match.phase === 'fight' ? 0.5 : 1)
  for (let n = 0; clock >= 1000 / 60 && n < 6 && visible(); n++) {
    clock -= 1000 / 60
    const inputs = controls.sample()
    // A live input takes over instantly. A watched demo never advances the
    // lesson, writes a record or counts toward training completion.
    if (training.demo && inputs[0]) resetLab(false, true)
    if (opt.mode !== 'local') inputs[1] = match.lab ? dummy() : bot.input(match)
    if (training.demo) {
      const cue = demonstration(training.step, match.fighters[0].c, training.ticks)
      inputs[0] = cue?.bits || 0
      hud.highlight(cue)
    }
    recording?.push(inputs, match)
    match.step(inputs)
    arena.tick()
    events()
    if (!visible()) return
    if (match.lab) coach(inputs[0])
    hud.render()
  }
}
// A replay owns a new simulation and a new HUD. Never emit normal result
// callbacks during playback, or a replay could award the same victory twice.
async function watch() {
  if (!recording || view !== 'result') return
  const token = ++transitions
  const movie = (playback = new Playback(recording))
  battle.hidden = false
  battle.classList.add('watching')
  battle.classList.remove('mobile')
  arena.touch = false
  arena.paused = true
  sound.silence()
  view = 'preparing'
  try {
    await arena.load(movie.game, opt.stage)
  } catch {
    if (token === transitions) {
      returnResult()
      toast('Could not load replay.')
    }
    return
  }
  if (token !== transitions) return
  sound.playMusic(['summit', 'garden', 'tide'].includes(opt.stage) ? 'pass' : 'drums')
  menu.hidden = true
  menu.replaceChildren()
  replayHUD = new HUD(movie.game, opt, controls, null, training)
  movie.mount($('#hud .hud-bottom'))
  view = 'watch'
  clock = 0
  arena.paused = false
  seek(movie.clipStart)
  wipe()
}
function returnResult() {
  resetUI()
  sound.playMusic('menu')
  show('result', resultScreen(opt, match, score, previousRun))
}
function playRecording(dt) {
  if (!playback?.playing) return
  const g = playback.game
  clock += Math.min(dt, 100) * playback.rate
  for (let n = 0; clock >= 1000 / 60 && n < 12; n++) {
    clock -= 1000 / 60
    if (!recording.apply(g)) {
      playback.toggle(false)
      break
    }
    arena.tick()
    for (const e of g.drain()) {
      arena.event(e)
      if (playback.rate === 1) sound.on(e, g)
      else if (['impact', 'strike', 'slam', 'swing', 'echo', 'parry'].includes(e.type)) sound.on(e, g)
      replayHUD.event(e)
    }
    replayHUD.render()
  }
  playback.update()
}
function seek(t) {
  const target = clamp(Math.floor(t), 0, recording.length)
  sound.silence()
  clock = 0
  // Render the recent hits as well, so scrubbing into the middle of a combo
  // restores the current counter and particle trajectories.
  playback.jump(Math.max(0, target - 170))
  const g = playback.game
  arena.rewind(g)
  replayHUD.bind(g)
  if (!g.tick) for (const e of g.drain()) replayHUD.event(e)
  while (g.tick < target && recording.apply(g)) {
    arena.tick()
    for (const e of g.drain()) {
      arena.event(e)
      replayHUD.event(e)
    }
    replayHUD.render()
  }
  replayHUD.render(true)
  playback.update()
  arena.scene.center = (g.fighters[0].x + g.fighters[1].x) / 2
  arena.scene.invalidate = true
}
function togglePlayback() {
  const done = playback.game.tick >= recording.length
  if (done) seek(0)
  playback.toggle(done || !playback.playing)
  if (!playback.playing) sound.silence()
}
function finish() {
  const won = match.winner === 0
  const index = opt.mode === 'local' ? match.winner : 0
  const s = match.stats[index]
  score = Math.round(
    (s.damage * 10 +
      s.best * 320 +
      s.perfects * 400 +
      match.wins[index] * 1500 +
      (index === match.winner ? match.time * 3 + (match.rites ? 1200 : 0) : 0)) *
      (opt.mode === 'local' ? 1 : 1 + 0.16 * opt.diff)
  )
  if (opt.mode !== 'local') {
    if (won) save.wins++
    else save.losses++
    save.combo = Math.max(save.combo, s.best)
  }
  previousRun = run ? { ...run } : null
  if (run && won) {
    run.score += score
    run.best = Math.max(run.best, s.best)
    if (run.index === 4) {
      run.complete = true
      save.high = Math.max(save.high, run.score)
    } else run.index++
    save.arcade = run
  }
  save.write()
  resetUI()
  sound.playMusic('menu')
  show('result', resultScreen(opt, match, score, previousRun))
  sound.say(match.fighters[match.winner].id + 'Win', 0.16)
}
function showEnding(number = null) {
  show('ending', ending(run, number))
  sound.playMusic('menu')
  sound.hit('gong', number === 0 ? 0.85 : 0.4, 0.88)
  if (number === null) {
    sound.say('chooseEnd', 0.24)
    return
  }
  sound.silence()
  const entries = save.records[run.p1] ?? []
  save.records[run.p1] = [...new Set([...entries, number])]
  save.arcade = null
  save.write()
}
function goBack() {
  if (!dialog.hidden) {
    closeDialog()
    return
  }
  if (view === 'pick' || view === 'arena') {
    if (opt.phase === 0) home()
    else setPhase(opt.mode === 'duel' && opt.phase === 4 ? 2 : opt.phase - 1)
  } else if (view === 'versus') {
    if (requested) home()
    else enter()
  } else if (view === 'fight') pause()
  else if (view !== 'home') home()
}
function pause(panelName) {
  if (!visible()) return
  controls.clear()
  arena.paused = true
  clock = 0
  sound.silence()
  sound.paused = true
  sound.sync()
  openDialog('pause')
  if (panelName === 'guide') {
    guideTab = 2
    guideId = opt.p1
    guideIndex = 0
    openDialog('guide')
  }
}
function resume() {
  dialogStack = []
  dialog.hidden = true
  dialog.innerHTML = ''
  menu.inert = battle.inert = false
  controls.clear()
  arena.paused = false
  clock = 0
  sound.paused = false
  sound.sync()
  if (match.phase === 'intro') sound.say(match.round === 1 ? 'one' : match.round === 2 ? 'two' : 'final')
  $('#app').focus({ preventScroll: true })
}

// A single focus boundary covers a stack of short panels. Closing the guide or
// the bindings editor restores both the original row and its scroll position.
let replayId = null,
  replayNum = 0
const topDialog = () => dialogStack.at(-1)?.name
function openDialog(name) {
  if (dialog.hidden) {
    returnFocus = document.activeElement
    menu.inert = true
    battle.inert = true
  } else remember()
  dialogStack.push({ name, scroll: 0, focus: null })
  dialog.hidden = false
  drawDialog()
}
function remember() {
  const entry = dialogStack.at(-1)
  if (!entry) return
  entry.scroll = dialog.querySelector('.panel-body')?.scrollTop || 0
  entry.focus = document.activeElement?.dataset.act
}
function redraw(reset = false) {
  remember()
  if (reset) dialogStack.at(-1).scroll = 0
  drawDialog()
}
function closeDialog() {
  if (waiting) {
    waiting = ''
    redraw()
    return
  }
  if (topDialog() === 'pause') {
    resume()
    return
  }
  dialogStack.pop()
  if (dialogStack.length) {
    drawDialog()
    return
  }
  dialog.hidden = true
  dialog.replaceChildren()
  menu.inert = battle.inert = false
  if (returnFocus?.isConnected) focus(returnFocus)
}
function drawDialog() {
  const entry = dialogStack.at(-1)
  const id = entry.name
  let screen
  if (id === 'pause') {
    screen = panel(
      'Paused',
      modes[opt.mode][0],
      primary('resume', 'Resume') +
        row('guide', 'Move list', cast[opt.p1].name) +
        (match.lab
          ? row(
              'practice',
              'Training options',
              training.step === null
                ? dummies[training.dummy]
                : training.reps != null
                  ? cast[opt.p1].combo
                  : 'Lessons'
            )
          : '') +
        row('prefs', 'Settings') +
        (match.lab ? row('reset', 'Reset positions') : row('restart', 'Restart fight')) +
        (!run ? row('repick', 'Change fighters') : '') +
        row('home', 'Main menu', run && save.storage ? 'Progress saved' : ''),
      'pause-panel'
    )
  } else if (id === 'practice') {
    screen = panel(
      'Training',
      'Sparring options',
      (training.step !== null && training.step < drills.length
        ? row('demo', training.demo ? 'Stop demo' : 'Show me', 'Current lesson')
        : '') +
        (training.reps == null ? row('combo', 'Practice combo', cast[opt.p1].combo) : '') +
        row('lessons', 'Guided lessons', 'Start over') +
        row('free', 'Free sparring', 'Refill health') +
        row('dummy', 'Training partner', dummies[training.dummy]) +
        row('power', 'Infinite meter', match.labPower ? 'On' : 'Off') +
        row('opponent', 'Opponent', cast[opt.p2].name) +
        row('train-stage', 'Arena', stages[opt.stage].name) +
        row('level', 'Sparring difficulty', difficulties[opt.diff]) +
        primary('resume', 'Resume')
    )
  } else if (id === 'guide') {
    screen = movesPanel(guideId, controls, guideTab, guideIndex, view === 'fight')
  } else if (id === 'prefs') screen = options(save)
  else if (id === 'bindings') screen = bindings(prefs, bindingIndex, waiting)
  else if (id === 'records') screen = records(save)
  else if (id === 'replay') {
    const f = cast[replayId]
    screen = panel(
      replayNum === 0 ? 'The toll' : 'The silence',
      f.name,
      `<div class="rec-art"><img src="${art(replayId)}" alt=""></div><p class="prose">${f.ending[replayNum]}</p>${row('close', 'Back to records')}`
    )
  } else if (id === 'replace')
    screen = panel(
      'New arcade',
      'Replace your run?',
      `<p>You have a saved run as ${cast[save.arcade.p1].name}, fight ${save.arcade.index + 1} of 5. Starting again will replace that run. Your records will stay.</p>` +
        primary('close', 'Keep save') +
        row('new', 'Start new run')
    )
  else if (id === 'leave')
    screen = panel(
      'Leave fight?',
      modes[opt.mode][0],
      `<p>${run ? 'You can resume this fight from the beginning in Arcade.' : 'The current match will end.'}</p>` +
        primary('close', 'Stay') +
        row('leave', 'Main menu')
    )
  else if (id === 'local-info')
    screen = panel(
      'Two players',
      'Local versus',
      '<p>Use touch for Player 1 and connect a controller for Player 2. A shared keyboard or two controllers also work. To play solo, choose Quick fight.</p>' +
        primary('mode:duel', 'Quick fight') +
        row('local-ready', 'Play local versus')
    )
  else if (id === 'credits')
    screen = panel(
      'Credits',
      'Bloodknell',
      '<div class="credit">' +
        icon('bell') +
        '<h3>The drowned city of Orra</h3><p>An original fighting game made with Codex. Character art, environments and hand-lettered logo created with OpenAI image generation.</p>' +
        '<h3>Sound</h3><p>Original synthesized score and effects. Dialogue and announcer performed by synthetic voices using Kokoro.</p>' +
        '<h3>Built with</h3><p>Phaser 3 · Barlow and Barlow Condensed by Jeremy Tribby · Cinzel by Natanael Gama.</p>' +
        '<p class="subtle">Bloodknell · Edition 1.0</p></div>'
    )
  dialog.innerHTML = screen
  const target = buttons().find((b) => entry.focus && b.dataset.act === entry.focus)
  const body = dialog.querySelector('.panel-body')
  focus(
    target ||
      body.querySelector('[data-default]:first-child') ||
      body.querySelector('.selected') ||
      body.querySelector('button:not([disabled])') ||
      dialog.querySelector('button')
  )
  body.scrollTop = entry.scroll
}
function capture(e) {
  if (!waiting) return false
  e.preventDefault()
  if (e.repeat) return true
  if (e.code === 'Escape') {
    waiting = ''
    redraw()
    return true
  }
  if (!bindable(e.code)) {
    toast('That key is reserved. Choose another key.')
    return true
  }
  const assigned = keyMap(bindingIndex, prefs.custom)
  if (bindingIndex && Object.values(keyMap(3 - bindingIndex, prefs.custom)).includes(e.code)) {
    toast('That key belongs to Player ' + (3 - bindingIndex) + '.')
    return true
  }
  const existing = Object.keys(assigned).find((k) => assigned[k] === e.code)
  if (existing) assigned[existing] = assigned[waiting]
  assigned[waiting] = e.code
  prefs.custom[bindingIndex] = Object.values(assigned)
  waiting = ''
  updateSettings()
  redraw()
  return true
}
function updateSettings() {
  save.write()
  applySettings()
  sound.unlock()
  refreshControls()
}
function refreshControls() {
  controls.layout(opt?.mode === 'local')
  if (view !== 'fight') return
  const touch = controls.touch
  battle.classList.toggle('mobile', touch)
  arena.touch = touch
  match.autoStep[0] = touch && prefs.assist
  controls.mount($('#touch'), art(opt.echo1))
  arena.scene.resize()
  hud.foot()
  hud.render(true)
  if (match.lab) hud.train()
}
function syncTools() {
  const soundBtn = $('.main-menu .sound')
  if (soundBtn) {
    const tip = prefs.master ? 'Mute' : 'Enable sound'
    soundBtn.title = tip
    soundBtn.setAttribute('aria-label', tip)
    soundBtn.innerHTML = icon(prefs.master ? 'sound' : 'mute')
  }
  const full = $('.quick-tools .full')
  if (full) {
    const active = !!(document.fullscreenElement || document.webkitFullscreenElement)
    full.innerHTML = icon(active ? 'compress' : 'expand')
    full.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Fullscreen')
  }
}
async function fullscreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    } else {
      const node = document.documentElement
      await (node.requestFullscreen || node.webkitRequestFullscreen).call(node)
    }
  } catch {
    toast('Fullscreen is unavailable here.')
  }
  syncTools()
}
function labAction(what) {
  const inDialog = !dialog.hidden
  if (what === 'combo') {
    training.step = 4
    training.reps = 0
    resetLab(true)
    if (inDialog) resume()
    return
  }
  if (what === 'lessons') {
    training.step = 0
    match.labPower = true
  }
  if (what === 'free') {
    training.step = null
    training.dummy = 0
  }
  if (what === 'power') {
    match.labPower = !match.labPower
    training.step = null
  }
  if (what === 'dummy') {
    if (training.step === null || inDialog) training.dummy = (training.dummy + 1) % dummies.length
    else training.dummy = 0
    training.step = null
  }
  if (what === 'level') {
    opt.diff = (opt.diff + 1) % 4
    bot = new Cpu(1, opt.diff)
  }
  if (training.step !== 4) training.reps = null
  if (what === 'opponent' || what === 'train-stage') {
    if (what === 'opponent') opt.p2 = next(ids, opt.p2)
    else opt.stage = next(Object.keys(stages), opt.stage)
    opt.echo2 = ids.find((id) => ![opt.p1, opt.p2, opt.echo1].includes(id))
    const old = training,
      oldPower = match.labPower
    start(true)
    training.step = old.step
    training.dummy = old.dummy
    training.reps = old.reps
    match.labPower = oldPower
    return
  }
  resetLab()
  if (!inDialog) return
  if (['dummy', 'power', 'level'].includes(what)) redraw()
  else resume()
}
function act(input) {
  if (!input) return
  const [action, arg, n] = input.split(':')
  if (waiting && action !== 'bind') waiting = ''
  if (!['sound', 'pick', 'stage', 'skip', 'rite', 'spare'].includes(action))
    sound.hit(
      action === 'select' || action === 'fight' ? 'lock' : 'select',
      0.51,
      action === 'close' || action === 'back' ? 0.78 : 1
    )
  switch (action) {
    case 'sound':
      prefs.master = !prefs.master
      updateSettings()
      syncTools()
      if (prefs.master) sound.hit()
      break
    case 'full':
      fullscreen()
      break
    case 'mode':
      active = arg
      if (arg === 'continue') {
        run = save.arcade
        nextFight()
      } else if (arg === 'local' && controls.touch && !controls.padCount) openDialog('local-info')
      else setup(arg)
      break
    case 'local-ready':
      setup('local')
      break
    case 'pick':
      setChoice(arg)
      break
    case 'stage':
      if (arg !== opt.stage) {
        sound.hit('tap', 0.41)
        opt.stage = arg
        showPick(false)
      }
      break
    case 'select':
      select()
      break
    case 'level':
      if (view === 'fight') labAction('level')
      else level()
      break
    case 'auto':
    case 'random':
      if (view === 'arena') act('stage:' + choose(Object.keys(stages).filter((x) => x !== opt.stage)))
      else
        setChoice(choose(possible().filter((x) => x !== opt.choice && (action !== 'auto' || x !== opt.p1))))
      break
    case 'cpu-echo':
      opt.echo2 = next(
        ids.filter((id) => id !== opt.p2),
        opt.echo2
      )
      showPick(false)
      break
    case 'fight':
      start()
      break
    case 'retry':
      requested = true
      show('versus', arrival(opt), false)
      loadArena(++transitions)
      break
    case 'skip':
      enter()
      break
    case 'demo':
      previewLesson()
      break
    case 'back':
      goBack()
      break
    case 'pause':
      pause()
      break
    case 'resume':
      resume()
      break
    case 'restart':
      start(true)
      break
    case 'rite':
    case 'spare':
      if (visible() && match.phase === 'rite' && (match.winner === 0 || controls.local))
        controls.sticky[match.winner] |= action === 'rite' ? KEY.s : KEY.block
      break
    case 'reset':
    case 'combo':
    case 'lessons':
    case 'dummy':
    case 'free':
    case 'power':
    case 'opponent':
    case 'train-stage':
      if (match?.lab) labAction(action)
      break
    case 'new':
      newRun()
      break
    case 'again':
      if (run) nextFight()
      else start(true)
      break
    case 'repick':
      setup(opt.mode, opt.p1)
      break
    case 'ending':
      showEnding(Number(arg))
      break
    case 'replay':
      replayId = arg
      replayNum = Number(n)
      openDialog('replay')
      break
    case 'watch':
      watch()
      break
    case 'replay-back':
      returnResult()
      break
    case 'replay-toggle':
      togglePlayback()
      break
    case 'replay-speed':
      playback.speed()
      break
    case 'replay-zero':
      seek(0)
      playback.toggle(true)
      break
    case 'home':
      if (view === 'fight' && !match?.lab) {
        openDialog('leave')
        break
      }
      home()
      break
    case 'leave':
      home()
      break
    case 'guide':
      if (visible()) {
        pause('guide')
        break
      }
      guideIndex = 0
      guideId = view === 'pick' ? opt.choice : view === 'fight' ? opt.p1 : save.last
      guideTab = view === 'home' ? 0 : 2
      openDialog('guide')
      break
    case 'guide-adjust':
      guideId = next(ids, guideId, Number(arg))
      redraw()
      break
    case 'player':
      guideIndex = Number(arg)
      guideId = guideIndex ? opt?.p2 : opt?.p1
      redraw()
      break
    case 'tab':
      guideTab = Number(arg)
      redraw(true)
      break
    case 'train':
      setup('lab', arg)
      forceLessons = true
      opt.practiceCombo = n === 'combo'
      opt.p1 = arg
      setPhase(1)
      break
    case 'prefs':
    case 'credits':
    case 'records':
    case 'practice':
      openDialog(action)
      break
    case 'bindings':
      bindingIndex = controls.local ? 1 : 0
      openDialog(action)
      break
    case 'bind':
      waiting = waiting === arg ? '' : arg
      redraw()
      break
    case 'layout':
      bindingIndex = Number(arg)
      waiting = ''
      redraw(true)
      break
    case 'reset-keys':
      prefs.custom = []
      updateSettings()
      redraw()
      toast('Default keys restored')
      break
    case 'toggle':
      prefs[arg] = !prefs[arg]
      updateSettings()
      redraw()
      syncTools()
      break
    case 'cycle-control':
      prefs.control = next(['auto', 'touch', 'keys'], prefs.control)
      updateSettings()
      redraw()
      break
    case 'close':
      closeDialog()
      break
  }
}

function navigate(code, e) {
  if (view === 'preparing') {
    if (code === 'Escape') returnResult()
    return
  }
  if (view === 'watch') {
    if (code === 'Tab') return
    if (
      ![
        'Escape',
        'Backspace',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Space',
        'Enter',
        'KeyP',
      ].includes(code)
    )
      return
    e.preventDefault()
    if (code === 'Escape' || code === 'Backspace') returnResult()
    else if (code === 'ArrowLeft' || code === 'ArrowRight')
      seek(playback.game.tick + (code === 'ArrowRight' ? 300 : -300))
    else if (!e.repeat) {
      if (code === 'ArrowDown' || code === 'ArrowUp') playback.speed(code === 'ArrowUp' ? 1 : -1)
      else if (code === 'Enter' && document.activeElement?.matches('.playback button:focus-visible'))
        document.activeElement.click()
      else togglePlayback()
    }
    return
  }
  const modal = !dialog.hidden
  const target = document.activeElement
  const input = target?.tagName === 'INPUT'
  if (code === 'KeyM' && topDialog() === 'guide') {
    e.preventDefault()
    if (!e.repeat) {
      if (view === 'fight') resume()
      else closeDialog()
    }
    return
  }
  if (code === 'Escape' || code === 'Backspace' || (code === 'KeyP' && view === 'fight')) {
    e.preventDefault()
    if (!e.repeat) {
      sound.hit('select', 0.3, 0.75)
      goBack()
    }
    return
  }
  if (code === 'Tab' && modal) {
    e.preventDefault()
    moveFocus(e.shiftKey ? -1 : 1)
    return
  }
  if (!modal && code === 'KeyM' && ['pick', 'home'].includes(view)) {
    e.preventDefault()
    if (!e.repeat) act('guide')
    return
  }
  if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') {
    if (input) return
    e.preventDefault()
    if (e.repeat) return
    const button =
      root().contains(target) && target?.dataset?.act ? target : root().querySelector('[data-default]')
    if (button && !button.disabled) button.click()
    return
  }
  const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  if (!modal && !arrows.includes(code)) {
    const equivalent = { KeyA: 0, KeyD: 1, KeyW: 2, KeyS: 3 }
    if (equivalent[code] !== undefined) code = arrows[equivalent[code]]
  }
  const n = arrows.indexOf(code)
  if (n < 0) return
  const step = n % 2 ? 1 : -1
  if (input && n < 2 && !e.gamepad) return
  e.preventDefault()
  if (input && n < 2 && e.gamepad) {
    target.value = String(Number(target.value) + step * 5)
    target.dispatchEvent(new Event('input', { bubbles: true }))
  } else if (!modal && view === 'home' && n >= 2 && (!target?.dataset?.act || target.dataset.mode)) {
    const choices = buttons().filter((b) => b.dataset.mode)
    const mode = next(
      choices,
      choices.find((b) => b.dataset.mode === active),
      step
    )
    focus(mode)
    sound.hit('tap', 0.34)
  } else if (!modal && view === 'pick' && (n < 2 || (n >= 2 && target?.classList?.contains('tile')))) {
    const options = possible()
    if (n >= 2 && matchMedia('(orientation: portrait)').matches) {
      let k = next(ids, opt.choice, 4)
      if (!options.includes(k)) k = next(options, opt.choice, step)
      setChoice(k)
    } else setChoice(next(options, opt.choice, step))
  } else if (!modal && view === 'arena' && n < 2) act('stage:' + next(Object.keys(stages), opt.stage, step))
  else if (modal && target?.classList?.contains('tab') && n < 2) {
    const items = [...target.parentNode.querySelectorAll('.tab')]
    const tab = next(items, target, step)
    focus(tab)
    tab.click()
  } else if (modal && topDialog() === 'guide' && guideTab >= 2 && n < 2) act('guide-adjust:' + step)
  else if (modal && topDialog() === 'guide' && n >= 2) {
    const body = dialog.querySelector('.panel-body')
    const atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 2
    const headerButtons = body.querySelectorAll('.tabs button,.guide-fighter button,.combo-play')
    const atLastButton = target === headerButtons[headerButtons.length - 1]
    if (step > 0 && !atEnd && (body.scrollTop > 0 || atLastButton)) body.scrollTop += body.clientHeight * 0.63
    else if (step < 0 && body.scrollTop > 1) body.scrollTop -= body.clientHeight * 0.63
    else moveFocus(step)
  } else moveFocus(step)
}
function moveFocus(step) {
  const items = buttons()
  if (!items.length) return
  const current = document.activeElement
  const item = items.includes(current) ? next(items, current, step) : items[0]
  focus(item)
  if (!dialog.hidden) item.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  sound.hit('tap', 0.27, 1.21)
}
app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]')
  if (!el || el.disabled || el.closest('[inert]')) return
  sound.unlock()
  act(el.dataset.act)
})
app.addEventListener('pointerdown', (e) => {
  controls.kind = e.pointerType === 'touch' ? 'touch' : 'mouse'
  sound.unlock()
})
app.addEventListener('contextmenu', (e) => e.preventDefault())
menu.addEventListener('pointerover', (e) => {
  if (view !== 'home' || e.pointerType === 'touch' || !dialog.hidden) return
  const button = e.target.closest('.mode')
  if (!button || active === button.dataset.mode) return
  highlight(button)
  if (document.activeElement?.dataset?.mode) focus(button)
  sound.hit('tap', 0.32, 1.19)
})
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) closeDialog()
})
dialog.addEventListener('input', (e) => {
  const v = e.target.dataset.volume
  if (!v) return
  prefs[v] = Number(e.target.value)
  e.target.nextElementSibling.textContent = prefs[v]
  sound.sync()
  save.write()
})
document.addEventListener('fullscreenchange', syncTools)
document.addEventListener('webkitfullscreenchange', syncTools)
document.addEventListener('visibilitychange', () => {
  sound.suspend(document.hidden)
  if (document.hidden && view === 'watch') playback.toggle(false)
  if (document.hidden) {
    controls.clear()
    if (visible()) pause()
  }
})
window.addEventListener('blur', () => {
  controls.clear()
  if (view === 'watch') {
    sound.silence()
    playback.toggle(false)
  }
  if (visible()) pause()
})
battle.addEventListener('input', (e) => {
  if (view === 'watch' && e.target === playback.slider) seek(Number(e.target.value))
})
window.addEventListener('gamepadconnected', () => toast('Controller connected'))
applySettings()
home(false)
