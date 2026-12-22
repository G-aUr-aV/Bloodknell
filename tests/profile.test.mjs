import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profile } from '../src/profile.js'
import { arcade } from '../src/story.js'
import { ids } from '../src/cast.js'
import { layouts, keyMap, bindable } from '../src/keys.js'

function setup(t, value, blocked = false) {
  const old = ['matchMedia', 'localStorage'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)])
  t.after(() => {
    for (const [k, desc] of old) {
      if (desc) Object.defineProperty(globalThis, k, desc)
      else delete globalThis[k]
    }
  })
  const items = new Map([
    ['bloodknell.v1', value],
    ['unrelated', 'existing'],
  ])
  globalThis.matchMedia = () => ({ matches: true })
  const storage = {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => items.set(k, v),
  }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (blocked) throw new DOMException('Storage blocked', 'SecurityError')
      return storage
    },
  })
  return items
}

test('Save and resume every lead / Echo pairing at every point of the ladder', (t) => {
  const data = setup(t, '{}')
  for (const id of ids)
    for (const echo of ids) {
      if (id === echo) continue
      const user = profile()
      user.arcade = arcade(id, echo, 2, 15609)
      user.last = id
      for (let j = 0; j < 6; j++) {
        user.arcade.index = Math.min(4, j)
        user.arcade.score = 25431 * j
        user.arcade.best = 2 + j
        if (j === 5) user.arcade.complete = true
        user.write()
        const loaded = profile()
        assert.equal(loaded.last, id)
        assert.deepEqual(loaded.arcade, user.arcade)
        assert(loaded.storage)
      }
    }
  assert.equal(data.get('unrelated'), 'existing')
})

test('Lost storage permission leaves an in-memory session usable', (t) => {
  setup(t, '{}', true)
  const user = profile()
  assert(!user.storage)
  user.arcade = arcade('miri', 'sena', 1, 274)
  user.arcade.index = 3
  user.write()
  assert.equal(user.arcade.index, 3)
  assert(!user.storage)
})

test('Corrupt data falls back to playable settings and cannot replace the selected fighter', (t) => {
  const data = setup(t, '{bad')
  assert.equal(profile().last, 'yara')
  const run = arcade('sena', 'miri', 1, 57)
  run.ladder[0].p1 = 'bad'
  data.set(
    'bloodknell.v1',
    JSON.stringify({
      prefs: { music: 105, difficulty: -1, control: 'invalid', custom: [['x'], layouts[1], layouts[1]] },
      arcade: run,
      last: 'missing',
      stage: 'toString',
      wins: -9,
      losses: 10,
      trained: true,
      records: { sena: [1, 2, 3, 1], bram: [-1, 0, 0] },
    })
  )
  const user = profile()
  assert.equal(user.prefs.control, 'auto')
  assert.equal(user.prefs.music, 55)
  assert.equal(user.prefs.difficulty, 1)
  assert.deepEqual(user.prefs.custom, [])
  assert.equal(user.last, 'yara')
  assert.equal(user.stage, 'dusk')
  assert.equal(user.wins, 0)
  assert.equal(user.losses, 10)
  assert.equal(user.trained, true)
  assert.deepEqual(user.records, { sena: [1], bram: [0] })
  assert.equal(user.arcade.p1, 'sena')
  assert(!Object.hasOwn(user.arcade.ladder[0], 'p1'))
  user.arcade.ladder[2].p2 = 'missing'
  user.write()
  assert.equal(profile().arcade, null)
})

test('Each keyboard layout accepts its own reassignment and protects reserved keys', (t) => {
  setup(t, '{}')
  const profile1 = profile()
  for (const code of ['KeyM', 'KeyP', 'AltLeft', 'Enter', 'Escape', 'Tab', 'F2', 'KeyAA', '<script>'])
    assert(!bindable(code))
  for (const [i, layout] of layouts.entries()) {
    assert(layout.every(bindable))
    const copy = [...layout]
    ;[copy[0], copy[1]] = [copy[1], copy[0]]
    profile1.prefs.custom[i] = copy
    profile1.write()
    const loaded = profile()
    const assigned = keyMap(i, loaded.prefs.custom)
    assert.equal(assigned.left, layout[1])
    assert.equal(assigned.right, layout[0])
  }
})
