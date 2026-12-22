// Purpose-drawn, mirrored as needed for the two sides of the cabinet.
const art = {
  bell: '<path d="M10 4a2 2 0 1 1 4 0M5 17c3-3-1-12 7-12s4 9 7 12l2 2H3zM10 21q2 3 4 0M6 15h4m4 0h4"/><path d="m13 7-2 5 2-1-2 7"/>',
  arcade:
    '<path d="M2 20h20M4 17h16M6 13h12M3 10l2-1 7-5 7 5 2 1zM12 2v3M7 10v3m10-3v3M5 13v4m14-4v4m-9 0v-3h4v3"/>',
  duel: '<path d="m3 3 4 1 11 12-2 2L4 7zM14 19l5-5m-1 4 3 3M14 9l5-6 2 0-1 4-5 5M9 15l-5 5m-1-6 6 6m-6 1 2-1"/>',
  local:
    '<path d="M12 20c0-5-2-7-5-7s-5 2-5 7h10zm1-6c5-3 9 0 9 6h-7M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm10 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>',
  lab: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  book: '<path d="M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2v15M5 8q2-1 4 1m6 0q2-2 4-1m0 4q-2-1-4 1m-6 0q-2-2-4-1"/>',
  settings:
    '<path d="m9 3 1-2h4l1 3 2 1 3-1 2 4-2 2v4l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-4L2 8l2-4 3 1z"/><circle cx="12" cy="12" r="4"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  compress: '<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
  pause: '<path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/>',
  play: '<path fill="currentColor" d="M6 3v18l14-9z"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  check: '<path d="m3 12 6 6L21 5"/>',
  lock: '<path d="M7 10V8a5 5 0 1 1 10 0v2M4 10h16v11H4zM12 14v3"/>',
  cup: '<path d="M6 3h12v5c0 10-12 10-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 16v4m-5 1h10"/>',
  p: '<path d="M6 21v-3l-3-4V7a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v4q3 1 1 4l-3 3v2zM7 7v4m4-5v5m4-3v3m4 1h-7l-2 3 5 1m-9 2h11"/>',
  k: '<path d="m5 3 5 2 4 9 6 1q3 1 1 4H9l-1-3-3 2-3-4 4-4zM6 11l5-3M5 14l8-3m-4 5 5-2"/>',
  s: '<path d="M13 2Q6 7 7 13L4 9q-4 12 7 13c10 1 12-8 7-15l-1 5q-3-3-4-10zM9 20q-1-3 3-6 4 5 2 7"/>',
  block: '<path d="m12 2 9 4q0 12-9 16Q3 18 3 6zm0 4v12M8 8l4-2 4 2"/>',
  grab: '<path d="M11 21 5 14q-2-3-1-4t4 2V6q0-4 3-1v5-7q2-3 3 0v7-6q3-2 3 1v6-4q3-2 3 1v6l-3 7zM8 12l3 3"/>',
  echo: '<path d="M2 20q0-6 5-7a5 5 0 1 1 5 0q6 1 6 7zM16 4q6 5 1 9 5 2 5 6"/>',
  super: '<path d="m12 1-8 13h6l-1 9 11-14h-7z" fill="currentColor"/>',
  reset: '<path d="M3 4v6h6m-6 0A9 9 0 1 1 5 18"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 7h.1M17 7h.1M12 12h.1M7 17h.1M17 17h.1" stroke-width="3"/>',
  save: '<path d="M5 3h14v18l-7-5-7 5z"/>',
  pad: '<path d="M7 6h10q3 0 4 4l2 8c-1 2-3 3-5 0l-2-3H8l-2 3c-2 3-4 2-5 0l2-8q1-4 4-4zm0 3v4m-2-2h4m7 1v.1m2-2v.1"/>',
}
export const icon = (id, cls = '') =>
  '<svg aria-hidden="true" class="icon ' +
  cls +
  '" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
  (art[id] || art.bell) +
  '</svg>'
export function brush() {
  // Mask with a ragged bristle edge along both sides and flecks of dry paint.
  const strokes = [
    'M20 27L92 14 505 1 423 9 576 4 525 13 586 10 542 21 591 19 547 26 565 31 593 33 547 42 573 43 536 51 571 49 554 57 600 55 541 64 575 67 517 71 534 76 485 76 560 81 379 81 8 98 74 88 0 91 24 81 10 82 33 72 2 74 38 60 11 64 26 54 5 52 36 46 20 42 63 34 0 39 128 21Z',
    'M36 18L386 3 140 18ZM238 91L552 78 340 90ZM17 45L4 72 61 49 89 32Z',
  ]
  return (
    '<svg class="brush" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">' +
    strokes.map((d) => '<path fill="currentColor" d="' + d + '"/>').join('') +
    '<path d="M440 16l117-9-85 9M495 64l80-7-29 6M32 76l76-5-74 8M109 18l92-5-64 5" fill="#190a06" opacity=".5"/></svg>'
  )
}
