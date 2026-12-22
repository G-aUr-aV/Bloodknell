/* Lossy web encodes of the original PNG illustration masters (art workstation only). */
import sharp from 'sharp'
import fs from 'node:fs'
const source = '.tmp/original/'
const targets = ['yara-izen', 'bram-vela', 'kavi-nima', 'miri-sena']
for (const file of fs.readdirSync(source)) {
  const stem = file.replace('.png', '')
  const path = source + file
  if (targets.includes(stem)) {
    const { width, height } = await sharp(path).metadata()
    const half = Math.floor(width / 2)
    console.log(file, width, height)
    for (const [idx, id] of stem.split('-').slice(0, 2).entries()) {
      const fragment = sharp(path).extract({
        left: half * idx + 5,
        top: 2,
        width: half - 10,
        height: height - 4,
      })
      await fragment
        .clone()
        .resize({ width: 850, withoutEnlargement: true })
        .webp({ quality: 91 })
        .toFile('assets/art/' + id + '.webp')
    }
  } else if (['dusk', 'garden', 'forge', 'tide', 'summit', 'vault'].includes(stem)) {
    await sharp(path)
      .webp({ quality: 90 })
      .toFile('assets/arena/' + stem + '.webp')
  } else if (['logo', 'key'].includes(stem)) {
    await sharp(path)
      .resize({ width: stem === 'logo' ? 1280 : 1900, withoutEnlargement: true })
      .webp({ quality: 92, alphaQuality: 90 })
      .toFile('assets/art/' + stem + '.webp')
  }
}
