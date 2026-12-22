// The three impacts stay on the simulation's 29, 43 and 66 frame marks.
// Tracks use coordinates relative to the arena midpoint, facing right.
// A pose number chooses a whole cel. Only the root travels between keys.
const marks = [0, 15, 20, 25, 29, 34, 39, 43, 48, 52, 57, 61, 66, 75, 86]
const paths = {
  yara: {
    // Step through a body blow, uppercut, then run under the falling target.
    poses: [4, 40, 41, 5, 6, 5, 37, 38, 39, 40, 41, 42, 43, 43, 4],
    hero: [
      [20, -190],
      [29, -85],
      [36, -119],
      [43, -34],
      [53, -105],
      [58, -170],
      [66, -35],
      [80, -82],
    ],
    rival: [
      [20, 93],
      [29, 89],
      [36, 116],
      [43, 97],
      [53, 130, 167],
      [59, 149, 105],
      [66, 150, 20],
    ],
    hit: [199, 148, 216],
  },
  izen: {
    // The first wave pulls the rival in. The second bears them away.
    poses: [40, 41, 41, 41, 42, 43, 4, 7, 41, 44, 45, 45, 46, 47, 3],
    hero: [
      [20, -185],
      [29, -182],
      [40, -130],
      [43, -104],
      [53, -164],
      [66, -145],
      [79, -142],
    ],
    rival: [
      [20, 126],
      [29, 71, 31],
      [36, 24, 89],
      [43, 37, 62],
      [52, 124, 126],
      [59, 174, 58],
      [66, 105],
    ],
    hit: [81, 183, 97],
  },
  bram: {
    // Get underneath, clean the rival overhead, pause, and spike them.
    poses: [4, 40, 41, 15, 5, 36, 37, 38, 39, 39, 44, 45, 46, 47, 36],
    hero: [
      [20, -190],
      [29, -55],
      [35, -49],
      [43, -48],
      [53, -48],
      [62, -63],
      [66, -51],
      [78, -81],
    ],
    rival: [
      [20, 104],
      [29, 63],
      [35, 53, 51],
      [40, 19, 187],
      [43, -10, 274],
      [53, -22, 296],
      [59, 41, 241],
      [66, 119],
    ],
    hit: [182, 57, 55],
    slam: true,
  },
  vela: {
    // An ink-step across the opponent, a cut from behind, then a second pass.
    poses: [0, 40, 41, 5, 6, 44, 40, 43, 44, 45, 41, 42, 43, 47, 2],
    hero: [
      [20, -217],
      [29, -57],
      [33, -95],
      [39, 279],
      [43, 211],
      [47, 274],
      [54, -178],
      [60, -180],
      [66, -42],
      [79, -67],
    ],
    rival: [
      [20, 105],
      [29, 104],
      [38, 105, 24],
      [43, 63, 47],
      [51, -17, 132],
      [58, 26, 84],
      [66, 119],
    ],
    hit: [221, 161, 206],
    reverse: [37, 51],
    vanish: [
      [32, 40],
      [47, 55],
    ],
  },
  miri: {
    // Two short drumbeats and a delayed overhead with both tonfa.
    poses: [4, 40, 41, 5, 6, 40, 41, 42, 44, 44, 45, 45, 46, 47, 4],
    hero: [
      [20, -164],
      [29, -73],
      [36, -106],
      [43, -30],
      [48, -80],
      [55, -140, 78],
      [60, -83, 98],
      [66, -23],
      [77, -57],
    ],
    rival: [
      [20, 92],
      [29, 91],
      [37, 115],
      [43, 111],
      [52, 155, 64],
      [61, 144, 15],
      [66, 123],
    ],
    hit: [177, 201, 187],
  },
  sena: {
    // Vault the staff over the rival, land behind, then sweep their legs.
    poses: [40, 4, 5, 5, 6, 41, 42, 43, 42, 33, 40, 45, 46, 47, 5],
    hero: [
      [20, -224],
      [29, -123],
      [33, -108, 42],
      [37, -52, 175],
      [40, 96, 267],
      [43, 244, 100],
      [48, 282, 42],
      [51, 188, 210],
      [53, 68, 296],
      [56, -96, 200],
      [58, -132, 76],
      [61, -164],
      [66, -121],
      [78, -143],
    ],
    rival: [
      [20, 126],
      [29, 109],
      [36, 131, 19],
      [43, 78, 15],
      [52, 33, 105],
      [59, 60, 66],
      [66, 103],
    ],
    hit: [189, 169, 56],
    reverse: [40, 54],
  },
  kavi: {
    // Launch and chase. Both fighters leave the ground ahead of the heel.
    poses: [8, 40, 41, 8, 10, 36, 37, 38, 39, 33, 44, 45, 46, 47, 8],
    hero: [
      [20, -192],
      [29, -103, 22],
      [35, -86],
      [43, -66, 54],
      [51, -56, 130],
      [57, -109, 146],
      [61, -92, 87],
      [66, -75, 11],
      [69, -75],
    ],
    rival: [
      [20, 105],
      [29, 98],
      [35, 130, 18],
      [43, 85, 49],
      [52, 107, 183],
      [58, 140, 139],
      [66, 108],
    ],
    hit: [131, 179, 223],
  },
  nima: {
    // Rise into meditation while the rival is drawn into the spirit seal.
    poses: [40, 41, 42, 42, 43, 36, 37, 38, 39, 58, 58, 45, 46, 47, 58],
    hero: [
      [20, -186],
      [29, -154, 23],
      [43, -169, 59],
      [51, -186, 86],
      [59, -170, 108],
      [66, -145, 67],
      [75, -135, 42],
      [83, -123, 52],
      [91, -109, 31],
    ],
    rival: [
      [20, 105],
      [29, 99, 32],
      [35, 133, 83],
      [43, 135, 21],
      [54, 106, 150],
      [60, 64, 159],
      [66, 91, 87],
    ],
    hit: [137, 123, 138],
  },
}
const ease = (u) => u * u * (3 - 2 * u)
const mix = (a, b, t) => a + (b - a) * t
function sample(waypoints, n, startX, startY, endX, endY) {
  let t = 0,
    x = startX,
    y = startY
  for (const [at, dx, dy = 0] of waypoints) {
    if (n <= at) {
      const u = ease((n - t) / (at - t))
      return [mix(x, dx, u), mix(y, dy, u)]
    }
    x = dx
    y = dy
    t = at
  }
  const u = ease((n - t) / (94 - t))
  return [mix(x, endX, u), mix(y, endY, u)]
}
export function cinemaPose(f, g) {
  const n = g.elapsed
  const { i, mid, side, fromX, toX, y, rite } = g.fx
  const { poses, hero, rival, reverse, vanish, slam } = paths[g.fighters[i].id]
  const attacking = f.i === i
  let frame = 0,
    alpha = 1,
    angle = 0
  const face = f.face * (reverse && n >= reverse[0] && n < reverse[1] ? -1 : 1)
  let dx, dy
  if (attacking) {
    ;[dx, dy] = sample(hero, n, (fromX - mid) * side, 0, -110, 0)
    let j = 0
    while (j + 1 < marks.length && n >= marks[j + 1]) j++
    frame = poses[j]
    if (rite && n >= 48) frame = n < 53 ? 52 : n < 59 ? 53 : n < 66 ? 54 : 55
    if (vanish)
      for (const [a, b] of vanish) {
        if (n > a && n < b) alpha = 1 - 0.97 * Math.sin((Math.PI * (n - a)) / (b - a))
      }
  } else {
    ;[dx, dy] = sample(rival, n, (toX - mid) * side, y, 226, 63)
    frame = n < 29 ? 23 : n < 34 ? 17 : n < 43 ? 18 : n < 66 ? 19 : n < 70 ? 16 : 19
    if (slam && n >= 35 && n < 72) {
      frame = n < 39 ? 19 : 20
      angle = side * (n < 43 ? -0.43 : n < 57 ? -0.09 : n < 66 ? 0.32 : 0)
    }
    if (n > 66) {
      dy += Math.sin((Math.PI * (n - 66)) / 28) * (slam ? 58 : 81)
      angle = side * 0.38 * Math.sin((Math.PI * (n - 66)) / 28)
    }
    if (rite && n >= 69) alpha = 1 - ease(Math.min(1, (n - 69) / 22))
  }
  return { x: mid + dx * side, y: dy, frame, alpha, angle, face }
}
export function strikePoint(e, g) {
  const t = cinemaPose(g.fighters[1 - e.i], g)
  const hit = paths[e.id].hit[e.n === 29 ? 0 : e.n === 43 ? 1 : 2]
  return { ...e, x: t.x + 26 * t.face, y: t.y + hit, face: -t.face }
}
