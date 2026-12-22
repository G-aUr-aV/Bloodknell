import { chromium } from 'playwright-core'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const gpu = process.argv.includes('--gl')
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: gpu ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => console.error(e))
  p.on('console', (m) => console.log(m.type(), m.text().slice(0, 120)))
  if (gpu) await p.addInitScript(() => (window.__forceRenderer = 'webgl'))
  const url = pathToFileURL(path.resolve('.tmp/studio/index.html')).href
  for (let [i, a, b, s] of [
    [1, 'yara', 'izen', 'dusk'],
    [2, 'sena', 'miri', 'garden'],
    [3, 'bram', 'nima', 'tide'],
    [4, 'vela', 'kavi', 'forge'],
  ]) {
    await p.goto(url + '?a=' + a + '&b=' + b + '&s=' + s)
    await p.waitForFunction(() => window.ready, {}, { timeout: 5000 })
    await p.waitForTimeout(180)
    await p.screenshot({ path: '.tmp/studio' + i + '.jpg', quality: 92 })
    await p.evaluate(() => {
      const { game, frame, KEY } = window
      game.fighters[0].x = 850
      game.fighters[1].x = 1050
      frame(KEY.k)
      for (let i = 0; i < 14; i++) frame()
    })
    await p.waitForTimeout(175)
    await p.screenshot({ path: '.tmp/studio' + i + 'k.jpg', quality: 92 })
    if (gpu) break
  }
} finally {
  await browser.close()
}
