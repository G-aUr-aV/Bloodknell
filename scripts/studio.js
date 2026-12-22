import { Arena } from '../src/arena.js'
import { Fight } from '../src/fight.js'
import { Cpu } from '../src/cpu.js'
import { KEY } from '../src/keys.js'
const q = new URLSearchParams(location.search)
const scene = new Arena(document.querySelector('#stage'), advance, { motion: false, shake: true })
const game = new Fight({
  skip: true,
  p1: q.get('a') || 'yara',
  p2: q.get('b') || 'izen',
  echo1: 'sena',
  echo2: 'miri',
})
const bots = [new Cpu(0, 1, 97), new Cpu(1, 1, 44)]
function advance() {
  if (!scene.scene?.onStage) return
  if (!window.running) return
  game.step(bots.map((cpu) => cpu.input(game)))
  for (const e of game.drain()) scene.event(e)
  scene.tick()
}
function frame(key1, key2) {
  game.step([key1 || 0, key2 || 0])
  for (const e of game.drain()) scene.event(e)
  scene.tick()
}
scene.load(game, q.get('s') || 'dusk').then(() => {
  game.drain()
  Object.assign(window, { arena: scene, game, frame, KEY, ready: true })
})
