import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fight, EDGE, ARENA, SPAN } from '../src/fight.js'
import { KEY as K } from '../src/keys.js'
import { canKnell, ECHO_TIME, tools } from '../src/moves.js'
import { cast, ids } from '../src/cast.js'
import { place, attacking } from '../src/poses.js'
import { arcade, voiceLines, dialogue } from '../src/story.js'
import { Cpu } from '../src/cpu.js'

function match(p1 = 'yara', p2 = 'izen', d = 135, opts = {}) {
  const g = new Fight({ p1, p2, skip: true, ...opts })
  g.fighters[0].x = 906
  g.fighters[1].x = 906 + d
  g.drain()
  return g
}
function hold(g, n, p1 = 0, p2 = 0) {
  const events = []
  while (n-- > 0) {
    g.step([p1, p2])
    events.push(...g.drain())
  }
  return events
}
const hit = (g, p1, p2 = 0, n = 42) => hold(g, n, p1, p2).find((e) => e.type === 'impact')
test('High, low, overhead and throws reward different defenses', () => {
  assert(!hit(match(), K.p, K.down))
  assert(hit(match(), K.p, K.block).blocking)
  assert(hit(match(), K.down | K.k, K.down | K.block).blocking)
  assert(!hit(match(), K.down | K.k, K.block).blocking)
  assert(hit(match(), K.left | K.k, K.block).blocking)
  assert(!hit(match(), K.left | K.k, K.block | K.down).blocking)
  assert(!hit(match(), K.grab, K.block).blocking)
  assert(!hit(match(), K.grab, K.up))
})
test('Perfect guard negates chip damage, builds extra meter, and guard never kills', () => {
  const g = match()
  hold(g, 8, K.s)
  const timed = hit(g, 0, K.block)
  assert(timed.perfect)
  assert.equal(timed.amount, 0)
  const rival = g.fighters[1]
  assert.equal(rival.hp, rival.max)
  assert.equal(rival.meter, 135)
  const early = match()
  early.fighters[1].hp = 2
  const regular = hit(early, K.s, K.block)
  assert(!regular.perfect)
  assert.equal(regular.amount, 1)
  assert.equal(early.fighters[1].hp, 1)
})
test('Strike trades are symmetric. Simultaneous throws break apart.', () => {
  const a = match('miri', 'miri')
  const events = hold(a, 18, K.p, K.p)
  assert.equal(events.filter((e) => e.type === 'impact').length, 2)
  assert.equal(a.fighters[0].hp, a.fighters[1].hp)
  const b = match()
  assert.equal(hold(b, 30, K.grab, K.grab).filter((e) => e.type === 'tech').length, 1)
  assert.equal(b.fighters[0].hp, b.fighters[0].max)
  assert.equal(b.fighters[1].hp, b.fighters[1].max)
})
test('A close strike beats a slower throw and clears its active window', () => {
  const g = match()
  const events = hold(g, 35, K.k, K.grab)
  assert.equal(events.find((e) => e.type === 'impact').key, 'grab')
  assert.equal(hit(match(), K.p, K.grab).key, 'p')
})
test('Jump cancels, cross-ups and follow-up aerial kicks', () => {
  const g = match()
  hold(g, 14, K.down | K.p)
  const airborne = hold(g, 8, K.up | K.right)
  assert(airborne.some((e) => e.type === 'jump'))
  const strike = hit(g, K.k)
  assert.equal(strike.key, 'airK')
  assert.equal(strike.combo, 2)
  const b = match()
  hold(b, 39, K.up | K.right)
  hold(b, 24)
  assert(b.fighters[0].x > b.fighters[1].x)
  assert.equal(b.fighters[0].face, -1)
})
test('Dash accepts double tap, dash button and buffered movement out of hit-stop', () => {
  const g = match('yara', 'izen', 450)
  hold(g, 3, K.right)
  hold(g, 5)
  assert(hold(g, 2, K.right).some((e) => e.type === 'dash'))
  assert(hold(g, 1, K.left | K.dash).every((e) => e.type !== 'dash'))
  assert(hold(match(), 1, K.dash).some((e) => e.type === 'dash'))
  const b = match()
  hold(b, 7, K.p)
  assert(b.freeze > 0)
  hold(b, 1)
  hold(b, 1, K.p)
  assert(hold(b, 22).some((e) => e.type === 'impact' && e.combo === 2))
})
test('Cinematic meter is earned, spent and limited by round', () => {
  const g = match()
  assert.equal(canKnell(g.fighters[0]), false)
  assert(hold(g, 1, K.super).some((e) => e.type === 'notice'))
  g.fighters[0].meter = 300
  hold(g, 1)
  const seq = hold(g, 120, K.super)
  assert.equal(seq.filter((e) => e.type === 'cinema').length, 1)
  assert.equal(seq.filter((e) => e.type === 'strike').length, 3)
  assert.equal(g.stats[0].damage, 275)
  assert.equal(g.fighters[0].meter, 0)
  g.fighters[0].meter = 300
  assert(!canKnell(g.fighters[0]))
  g.reset(true)
  assert(canKnell(g.fighters[0]))
})
test('Low health comeback is available once per match, even if blocked', () => {
  const g = match()
  const f = g.fighters[0]
  f.hp = f.max * 0.3
  assert(canKnell(f))
  assert(hit(g, K.super, K.block).blocking)
  assert(!canKnell(f))
  g.reset(true)
  g.fighters[0].hp = 80
  assert(!canKnell(g.fighters[0]))
})
test('Amplification is real armor, spends one bar and boosts damage', () => {
  const g = match()
  const events = hold(g, 45, K.block | K.s, K.p)
  assert(events.some((e) => e.armored))
  assert(events.some((e) => e.enhanced && e.amount > tools.yara.s.dmg))
  assert(g.fighters[0].meter < 100)
  const b = match()
  assert(!hold(b, 45, K.s, K.p).some((e) => e.armored))
  assert.equal(b.stats[0].hits, 0)
})
test('Assist timing and a two-bar combo break use the same partner cooldown', () => {
  const g = match()
  assert(hold(g, 1, K.echo).some((e) => e.type === 'echo'))
  assert.equal(g.fighters[0].echoCd, ECHO_TIME)
  hold(g, 1)
  assert(hold(g, 1, K.echo).some((e) => e.type === 'notice'))
  assert(hold(g, 24).some((e) => e.type === 'impact' && e.key === 'echo'))
  const a = match()
  a.fighters[1].meter = 200
  hold(a, 8, K.p)
  const before = a.fighters[1].meter
  assert(hold(a, 9, 0, K.echo).some((e) => e.type === 'break'))
  assert.equal(a.fighters[1].meter, before - 200)
  assert(a.fighters[0].knocked)
  assert.equal(a.fighters[1].stun, 0)
  assert(!a.shots.length)
})
test('Refusing a finisher, choosing a finisher and timing out produce a single result', () => {
  for (const option of [0, K.block, K.s]) {
    const g = match('miri', 'izen', 152, { rounds: 1 })
    g.fighters[1].hp = 21
    assert(hold(g, 10, K.p).some((e) => e.type === 'rite'))
    hold(g, 12)
    const seq = hold(g, 370, option)
    assert.equal(seq.filter((e) => e.type === 'result').length, 1)
    assert.equal(g.rites, option === K.s)
    assert.equal(g.winner, 0)
    assert.equal(g.phase, 'over')
  }
  const g = match('sena', 'kavi', 150, { rounds: 1, seconds: 1 })
  hold(g, 1)
  g.fighters[0].hp -= 1
  hold(g, 350)
  assert.equal(g.phase, 'over')
  assert.equal(g.winner, 1)
  assert.equal(g.cause, 'Time')
  const tie = match('sena', 'kavi', 150, { rounds: 1, seconds: 1 })
  hold(tie, 65)
  assert.equal(tie.winner, -1)
  assert(!tie.final)
  hold(tie, 130)
  assert.equal(tie.round, 2)
})
test('All three directional specials work for each fighter', () => {
  const names = new Set()
  for (const id of ids)
    for (const [key, command] of [
      ['s', K.s],
      ['d', K.s | K.down],
      ['b', K.s | K.left],
    ]) {
      const g = match(id, 'bram', 138)
      const events = hold(g, 92, command, id === 'izen' && key === 'b' ? K.p : 0)
      const action = events.find((e) => e.type === 'attack' && e.i === 0)
      assert.equal(action.key, key, id)
      names.add(action.name)
      assert(
        events.some((e) => e.type === 'impact' && e.i === 0),
        id + ' ' + key
      )
    }
  assert.equal(names.size, ids.length * 3)
})
test('Staff tip, water reversal, warping at the corner and a projectile clash', () => {
  const near = hit(match('sena', 'kavi', 167), K.left | K.s)
  const far = hit(match('sena', 'kavi', 307), K.left | K.s)
  assert(far.amount > near.amount)
  const caught = hold(match('izen', 'yara'), 40, K.left | K.s, K.p)
  assert(caught.some((e) => e.type === 'parry'))
  assert(caught.some((e) => e.key === 'counter' && e.type === 'impact'))
  const g = match('vela', 'yara')
  g.fighters[1].x = ARENA - EDGE
  g.fighters[0].x = g.fighters[1].x - 135
  hold(g, 25, K.left | K.s)
  assert(g.fighters[0].x < g.fighters[1].x)
  const b = match('nima', 'nima', 600)
  assert(hold(b, 80, K.s, K.s).some((e) => e.type === 'clash'))
  assert.equal(b.stats[0].hits + b.stats[1].hits, 0)
})
test('Arcade has distinct rivals, stages, assists, dialogue and locked ending branch', () => {
  const pairs = new Set()
  for (const p1 of ids)
    for (const echo1 of ids) {
      if (p1 === echo1) continue
      const x = arcade(p1, echo1, 2, 93813)
      assert.deepEqual(x, arcade(p1, echo1, 2, 93813))
      assert.equal(new Set(x.ladder.map((b) => b.p2)).size, 5)
      assert.equal(new Set(x.ladder.map((b) => b.stage)).size, 5)
      assert.equal(x.ladder.at(-1).stage, 'dusk')
      assert(x.ladder.every((b) => new Set([p1, echo1, b.p2, b.echo2]).size === 4))
      assert.equal(cast[p1].ending.length, 2)
      assert.notEqual(cast[p1].ending[0], cast[p1].ending[1])
      for (const line of dialogue(p1, echo1)) {
        assert(voiceLines[line])
        pairs.add(line)
      }
    }
  assert.equal(pairs.size, 56)
})
test('A seeded CPU can complete every matchup with finite coordinates and valid cels', () => {
  for (const [i, p1] of ids.entries())
    for (const [j, p2] of ids.entries()) {
      const g = new Fight({ p1, p2, echo1: ids[(i + 1) % 8], echo2: ids[(j + 2) % 8], rounds: 1 })
      const bots = [new Cpu(0, i % 4, i * 723 + j + 13), new Cpu(1, j % 4, i + j * 241 + 31)]
      while (g.tick < 8900 && g.phase !== 'over') {
        g.step(bots.map((b) => b.input(g)))
        g.drain()
        for (const f of g.fighters) {
          assert(f.x >= EDGE - 1 && f.x <= ARENA - EDGE + 1 && f.y >= 0)
          assert(f.meter >= 0 && f.meter <= 300)
          assert(f.hp >= 0 && f.hp <= f.max)
          const p = place(f, g)
          assert(Number.isFinite(p.x + p.y + p.angle))
          assert(Number.isInteger(p.frame) && p.frame >= 0 && p.frame < 60)
        }
        for (const e of g.ghosts) {
          const n = attacking(e.action, e.id)
          assert((n >= 36 && n < 48) || (n < 12 && ['miri', 'kavi'].includes(e.id)))
        }
        assert(Math.abs(g.fighters[0].x - g.fighters[1].x) <= SPAN + 1)
      }
      assert.equal(g.phase, 'over')
    }
})
