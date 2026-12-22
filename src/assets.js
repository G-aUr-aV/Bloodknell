// The same build runs from a static directory and from a single offline HTML file.
export const asset = (path) => {
  const pack = window.__packed
  if (!pack) return './assets/' + path
  const val = pack[path]
  // Reuse one URL for a portrait shown in the lineup, HUD and menus. Avoid
  // inserting the full data URL into the DOM each time the selection changes.
  if (val?.startsWith('data:image/') && typeof URL.createObjectURL === 'function') {
    const s = atob(val.slice(val.indexOf(',') + 1)),
      bytes = new Uint8Array(s.length)
    for (let j = 0; j < s.length; j++) bytes[j] = s.charCodeAt(j)
    pack[path] = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
  }
  return pack[path]
}
export const art = (name) => asset('art/' + name + '.webp')
export const landscape = (name) => asset('arena/' + name + '.webp')
export const atlasURL = (id, page) => asset('sprites/' + id + '-' + page + '.webp')
export const soundURL = (name) => asset('audio/' + name + '.mp3')
export function loadImage(src, signal) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const abort = () => {
      img.removeAttribute('src')
      reject(new DOMException('Arena closed', 'AbortError'))
    }
    if (signal?.aborted) return abort()
    signal?.addEventListener('abort', abort, { once: true })
    img.onload = () => {
      signal?.removeEventListener('abort', abort)
      resolve(img)
    }
    img.onerror = () => {
      signal?.removeEventListener('abort', abort)
      reject(new Error('Couldn’t load ' + src.slice(0, 78)))
    }
    img.src = src
  })
}
