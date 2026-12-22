// Keep the original layout studies addressable by their six supported fragments.
import assert from 'node:assert/strict'
import { harness } from './browser.mjs'

const host = await harness()
try {
  for (const [fragment, layout, fighter] of [
    ['A1', 'A', 'Yara'],
    ['A2', 'A', 'Izen'],
    ['B1', 'B', 'Yara'],
    ['B2', 'B', 'Izen'],
    ['C1', 'C', 'Yara'],
    ['C2', 'C', 'Izen'],
    ['Z1', 'A', 'Yara'],
    ['', 'A', 'Yara'],
  ]) {
    const page = await host.make()
    const url = new URL('../design/directions.html', import.meta.url)
    url.hash = fragment
    await page.goto(url.href)
    assert.equal(await page.locator('main').getAttribute('class'), layout)
    assert.equal((await page.locator('main h1').textContent()).toLowerCase(), fighter.toLowerCase())
    await page.close()
  }
  assert.deepEqual(host.errors, [])
  console.log('PASS six layout studies and two fallback cases')
} finally {
  await host.close()
}
