/**
 * Pack full illustrated poses into atlas rows without distorting the art.
 * This is an offline import tool. Builds use the checked-in final WebPs.
 */
import sharp from 'sharp'
import fs from 'node:fs'
import { regions } from './regions.mjs'
const to = 'assets/sprites/'
const list = process.argv.slice(2)
for (const id of list) {
  const cells = []
  for (const page of 'abcde') {
    const stem = id + '-' + page
    if (!fs.existsSync('.tmp/original/' + stem + '.png')) continue
    const { w, h, data, labels, figures } = await regions(stem)
    if (figures.length !== 12) {
      console.error(stem, figures)
      throw new Error('Check layout for ' + stem)
    }
    const row = []
    for (const f of figures) {
      const pad = 4,
        x = Math.max(0, f.x0 - pad),
        y = Math.max(0, f.y0 - pad)
      const cw = Math.min(f.x1 + pad + 1, w) - x,
        ch = Math.min(f.y1 + pad + 1, h) - y
      const tile = Buffer.alloc(cw * ch * 4)
      for (let j = 0; j < cw * ch; j++) {
        const u = x + (j % cw),
          v = y + Math.floor(j / cw),
          at = v * w + u
        // Preserve antialiasing near the edges and reject unrelated ink in the gutter.
        if (!data[at * 4 + 3]) continue
        if (labels[at] !== f.label) {
          let near = false
          for (let dy = -2; dy <= 2 && !near; dy++)
            for (let dx = -2; dx <= 2 && !near; dx++) near = labels[at + dx + dy * w] === f.label
          if (!near) continue
        }
        tile.writeUInt32LE(data.readUInt32LE(at * 4), j * 4)
      }
      const scale = 0.9
      const width = Math.round(cw * scale),
        height = Math.round(ch * scale)
      const input = await sharp(tile, { raw: { width: cw, height: ch, channels: 4 } })
        .resize(width, height)
        .png()
        .toBuffer()
      row.push({ cw, ch, width, height, input, offset: Math.round((f.cx - x) * scale) })
    }
    const maxH = Math.max(...row.map((v) => v.height)) + 2
    const maxW = Math.max(...row.map((v) => v.width)) + 2
    const sourceW = maxW * 4,
      sourceH = maxH * 3
    const part = []
    for (let i = 0; i < row.length; i++) {
      const { input, width, height, offset } = row[i]
      const left = (i % 4) * maxW + 1,
        top = Math.floor(i / 4) * maxH + 1
      part.push({ input, left, top })
      cells.push([left, top, width, height, offset])
    }
    const result = await sharp({
      create: { width: sourceW, height: sourceH, channels: 4, background: '#00000000' },
    })
      .composite(part)
      .webp({ quality: 86, alphaQuality: 79, effort: 5 })
      .toFile(to + stem + '.webp')
    console.log(stem, result.width, result.height, Math.round(result.size / 1024) + 'K')
  }
  fs.writeFileSync(to + id + '.json', JSON.stringify(cells))
}
