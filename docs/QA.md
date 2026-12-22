# Bloodknell release checks

## Try it in a minute

1. Open `release/Bloodknell.html` in a desktop browser. Disconnecting from the network should have no effect. Start **Training** with **Miri** and choose **Sena** as her Echo.
2. Follow the seven lessons, or choose Free Sparring. Start close to your rival. Facing right, tap **J**, **K**, then **A + L** to land Broken Rhythm. Press **M** for the move list. In Frames, compare Miri’s Drumroll with Sena’s Long Winter.
3. Try a Quick Fight on the hosted build with Sena as the lead. Try **L** to vault and **Down + L** for a sweep. Rotate a phone during the match and try steering and striking together. Pause and resume.
4. For a longer check, win the first Arcade fight, go to the menu and refresh. The second fight should be available under Resume Arcade. If storage is denied, the game warns that the run lasts for this tab.

## What ran locally

The test host was Linux ARM64 with Node 24. Browser checks used headless Chrome 159, Playwright WebKit 27.2 and Firefox 162. Some checks operate the visible controls in real time. Other checks deliberately step simulation frames, inject inputs or seed browser state for repeatable coverage.

| Area | Evidence |
| --- | --- |
| Game rules | 47 passing tests across mechanics, presentation, save handling, drills and deterministic replay. Checks include guard levels, simultaneous hits, dash buffering, jumping, projectiles, amplification, partner breaks, all eight training strings and both finisher decisions. |
| Guided practice | 392 combinations of lead, partner and lesson exercised the demo inputs in the simulation. Browser tests checked remapped prompts, illuminated keys, the stick and touch buttons, taking over a demo, returning to the same lesson and a two-repetition combo drill. Demo inputs earned no training credit. |
| Persistence | 336 save and restore cases cover every distinct lead and Echo at each checkpoint including the final choice. Separate cases exercise disabled storage, corrupted keys and invalid rivals. |
| Arcade | Five fights with Miri, using real-time keyboard events on Apprentice. Resumed after refresh, declined overwriting a run, tried a Last Rite and a spare, chose an ending and reopened the record after another refresh. A separate five-fight run used Sena. |
| Solo and local | Keyboard remapping, seven training lessons, high and low guard, restarting, pause menus, frame tables and Quick Fight. Local Versus covers hits by both players, the final choice, replay seeking and speeds, unchanged records after replay, and rematching. |
| Touch | Chromium touch events with multiple contacts completed Sena’s seven drills across rotations, including direction plus attack, a combo break and an Echo. WebKit covered single-touch navigation, rotation, Training and Quick Fight. |
| Controls | A synthetic standard gamepad covered navigation, disconnect, two pads and a phone with a controller for player two. |
| Small displays | 26 menu sizes, including 320 × 568, 568 × 320, square panels, tablets and 1920 × 810. The script checks reachability and selected overlap pairs. Additional captures cover combat, the finishing sequence and result menus on four mobile and tablet sizes. |
| Embedded play | A sandboxed iframe denied storage and controller access. Canvas and WebGL via SwiftShader covered every lead, 24 directional specials, signature strings, Echoes, Knells, stage changes and texture reuse. |
| Interrupted downloads | A deliberately stalled art request displayed partial progress and allowed leaving Training. A failed request exposed Retry and kept Sena selected. The network test intentionally produces a failed request in the browser console. |
| Files | The build check verifies all 202 runtime assets in both outputs, decodes every WebP, checks the bounds of 480 cels, inventories 120 voice clips and checks for remote dependencies. The offline smoke test observed zero network requests and active Web Audio buffers. |
| Audio and preview | A separate decode check read all 142 MP3s with a nonzero audio signal. The optional gameplay reel decoded to 1,352 frames of 1280 × 720 H.264 and 1,081,600 stereo AAC samples per channel at 48 kHz. |

### CPU sample

`npm run test:balance` ran 3,136 seeded CPU fights to one round won, covering all 56 ordered non-mirror pairings and all four levels. All finished, with zero wins by timeout. Median simulated duration was 24.1 seconds. P1 won 1,534 and P2 won 1,602. Rounded individual win rates were 46–53%. This measures the CPU’s decisions. Human matchups, reaction time and competitive balance still need actual players.

### Verification limits

These were local tests. One headless WebKit page closed during a combined test and a Chrome page closed during Arcade. The mobile case passed in isolation and the combined WebKit run passed on repeat. The standalone Chrome rerun won all five fights with 183,213 points and exited cleanly. A separate test restored the interrupted pairing at Fox Pass from a fixture, chose Spare, confirmed the win and reopened the next fight after a reload. The cause of the two isolated page closures remains unknown.

Physical Apple devices, OS-level controller pairing, host permissions and the published Site URL remain unverified. The simulation advances at 60 ticks per second. Actual frame rate depends on browser, hardware and power mode. Battery Saver lowers resolution and particle density.

## Reproduce

Run in the project root after `npm ci`. The browser scripts need a local Chrome or Chromium executable. Use `CHROME` to specify its path. The optional `--webkit` and `--firefox` paths need the matching Playwright engines. No test browser ships with the game. The loopback test server binds to 127.0.0.1 and closes after the script. `BK_ROOT` overrides its static folder, for example to check an unpacked Sites ZIP.

```sh
npm run check
npm run smoke
npm run test:balance
npm run test:layouts
npm run test:controls
npm run test:matrix
node scripts/play.mjs --standalone --demo
node scripts/practice.mjs --standalone
node scripts/matrix.mjs --gl
node scripts/connection.mjs
node scripts/arcade.mjs --miri --standalone
node scripts/play.mjs --webkit --standalone
node scripts/portrait.mjs --webkit --standalone
node scripts/gallery.mjs --firefox --standalone --phone --story
```

For an independent packaging check, run `npm run package` and then `(cd release && sha256sum -c SHA256SUMS.txt)` on Linux or `(cd release && shasum -a 256 -c SHA256SUMS.txt)` on a Mac. Extract the Sites ZIP and compare its `dist/` directory with the build. Extract the source ZIP into a fresh folder, enter its Bloodknell directory, run `npm ci` and `npm run package` and compare the static files and offline HTML. The optional gameplay video is distributed separately.
