# Designing Bloodknell

## Why the city fights

The drowned city of Orra has a bargain. A victor can ring its bell to bring one soul back, at the cost of being forgotten by everyone they love. Two lines before each bout show how the people of Orra are connected. One of the 28 pairings lets the bell warden hear from the drummer who played at his daughter’s wedding. She saved him a seat. He never arrived.

The winner’s immediate decision to finish or spare a rival is independent of the final choice at the bell. Each lead has two written conclusions. The game keeps the story in the character selection, pre-fight exchanges and endings so that rematches can start immediately.

## Reading the cast

Start close. In this table, **Back** means away from your opponent. The keys use the default solo layout. The final Back + L is a single simultaneous input.

| Fighter | Signature string | Special / Back / Down | Knell / Last Rite |
| --- | --- | --- | --- |
| Yara · Boxing | Rush Hour · J J L | Redline / Slipstream / Fault Line | The Last Delivery / Scarlet Funeral |
| Izen · Open palm | Dead Calm · J K L | Undertow / Still Water / Riptide | Sea of Names / The Ninth Wave |
| Bram · Wrestling | Dockworker · J J (Back + L) | Furnace Ram / Keelhaul / Foundry Quake | Iron Cathedral / The Deep Anvil |
| Vela · Mantis | Loose Thread · J J L | Silk Cut / Blind Side / Widow’s Waltz | Thousand Threads / Unspooled |
| Miri · Twin tonfa | Broken Rhythm · J K (Back + L) | Drumroll / Offbeat / Petal Wheel | Festival of Sparks / Petal Storm |
| Sena · Bo staff | Cold Front · K J (Back + L) | Fox Vault / Long Winter / Whiteout | Snowblind / Winter’s Mercy |
| Kavi · Taekwondo | Cloud Step · K K L | Twin Thunder / Updraft / Lightning Heel | Storm Chaser / Thunder Burial |
| Nima · Tai chi | Still Heart · J J L | Wisp / Drift Lantern / Jade Pillar | Choir of Orra / Quietus |

Miri hides the final overhead behind two fast beats. Her close-range specialty is keeping the opponent busy while her partner enters. Sena can make space with her staff, earn extra damage near its tip and vault over a sweep. They work together because Fox Vault hits high while Miri threatens low.

## Combat and presentation

- **Phaser 3.90** renders the fight. Its scene, texture manager, animation loop and pooled images handle the arena. The app chooses WebGL when the capability check succeeds and Canvas on machines without a suitable GPU. The menus and input surface are HTML. A finger can steer while another attacks.
- **A fixed 60 Hz combat clock** gives each move explicit startup, hit windows and recovery. Inputs are buffered through hit stop. Attack windows are gathered before resolving trades. The CPU chooses from a delayed history of positions and poses. Four difficulty settings change its reaction time and tactics.
- **Replays** record input bits and the touch approach setting, reconstruct a fresh match and skip the CPU and record-writing path. Seeking rebuilds recent visual events. A replay is local to the current result.
- **Training** runs the examples through the same combat code as a player. Show me slows input timing by half and highlights each chord on the current control layout. A manual input takes over. Only the player can earn lesson credit. Practice combo repeats a single fighter’s signature string and counts successful attempts.
- **Movement** uses 480 full-body illustration cels. Each fighter has an independent stance rhythm, attack poses, move timings, camera choreography and victory sequence. The 60 Hz clock advances positions and effects between authored poses. Some reactions share drawings within one fighter.
- **Weather, impact marks and sound** support the attack. Each fighter has a separate emblem, debris texture and signature sound. The audio mix has separate music, voice and effects controls. Reduce Motion removes camera shake, flashes and animated overlays. Battery Saver reduces render size and particles.
- **Persistence** uses `bloodknell.v1` in local storage. Corrupt key layouts and invalid opponent lists fall back to usable values. On a host that blocks storage, the current tab keeps its own progress in memory. There is no cloud sync, analytics, multiplayer service or runtime AI request.

## Where to work

| Change | Files |
| --- | --- |
| Roster, backstories, rivalries, dialogue, endings | `src/cast.js` and `src/story.js` |
| Moves and assist data | `src/moves.js` |
| Guard, contact, projectiles, rounds, cinematic damage | `src/fight.js` |
| CPU decisions | `src/cpu.js` |
| Pose selection and camera action | `src/poses.js`, `src/choreo.js` and `src/arena.js` |
| Procedural effects | `src/effects.js` and `src/signatures.js` |
| Controls, display and training | `src/input.js`, `src/keys.js`, `src/hud.js` and `src/guide.js` |
| Menus, transitions, layout and saves | `src/screens.js`, `src/main.js`, `src/ui.css` and `src/profile.js` |
| Rematch playback | `src/replay.js` |
| Playback of sound and music | `src/audio.js` |
| Static and offline output | `scripts/build.mjs` |

## Art and audio

The release uses original OpenAI-generated fighter illustrations, separate action sheets, environments and a lettering treatment. The direction comparison in `design/Directions.jpg` shows the earlier portrait, file and lineup studies. The portrait approach keeps faces large on small displays while leaving room for a full roster.

Final images, atlases, font files and recordings live in `assets/`. The build needs none of the studio tooling below. The source ZIP includes their scripts as a reference. Original PNG masters and speech-model weights are excluded from the ZIP.

- The illustration converters read PNG masters in `.tmp/original/` in an art workspace. `scripts/regions.mjs` identifies individual cels, and `scripts/atlas.mjs` packs the rendered poses and foot anchors. Five pages per fighter keep each texture below 2048 pixels on either side.
- The three score loops and eleven Foley samples are synthesized from oscillators, noise and percussion in `scripts/score.py`. `scripts/timbres.py` adds the eight character cues. Both use NumPy, SciPy and lameenc.
- The 120 voice assets were synthesized offline from `src/story.js` using [Kokoro 82M ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), with phonemizer, eSpeak, ONNX Runtime and the audio tools above. The app plays finished MP3s. A marked change in the length of a line should be checked on the Versus screen. The timing calculation assumes mono 64 kbps voice files.
- The optional gameplay video uses `node scripts/capture.mjs` after building and `python3 scripts/reel.py` with PyAV, NumPy and SciPy. Six staged, legal two-player input sequences drive the real build. The browser clock is stepped for consistent capture. Each displayed fight frame comes from the browser. The audio edit places the same game cues over one continuous score.

## References and notices

The partner and launcher design took inspiration from [the PlayStation interview on assists](https://blog.playstation.com/2023/06/09/mortal-kombat-1-ps5-hands-on-report-and-ed-boon-qa/) and [Xbox Wire’s hands-on report](https://news.xbox.com/en-us/2023/06/08/mortal-kombat-1-kameo-fighters/). The touch layout was informed by a review of [WB Games’ mobile guide](https://mortalkombatgamessupport.wbgames.com/hc/en-us/articles/360001902268-Beginner-Guide). Bloodknell’s characters, setting, dialogue, move names, artwork, score, interface and rules are original to this project.

[Phaser](https://phaser.io/oss/docs/phaser/concepts/gameobjects/sprite) and EventEmitter3 notices, and the open font licenses for Barlow, Barlow Condensed and Cinzel, ship in `licenses/`, `dist/licenses.txt` and the offline HTML.
