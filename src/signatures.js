// Character-specific ink shapes are cached as small Phaser textures. Their
// position and angular speed follow the hit, even if the camera is moving.
import { cast } from './cast.js'
import { randomStream } from './cpu.js'
const tau = Math.PI * 2
function path(c, fill, points, stroke = '', width = 1) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  if (fill) {
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}
function branch(c, x, y, ex, ey, depth, col, rng) {
  if (depth < 1) return
  const dx = ex - x,
    dy = ey - y
  const j = (rng() - 0.5) * 0.25
  const mx = (x + ex) * 0.5 + dy * j,
    my = (y + ey) * 0.5 - dx * j
  if (depth <= 1) {
    path(
      c,
      '',
      [
        [x, y],
        [mx, my],
        [ex, ey],
      ],
      col,
      4.7
    )
    path(
      c,
      '',
      [
        [x, y],
        [mx, my],
        [ex, ey],
      ],
      '#fffefa',
      1.4
    )
    return
  }
  branch(c, x, y, mx, my, depth - 1, col, rng)
  branch(c, mx, my, ex, ey, depth - 1, col, rng)
  if (depth > 2 && rng() < 0.61)
    branch(c, mx, my, mx + dx * 0.35 + dy * 0.24, my + dy * 0.35 - dx * 0.24, depth - 2, col, rng)
}
export function sigils(scene, canvas) {
  const rng = randomStream(501)
  for (const [id, { color, spark }] of Object.entries(cast)) {
    canvas(scene, 'mark-' + id, 432, 432, (c) => {
      c.lineCap = 'round'
      c.lineJoin = 'round'
      if (id === 'sena') {
        // Frost lattice.
        for (let i = 0; i < 6; i++) {
          c.rotate(tau / 6)
          path(c, color + '83', [
            [0, 0],
            [76, -19],
            [153, -12],
            [213, 0],
            [143, 9],
            [64, 21],
          ])
          path(c, spark, [
            [0, 0],
            [96, -4],
            [205, 0],
            [108, 5],
          ])
          for (const d of [-1, 1]) {
            for (const x of [73, 119, 158])
              path(c, spark, [
                [x - 21, 0],
                [x + 18, 41 * d],
                [x + 1, 4],
              ])
            path(
              c,
              '',
              [
                [0, 0],
                [47, 22 * d],
                [58, 34 * d],
                [37, 46 * d],
              ],
              '#f7ffff',
              2
            )
          }
        }
      } else if (id === 'miri') {
        // Plum woodblock.
        for (let i = 0; i < 5; i++) {
          c.rotate(tau / 5)
          c.beginPath()
          c.moveTo(6, 0)
          c.bezierCurveTo(98, -125, 246, -73, 182, 0)
          c.bezierCurveTo(250, 75, 81, 111, 6, 0)
          c.fillStyle = color + '7d'
          c.strokeStyle = spark
          c.lineWidth = 3.3
          c.fill()
          c.stroke()
          for (let j = 0; j < 8; j++) {
            c.save()
            c.rotate((j - 4) * 0.12)
            const l = rng() * 70 + 77
            path(c, spark, [
              [0, 0],
              [l, 0],
              [89, 3],
            ])
            c.fillStyle = '#fff6c1'
            c.beginPath()
            c.arc(l, 1, 4, 0, tau)
            c.fill()
            c.restore()
          }
        }
      } else if (id === 'yara') {
        // Torn ribbon and red wax.
        for (let i = 0; i < 58; i++) {
          c.rotate(tau / 58)
          const d = 80 + rng() * 96
          path(c, i % 3 ? spark + 'cc' : color, [
            [32, 7],
            [d, -43],
            [d + 24, -66],
            [d - 42, -17],
            [94, -10],
          ])
        }
        path(c, color, [
          [45, -81],
          [13, -3],
          [51, -17],
          [-42, 97],
          [-11, 9],
          [-48, 25],
        ])
      } else if (id === 'izen') {
        // Curled breaking waves.
        for (let j = 0; j < 3; j++) {
          c.rotate(tau / 3)
          c.beginPath()
          c.moveTo(-45, 4)
          c.bezierCurveTo(0, -68, 146, -243, 198, -25)
          c.bezierCurveTo(154, -128, 93, 14, 13, 82)
          c.bezierCurveTo(-29, 80, 16, 44, -45, 4)
          c.fillStyle = color + '89'
          c.fill()
          c.strokeStyle = spark
          c.lineWidth = 4
          c.stroke()
          for (let i = 0; i < 23; i++) {
            const x = rng() * 124 + 42,
              y = (x - 123) ** 2 * 0.011 - 128 + rng() * 22
            c.fillStyle = i % 3 ? '#edffff' : spark
            c.beginPath()
            c.arc(x, y, 1 + rng() * 7, 0, tau)
            c.fill()
          }
        }
      } else if (id === 'bram') {
        // A furnace valve breaking at its joints.
        for (let i = 0; i < 12; i++) {
          c.rotate(tau / 12)
          path(
            c,
            i % 2 ? '#fe4d13a6' : color + '8a',
            [
              [73, -23],
              [138, -37],
              [153, -24],
              [203, -30],
              [198, 28],
              [171, 28],
              [154, 13],
              [147, 39],
              [88, 26],
            ],
            spark,
            1.8
          )
          path(c, spark, [
            [65, -3],
            [97, -7],
            [134, -4],
            [180, 0],
            [96, 4],
          ])
          c.strokeStyle = spark
          c.lineWidth = 4
          c.beginPath()
          c.arc(0, 0, 108, 0, 0.42)
          c.stroke()
        }
      } else if (id === 'vela') {
        // Crossing silken wires.
        for (let i = 0; i < 5; i++) {
          c.rotate(tau / 5)
          for (let j = 0; j < 3; j++) {
            const n = 41 - j * 39
            path(c, i % 2 ? color : spark, [
              [n - 127, -149],
              [n + 44, 109],
              [n + 85, 178],
              [n + 35, 113],
            ])
            path(
              c,
              '',
              [
                [n - 131, -148],
                [n + 82, 180],
              ],
              spark + 'bd',
              1.4
            )
          }
        }
      } else if (id === 'kavi') {
        for (let i = 0; i < 9; i++) {
          c.rotate(tau / 9)
          branch(c, 5, 7, 201, 0, 4, color, rng)
        }
      } else {
        // The ink stamp of the Namekeeper.
        for (let j = 0; j < 12; j++) {
          c.rotate(tau / 12)
          const d = j % 3 === 0 ? 198 : 166
          path(
            c,
            color + '66',
            [
              [48, 0],
              [131, -34],
              [d, 0],
              [131, 34],
            ],
            spark,
            1.8
          )
          c.strokeStyle = color
          c.lineWidth = 5
          c.beginPath()
          c.arc(0, 0, 120, 0, 0.43)
          c.stroke()
          c.strokeStyle = spark
          c.lineWidth = 2
          c.beginPath()
          c.arc(0, 0, 188, 0.03, 0.37)
          c.stroke()
          path(c, spark, [
            [42, -6],
            [d - 12, 0],
            [98, 7],
          ])
          c.beginPath()
          c.arc(169, 0, 6.3, 0, tau)
          c.fill()
        }
      }
    })
    canvas(scene, 'debris-' + id, 72, 72, (c) => {
      if (id === 'miri') {
        c.fillStyle = '#ff95ac'
        c.beginPath()
        c.moveTo(-33, 0)
        c.quadraticCurveTo(2, -33, 33, -11)
        c.lineTo(24, 1)
        c.lineTo(34, 7)
        c.quadraticCurveTo(8, 28, -33, 0)
        c.fill()
        path(c, spark, [
          [-26, 0],
          [18, -7],
          [21, -2],
        ])
      } else if (id === 'izen' || id === 'nima') {
        c.beginPath()
        c.arc(5, 0, 14, 0, tau)
        c.lineWidth = 3
        c.strokeStyle = spark
        c.stroke()
        c.beginPath()
        c.arc(5, 0, 9, 0.75, 2.01)
        c.stroke()
        path(c, color + 'c7', [
          [-34, 0],
          [6, -12],
          [17, 0],
          [8, 12],
        ])
      } else if (id === 'kavi') branch(c, -29, 18, 29, -18, 3, color, rng)
      else if (id === 'bram') {
        path(
          c,
          '#5a220df0',
          [
            [-29, 8],
            [-6, -18],
            [19, -13],
            [26, 3],
            [8, 22],
            [-12, 21],
          ],
          color,
          4
        )
        path(c, spark, [
          [-28, 8],
          [-6, -19],
          [19, -13],
          [0, -8],
        ])
      } else {
        path(c, color, [
          [-34, 0],
          [8, -11],
          [34, 0],
          [2, 10],
        ])
        path(c, spark, [
          [-34, 0],
          [6, -9],
          [34, 0],
          [2, 0],
        ])
      }
    })
  }
}

export function signature(fx, id, x, y, dir, kind, low = false) {
  const rng = fx.rng
  const climax = kind === 'rite' || kind === 'super',
    middle = kind === 'link',
    full = kind === 'rite'
  const length = climax ? (full ? 35 : 27) : middle ? 17 : 14
  const scale = climax ? (full ? 618 : 500) : middle ? 295 : 217
  const weight = low ? 0.26 : 1
  if (climax || middle || id === 'kavi' || id === 'vela') {
    fx.add('mark-' + id, x, y, scale, scale, length, {
      angle: dir * (id === 'kavi' ? -0.47 : 0.37),
      spin: (id === 'izen' ? 0.126 : 0.03) * dir,
      alpha: climax ? 0.91 : middle ? 0.59 : 0.53,
      grow: climax ? 0.56 : 0.24,
      vx: full ? dir * 2 : 0,
    })
  }
  const count = climax ? (full ? 42 : 26) : middle ? 12 : 7
  for (let i = 0; i < count; i++) {
    const a = rng() * tau,
      amp = climax ? 25 : middle ? 19 : 11
    const v = amp * (0.2 + rng() * 0.94)
    const size = (climax ? 21 : 11) + rng() * (climax ? 46 : 19)
    const light = id === 'miri' || id === 'nima' || id === 'izen'
    const vx = Math.cos(a) * v + dir * 1.7,
      vy = Math.sin(a) * v
    fx.add('debris-' + id, x, y, size, size * (id === 'sena' ? 0.56 : 1), length * (0.77 + rng() * 1.57), {
      angle: -a,
      spin: light ? (rng() - 0.46) * 0.35 : 0.039,
      vx,
      vy: vy + weight * (light ? 1.9 : 3.3),
      grow: light ? -0.26 : -0.66,
      gravity: id === 'nima' ? -0.11 : light ? 0.22 : 0.55,
      drag: light ? 0.925 : 0.968,
    })
  }
  if (climax && id === 'sena')
    for (let i = -2; i <= 2; i++)
      fx.add('rift' + id, x + i * 103, 58, 163, 285 + rng() * 241, 27 - i * 3, {
        angle: i * 0.085,
        vy: 2.7,
        grow: 0.46,
        alpha: 0.68,
      })
  if (climax && (id === 'bram' || id === 'yara'))
    for (let i = 1; i <= 3; i++)
      fx.add('mark-' + id, x, 20, 240 + i * 116, 74 + i * 28, 14 + i * 7, { alpha: 0.73, grow: 1.24 })
  if (id === 'kavi' && climax)
    for (let i = 0; i < 3; i++)
      fx.add('mark-' + id, x - 55 + i * 34, 137 + i * 214, 250, 621, 17 + i * 3, {
        angle: i * 0.05,
        spin: 0.03,
        alpha: 0.75,
        grow: 0.33,
      })
  if (id === 'vela' && climax)
    for (let i = 0; i < 7; i++)
      fx.add('streak' + id, x, 180, 897, 16 + i * 2, 19 + i, {
        angle: -1.3 + 0.43 * i,
        spin: 0.025,
        grow: 0.45,
      })
  if (full && id === 'nima')
    for (let i = 0; i < 6; i++)
      fx.add(
        'lumenima',
        x + 170 * Math.cos((i * tau) / 6),
        138 + 134 * Math.sin((i * tau) / 6),
        101,
        118,
        53,
        { vy: 4 + i * 0.6 }
      )
}
