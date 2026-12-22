import { chromium } from 'playwright-core'
import sharp from 'sharp'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--disable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await p.goto(pathToFileURL(path.resolve('design/directions.html')).href)
  let composites = []
  for (const [index, id] of ['A', 'B', 'C'].entries()) {
    const base = index * 454
    const label = ['A   /   Corner portrait', 'B   /   Fighter file', 'C   /   Full lineup'][index]
    composites.push({
      left: 18,
      top: base + 7,
      input: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1360" height="40"><text font-size="20" font-family="DejaVu Sans" fill="#efc981" x="0" y="24">' +
          label +
          '</text></svg>'
      ),
    })
    for (let n = 0; n < 2; n++) {
      await p.evaluate(([id, second]) => window.show(id, second), [id, n > 0])
      await p.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(Array.from(document.images, (i) => i.decode()))
      })
      const screenshot = await p.screenshot({ path: '.tmp/dir' + id + n + '.jpg', type: 'jpeg', quality: 92 })
      composites.push({
        input: await sharp(screenshot).resize(704, 396).png().toBuffer(),
        left: 16 + n * 716,
        top: base + 44,
      })
    }
  }
  await sharp({ create: { width: 1452, height: 1360, channels: 3, background: '#171415' } })
    .composite(composites)
    .jpeg({ quality: 90 })
    .toFile('design/Directions.jpg')
} finally {
  await browser.close()
}
