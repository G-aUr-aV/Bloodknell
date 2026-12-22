// Build the two hand-off ZIPs from small, explicit file lists. This keeps
// intermediate artwork, model files, node_modules, local tests and saves out.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const destination = path.resolve('release')
fs.mkdirSync('.tmp', { recursive: true })
const staging = fs.mkdtempSync(path.resolve('.tmp', 'pack-'))
const epoch = new Date('2026-12-21T00:00:00Z')
const selected = ['Bloodknell.html']
const sourceFiles = [
  'src',
  'scripts',
  'studio/roster.mjs',
  'assets',
  'licenses',
  'design',
  'screenshots',
  'tests',
  'docs',
  'README.md',
  'SITES.md',
  '.gitignore',
  '.oxlintrc.json',
  '.prettierrc.json',
  'package.json',
  'package-lock.json',
]
function expand(input) {
  const info = fs.lstatSync(input)
  if (info.isSymbolicLink()) throw new Error('Unexpected link ' + input)
  if (info.isFile()) return [input]
  return fs
    .readdirSync(input)
    .filter((f) => f !== '.DS_Store' && !f.startsWith('._'))
    .flatMap((f) => expand(path.join(input, f)))
}
function archive(label, list, prefix = '') {
  const filename = 'Bloodknell-' + label + '.zip'
  const folder = path.join(staging, label)
  const files = list
    .flatMap(expand)
    .sort()
    .map((file) => {
      const relative = path.join(prefix, file)
      const target = path.join(folder, relative)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.copyFileSync(file, target)
      fs.chmodSync(target, 0o644)
      fs.utimesSync(target, epoch, epoch)
      return relative
    })
  const zip = path.join(staging, filename)
  // The two manifests are small. Passing paths directly avoids opening a
  // stdin pipe, which can leave Info-ZIP waiting for EOF in a sandbox.
  execFileSync('zip', ['-q', '-X', '-8', zip, ...files], {
    cwd: folder,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, TZ: 'UTC', ZIPOPT: '' },
  })
  const size = fs.statSync(zip).size
  fs.renameSync(zip, path.join(destination, filename))
  console.log(filename, files.length, 'files ·', (size / 1048576).toFixed(2), 'MiB')
  selected.push(filename)
}
try {
  archive('Sites', ['dist', 'SITES.md'])
  archive('Source', sourceFiles, 'Bloodknell')
  if (fs.existsSync(path.join(destination, 'Bloodknell-Gameplay.mp4')))
    selected.push('Bloodknell-Gameplay.mp4')
  const sums = selected.map(
    (f) =>
      createHash('sha256')
        .update(fs.readFileSync(path.join(destination, f)))
        .digest('hex') +
      '  ' +
      f
  )
  fs.writeFileSync(path.join(destination, 'SHA256SUMS.txt'), sums.join('\n') + '\n')
} finally {
  fs.rmSync(staging, { recursive: true, force: true })
}
