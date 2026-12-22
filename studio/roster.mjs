// Render the same cast and input strings used in the game as a second-screen reference.
// Run from the project root with node studio/roster.mjs. The HTML opens offline.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { cast, ids } from '../src/cast.js'
import { keyMap, keyLabel } from '../src/keys.js'
import { harness } from '../scripts/browser.mjs'
const order = ['miri', 'sena', 'yara', 'izen', 'bram', 'vela', 'kavi', 'nima']
if (ids.some((id) => !order.includes(id))) throw new Error('Update the reference order for the new roster')
const encode = (key, type = 'image/webp') =>
  'data:' + type + ';base64,' + fs.readFileSync('assets/' + key).toString('base64')
const portrait = (id) => encode('art/' + id + '.webp')
const font = (id) => encode('font/' + id + '.woff2', 'font/woff2')
const keys = keyMap(0)
const button = (k) => '<kbd>' + keyLabel(keys[k]) + '</kbd>'
const chord = (k) => (k === 'b' ? '<kbd>Back</kbd> + ' + button('s') : button(k))
const commands = (c) => c.string.map((key) => '<span>' + chord(key) + '</span>').join('<i></i>')
const body = order
  .map((id) => {
    const c = cast[id]
    return `<article style="--hue:${c.color}">
 <img alt="" src="${portrait(id)}">
 <div class="name"><h2>${c.name}</h2><b>${c.style}</b></div>
 <div class="command"><strong>${c.combo}</strong><div>${commands(c)}</div></div>
 </article>`
  })
  .join('')
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Bloodknell · Signature combos</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
@font-face{font-family:ImpactText;src:url(${font('black')}) format("woff2")}
@font-face{font-family:Condensed;src:url(${font('condensed')}) format("woff2")}
:root{background:#120a0c;color:#fff0d3;--u:1vw;--gold:#ffd48b;color-scheme:dark}
*{box-sizing:border-box;font-weight:normal}
body{margin:0;font:calc(1.28 * var(--u))/1.18 Condensed, sans-serif;text-transform:uppercase;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #bc402f;padding:.7em 2em;background:radial-gradient(ellipse at 18% 120%,#550e0f,#1a0a0b 52%,#0d080b);gap:1em}
header img{width:21%; height:auto;margin-left:-.2em}
h1,h2{margin:0;font-family:ImpactText;line-height:.96;transform:skew(-6deg)}
h1{font-size:2.16em;margin-bottom:.18em}
p{margin:0;letter-spacing:.05em;color:#ecbf8c;font-size:.88em}
header section{border-left:1px solid #efbd835c;padding-left:1.8em}
aside,aside span,.command div,.command span{display:flex;align-items:center;gap:.4em}
aside{gap:1.34em;font-size:1.05em;letter-spacing:.025em}
aside span{gap:.48em}
kbd{color:#fff1d7;display:inline-grid;place-items:center;padding:.1em .36em;min-width:1.48em;height:1.58em;line-height:1;font-family:Condensed;font-size:1em;background:linear-gradient(120deg,#351b14,#190e0c);border:1px solid #ffda9b9c;box-shadow:0 .1em #986547;border-radius:.16em;white-space:nowrap}
main{display:grid;grid-template-columns:repeat(4,1fr);gap:2px;background:#130608}
article{isolation:isolate;aspect-ratio:.95;position:relative;overflow:hidden;padding:0 1em .95em;display:flex;flex-direction:column;justify-content:flex-end;gap:.7em;background:#170d0e}
article img,article:after{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;object-position:50% 35%}
article:after{content:'';z-index:-1;background:linear-gradient(0deg,#100709 2%,#100709ee 11%,#18090dc9 20%,transparent 45%),linear-gradient(45deg,#1a070b83,transparent 45%)}
.name,.command{display:flex;align-items:baseline;justify-content:space-between;gap:.35em;text-shadow:.08em .12em .24em #170603}
h2{font-size:2.82em;margin-left:-.015em}
b{font-size:1.08em;letter-spacing:.05em;max-width:60%;text-align:right}
.command{align-items:center;border-top:1px solid #ffddad42;padding-top:.65em}
.command strong{font-size:1.05em;letter-spacing:.005em;color:var(--gold);white-space:nowrap}
.command div{font-size:.89em;gap:.33em}
.command span{gap:.25em}
i{display:inline-block;width:.47em;height:.47em;border-right:.11em solid var(--gold);border-top:.11em solid var(--gold);transform:rotate(45deg);margin:0 .2em 0 .06em}
article:before{content:'';position:absolute;bottom:0;left:0;width:100%;height:.21em;background:linear-gradient(90deg,var(--hue),transparent)}
footer{display:flex;align-items:center;justify-content:center;gap:1.4em;padding:.94em .5em 1.05em;background:#10080a;letter-spacing:.052em}
footer span{color:var(--gold)}
@media screen and (max-width:940px){
  :root{--u:2vw}
  header{flex-wrap:wrap;padding:1em 1.5em;gap:.8em}
  header img{width:35%}
  header section{padding-left:.9em}
  aside{justify-content:space-between;width:100%;padding-top:.7em;border-top:1px solid #ffddad42;font-size:1.12em}
  h1{font-size:2em}
  main{grid-template-columns:repeat(2,1fr)}
  footer{flex-direction:column;gap:.4em;text-align:center;font-size:1.14em;letter-spacing:.02em}
}
@media screen and (max-width:540px){
  body{font-size:clamp(13px,3.7vw,19px)}
  article{aspect-ratio:.77;padding:0 .65em .8em;gap:.53em}
  article img{height:86%}
  article:after{background:linear-gradient(0deg,#100709 16%,#100709de 28%,transparent 53%)}
  .name{align-items:center}
  h2{font-size:1.86em} b{font-size:.85em;letter-spacing:.01em}
  .command{flex-direction:column;align-items:flex-start;gap:.44em;padding-top:.42em}
  .command strong{font-size:1em}
  header{padding:1em .8em;gap:.6em}
  header img{width:38%}
  header section{padding-left:0;border:0}
  h1{font-size:1.53em}p{font-size:.72em}
  aside{gap:.6em;font-size:.95em}
  footer{padding:1.25em;font-size:1em}
}
@page{size:landscape;margin:7mm}
</style></head>
<body><header>
<img src="${portrait('logo')}" alt="Bloodknell">
<section><h1>Signature combos</h1><p>Start close. Tap in order from left to right.</p></section>
<aside><span>${button('p')} Strike</span><span>${button('k')} Kick</span><span>${button('s')} Special</span><span><kbd>Back</kbd> Hold away</span></aside></header>
<main>${body}</main>
<footer><span>Solo controls</span>For Back + ${keyLabel(keys.s)}, hold away from your rival as you press Special.<span>Moves &nbsp; › &nbsp; Practice combo</span></footer>
</body></html>`
const file = path.resolve('studio/Bloodknell-Fighters.html')
fs.writeFileSync(file, html)
const h = await harness('chromium')
try {
  const p = await h.make(1920, 1280)
  await p.goto(pathToFileURL(file).href)
  for (const width of [1920, 980, 768, 541, 540, 390, 320]) {
    await p.setViewportSize({ width, height: width < 1000 ? 880 : 1280 })
    await p.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (i) => i.decode()))
    })
    const { height, over } = await p.evaluate(() => ({
      height: document.body.offsetHeight,
      over: Array.from(document.querySelectorAll('header,.command,aside,.name,article,footer,body'))
        .filter((el) => el.scrollWidth > el.offsetWidth + 2)
        .map((el) => [
          el.localName,
          el.className,
          el.scrollWidth - el.offsetWidth,
          el.textContent.slice(0, 20),
        ]),
    }))
    console.log(width, height, over)
    if ([1920, 390, 320].includes(width)) {
      const label =
        width === 1920 ? 'studio/Bloodknell-Fighters.jpg' : '.tmp/captures/roster-' + width + '.jpg'
      await p.setViewportSize({ width, height })
      await p.screenshot({
        path: label,
        quality: 95,
        fullPage: true,
      })
    }
  }
  if (h.errors.length) throw new Error(h.errors.join('\n'))
} finally {
  await h.close()
}
