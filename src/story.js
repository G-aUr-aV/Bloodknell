import { cast, ids, stages } from './cast.js'
import { randomStream } from './cpu.js'

export const premise =
  'At each eclipse the bell of Orra can bring one soul back. Ring it, and everyone you love will forget you.'
// Each exchange keeps its own order, even when the challenger is on the right.
const scenes = [
  ['yara', 'izen', 'You remember my brother. Say his name.', 'I remember him telling you to swim.'],
  ['yara', 'bram', 'Did you know what that bell would cost?', 'I thought it only took the bronze.'],
  ['yara', 'vela', 'That knife cut our mooring line.', 'It cut you free of a sinking pier.'],
  ['miri', 'yara', 'A race to the bell, courier?', 'You still owe me for the last one.'],
  ['sena', 'yara', 'Did he leave a forwarding address?', 'Just a thumbprint in river mud.'],
  ['yara', 'kavi', 'I was halfway across when the tower lit up.', 'I know. I saw you from the roof.'],
  ['nima', 'yara', 'Your brother left me a page for you.', 'Keep it dry. I’ll be right back.'],
  ['bram', 'izen', 'I made that mask for a funeral.', 'You did excellent work.'],
  ['vela', 'izen', 'How many names are under that mask?', 'One less if you cut deep enough.'],
  ['izen', 'miri', 'You played at my daughter’s wedding.', 'She saved a seat. Where were you?'],
  ['sena', 'izen', 'Your tracks go in circles.', 'They used to go home.'],
  ['kavi', 'izen', 'Will you bet the mask?', 'What would you give for the face?'],
  ['nima', 'izen', 'I still write your name every winter.', 'I wish you would teach her to read it.'],
  ['bram', 'vela', 'My wife made those claws.', 'And told me where the seams are.'],
  ['miri', 'bram', 'That piston is half a beat late.', 'Listen closer. It hits twice.'],
  ['sena', 'bram', 'Can that furnace melt a glacier?', 'Bring me one.'],
  ['kavi', 'bram', 'How high can you throw me?', 'How much sky have you got?'],
  ['bram', 'nima', 'You left her out of the book.', 'She made me promise.'],
  ['vela', 'miri', 'Your mother had a knife too.', 'I know. I hid it in her drum.'],
  ['sena', 'vela', 'I followed you through the pass.', 'You followed a coat on a sled.'],
  ['kavi', 'vela', 'If you miss, the glasses are mine.', 'I never miss. Those are already yours.'],
  ['nima', 'vela', 'You could tell me who paid you.', 'I could show you where he sleeps.'],
  ['miri', 'sena', 'May I try on the mask?', 'Last one to hit the ground gets it.'],
  ['kavi', 'miri', 'You play. I’ll dance.', 'Try to land on the one.'],
  ['nima', 'miri', 'Your mother taught me that song.', 'Then you know when to duck.'],
  ['sena', 'kavi', 'You saw the avalanche from above.', 'I saw a second path under the ice.'],
  ['sena', 'nima', 'I need twelve names.', 'The bell will only take one.'],
  ['kavi', 'nima', 'Whose laugh is that in the thunder?', 'The only one you ever listened to.'],
]
export const voiceLines = {
  bargain: ['ann', 'One soul returns. Your loved ones forget you.'],
  chooseEnd: ['ann', 'One name. One toll. Who will remember you?'],
  title: ['ann', 'Blood knell.'],
  one: ['ann', 'Round one!'],
  two: ['ann', 'Round two!'],
  final: ['ann', 'Final round!'],
  fight: ['ann', 'Fight!'],
  knockout: ['ann', 'Knock out!'],
  perfect: ['ann', 'Flawless!'],
  rite: ['ann', 'Sound the bell!'],
  toll: ['ann', 'Last rite!'],
  draw: ['ann', 'Draw!'],
  choose: ['ann', 'Choose your fighter.'],
  echo: ['ann', 'Choose your echo.'],
  victory: ['ann', 'Victory!'],
  defeat: ['ann', 'Defeat.'],
}
for (const id of ids) {
  const c = cast[id]
  voiceLines[id] = ['ann', c.name + '!']
  voiceLines[id + 'Wins'] = ['ann', c.name + ' wins!']
  voiceLines[id + 'Call'] = [id, c.super + '!']
  voiceLines[id + 'Rite'] = [id, c.rite + '!']
  voiceLines[id + 'Pick'] = [id, c.quote]
  voiceLines[id + 'Win'] = [id, c.win]
}
for (const [a, b, u, v] of scenes) {
  voiceLines[a + '-' + b] = [a, u]
  voiceLines[b + '-' + a] = [b, v]
}
export const dialogue = (a, b) => {
  const pair = scenes.find((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a))
  if (!pair) return [a + 'Pick', b + 'Win']
  return [pair[0] + '-' + pair[1], pair[1] + '-' + pair[0]]
}
export function arcade(p1, echo1, difficulty, seed = Math.floor(Math.random() * 2147483647)) {
  const rng = randomStream(seed)
  function shuffle(list) {
    for (let j = list.length - 1; j > 0; j--) {
      const k = Math.floor(rng() * (j + 1))
      ;[list[j], list[k]] = [list[k], list[j]]
    }
    return list
  }
  const last = ['izen', 'yara', 'nima'].find((id) => id !== p1 && id !== echo1)
  const rival = cast[p1].rival
  const tail = rival === last || rival === echo1 ? [last] : [rival, last]
  const enemies = shuffle(ids.filter((id) => id !== p1 && id !== echo1 && !tail.includes(id)))
    .slice(0, 5 - tail.length)
    .concat(tail)
  const sets = shuffle(Object.keys(stages).filter((id) => id !== 'dusk'))
    .slice(0, 4)
    .concat('dusk')
  const ladder = enemies.map((p2, i) => {
    const echo2 = shuffle(ids.filter((id) => ![p1, p2, echo1].includes(id)))[0]
    return { p2, echo2, stage: sets[i] }
  })
  return { p1, echo1, difficulty, ladder, index: 0, score: 0, best: 0, seed }
}
