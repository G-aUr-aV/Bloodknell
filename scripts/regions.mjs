import sharp from 'sharp'
import fs from 'node:fs'
const dir = '.tmp/original/'
export async function regions(stem) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp(dir + stem + '.png')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const labels = new Int32Array(w * h),
    cluster = new Int32Array(w * h)
  const items = []
  let label = 0
  for (let root = 0; root < w * h; root++) {
    if (labels[root] || data[root * 4 + 3] < 128) continue
    label++
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0,
      sumX = 0,
      sumY = 0,
      n = 0
    cluster[n++] = root
    labels[root] = label
    for (let pos = 0; pos < n; pos++) {
      const i = cluster[pos],
        x = i % w,
        y = (i - x) / w
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
      sumX += x
      sumY += y
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue
          const j = i + dy * w + dx
          if (!labels[j] && data[j * 4 + 3] >= 128) {
            labels[j] = label
            cluster[n++] = j
          }
        }
    }
    if (n > 800) items.push({ label, x0, x1, y0, y1, n, cx: Math.round(sumX / n), cy: Math.round(sumY / n) })
  }
  const figures = items.filter((a) => a.n > 8500).sort((a, b) => a.cy - b.cy)
  for (let i = 0; i < figures.length; i += 4)
    figures.splice(i, 4, ...figures.slice(i, i + 4).sort((a, b) => a.cx - b.cx))
  return { figures, items, w, h, labels, data }
}
if (process.argv[1].endsWith('regions.mjs'))
  for (const path of fs.readdirSync(dir)) {
    if (!/-[abcde]\.png$/.test(path)) continue
    const stem = path.split('.')[0]
    const { figures, items, w, h } = await regions(stem)
    console.log(
      stem,
      w,
      h,
      figures.length,
      items.length,
      figures.map((o) => [o.x0, o.y0, o.x1 - o.x0 + 1, o.y1 - o.y0 + 1].join(',')).join('  ')
    )
  }
