import { chromium, webkit, firefox } from 'playwright-core'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { serve } from './serve.mjs'
export const outputs = '.tmp/captures/'
fs.mkdirSync(outputs, { recursive: true })
export async function harness(browserType = 'chromium', options = {}) {
  const chromiumPath =
    process.env.CHROME ||
    [
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ].find((f) => fs.existsSync(f))
  const host = await serve(0, options.root || process.env.BK_ROOT)
  const gl = !!options.gl
  let browser
  try {
    browser = await { chromium, webkit, firefox }[browserType].launch(
      browserType === 'chromium'
        ? {
            executablePath: chromiumPath,
            args: gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu'],
          }
        : {}
    )
  } catch (err) {
    host.server.close()
    throw err
  }
  console.log(browserType, browser.version())
  const errors = [],
    requests = new Map()
  const make = async (width = 1280, height = 720, touch = false, custom = {}) => {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch && browserType !== 'firefox',
      ...custom,
    })
    page.setDefaultTimeout(7500)
    page.on('crash', () => {
      errors.push('Renderer exited unexpectedly')
      console.error('Renderer exited unexpectedly')
    })
    page.on('request', (request) => {
      const url = request.url()
      if (/^data:|^blob:|^file:/.test(url)) return
      if (!url.startsWith(host.url)) errors.push('External request ' + url.slice(0, 120))
      requests.set(url, (requests.get(url) || 0) + 1)
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push('Bad response ' + r.status() + ' ' + r.url().slice(0, 150))
    })
    page.on('pageerror', (e) => {
      console.error('ERROR', e.message.slice(0, 320), e.stack?.slice(0, 500))
      errors.push(e.message.slice(0, 180))
    })
    page.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('Texture') || m.text().includes('Frame missing')) {
        console.log(m.type(), m.text().slice(0, 220))
        errors.push(m.text().slice(0, 160))
      }
    })
    if (gl) await page.addInitScript(() => (window.__forceRenderer = 'webgl'))
    return page
  }
  return {
    make,
    url: options.standalone ? pathToFileURL(path.resolve('release/Bloodknell.html')).href : host.url,
    errors,
    browser,
    requests,
    async close() {
      await browser.close()
      host.server.close()
    },
  }
}
export const click = (p, act) =>
  p
    .locator('[data-act="' + act + '"]:visible:not([inert] *)')
    .first()
    .click()
export const tap = (p, act) =>
  p
    .locator('[data-act="' + act + '"]:visible:not([inert] *)')
    .first()
    .tap()
export async function shot(p, name, wait = 350) {
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => img.decode().catch(() => {})))
  })
  if (wait) await p.waitForTimeout(wait)
  await p.screenshot({ path: outputs + name + '.jpg', quality: 94, timeout: 9000 })
  console.log('captured', name)
}
