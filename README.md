[![Bloodknell title screen with Yara](screenshots/Bloodknell-Title.jpg)](https://github.com/G-aUr-aV/Bloodknell/raw/refs/heads/main/release/Bloodknell.html)

**[Download the offline game](https://github.com/G-aUr-aV/Bloodknell/raw/refs/heads/main/release/Bloodknell.html)** · [Watch gameplay](https://github.com/G-aUr-aV/Bloodknell/raw/refs/heads/main/release/Bloodknell-Gameplay.mp4) · [Fighter guide](studio/Bloodknell-Fighters.jpg) · [Controls](#controls) · [Build and test](#build-and-verify)

# Bloodknell

[![CI](https://github.com/G-aUr-aV/Bloodknell/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/G-aUr-aV/Bloodknell/actions/workflows/ci.yml)

**Eight fighters. Six arenas. One name to bring back.**

At each eclipse the bell of Orra can return one soul. Ring it, and everyone you love forgets you.

<p align="center">
  <img src="screenshots/Miri-and-Sena.jpg" width="49%" alt="Miri challenges Sena at Plum Court">
  <img src="screenshots/Drumroll.jpg" width="49%" alt="Miri launches Bram with Drumroll">
</p>

## Play

Save [Bloodknell.html](release/Bloodknell.html) with **Download raw file**, then open the saved file in a desktop browser. The [gameplay reel](release/Bloodknell-Gameplay.mp4) shows Miri and Sena at Plum Court, four more bouts, and a Last Rite at the Hanging Bell. For phones, run `npm run package` and follow the [Sites instructions](SITES.md).

The source archive contains compiled art, audio, fonts and the game source. Run `npm ci` and `npm run check` there to generate the HTML and `dist/`. The MP4 is a separate optional preview.

**First fight** — Open Training, choose Miri, then Sena as the Echo. Seven prompts teach striking, low and overhead attacks, blocking, a character combo, an assist and a Knell. Use **Show me** or press **V** for a half-speed demonstration. The keys or touch controls light up in sequence. Try the move to earn credit. The game remembers completed training. Reopen Lessons whenever you like.

**Learn one fighter** — Pick a fighter and open **Moves → Practice combo**. Choose your partner. Your fighter will demonstrate their signature string. Each successful attempt adds to the counter and resets the spacing. You can also start this drill from **Pause → Training options → Practice combo**. Reassigning V to a combat action gives it priority over the demo shortcut.

The optional second-screen [fighter guide](studio/Bloodknell-Fighters.html) puts all eight signature combos on one page. It uses the default solo keys. A [printable image](studio/Bloodknell-Fighters.jpg) is available too. To generate these from the source archive, run `node studio/roster.mjs` after building, with Chrome or Chromium installed.

- **Arcade** follows five rivals with four difficulty levels, checkpoint saves and two endings per fighter. Discover both choices and read them again in Records. There is one in-progress run per browser.
- **Quick Fight** lets you choose a lead, partner, rival, rival’s Echo, arena and difficulty.
- **Local Versus** supports a shared keyboard, two standard controllers, or one controller for P2 with a keyboard or touchscreen for P1. Both players use one screen.
- **Training** also has free practice with a standing partner, high guard, low guard, counterattacks or CPU sparring. Change opponent, arena, difficulty and meter in **Pause → Training options**.

After a match, **Replay** opens the last 14 seconds. Watch from the beginning, drag the slider, play at ¼ to 2× speed or return to the result. Use Left and Right for five-second jumps, Up and Down for speed, and Space to pause. A replay lasts until you leave that match’s results.

[See the touch controls during a combo](screenshots/Cold-Front.jpg)

## Controls

| Action | Solo | Local P1 | Local P2 | Standard controller |
| --- | --- | --- | --- | --- |
| Move, jump, crouch | WASD or arrows | WASD | Arrows | D-pad or left stick |
| Strike | J | F | J | X |
| Kick | K | G | K | A |
| Special | L | H | L | Y |
| Guard | Space | Space | / | RT |
| Throw | O | Y | O | B |
| Echo | U | R | U | LB |
| Knell | I | T | I | LT |
| Dash | Left Shift | Left Shift | Right Shift | RB |
| Pause | Esc, P or Enter | Esc | Esc | Start |

On a phone, slide the left pad. Up jumps and Down crouches. Tap the on-screen buttons with the other thumb. The small partner portrait calls an Echo. Short-range attacks can step toward a rival automatically. Change that behavior under **Settings → Step in on touch attacks**. Landscape gives a wider view. Portrait reserves space below the arena for the controls.

Press **M** or tap **Pause → Move list** for the current moves. The **Frames** tab lists windup, active windows and recovery in combat ticks. **Settings → Keyboard layout** lets you rebind each layout. Some physical keyboards drop simultaneous key presses. Try alternate keys or a controller if this happens.

## Fighting

Win two rounds. A round allows 75 seconds of active combat. At time, the higher remaining health percentage wins. A tied round is replayed.

- Tap a direction twice to dash. Press Down + Strike to launch, then jump and kick to follow.
- Every fighter has three specials. Try Special, Back + Special, and Down + Special. Back always means away from your rival. Hold Guard with a special to spend one bar on amplification.
- Standing guard stops overheads. Crouching guard stops sweeps. Guard just before impact for a faster recovery. Throws beat guard. Jump or clash with another throw.
- Call an Echo during a combo to extend it. Use a ready Echo while being hit to spend two full bars on a combo break.
- A Knell uses three bars. At 30% health or lower you can attempt one with insufficient meter once per match. A successful Knell is limited to one per round outside training.
- A regular knockout in the deciding round opens **Last Rite**. Tap Special to finish or Guard to spare. A winning Knell or time decision goes straight to the result. The ending at the bell is a separate decision.

## Build and verify

Use Node 24 and npm. The ZIP packaging step also needs the `zip` program.

```sh
npm ci
npm run check
npm run dev
```

Open [the local game](http://127.0.0.1:4173) and stop the server with Ctrl+C. The development server builds once at launch. Restart it after edits. The check runs lint, tests, both release builds and a byte-for-byte asset comparison.

- `npm run build` writes `dist/` and `release/Bloodknell.html`.
- `npm run package` runs the checks, writes separate Sites and source ZIPs, and lists checksums.
- `npm run smoke` tests the offline file with a local Chrome or Chromium installation. Set `CHROME` to override the executable path.
- `npm run test:balance` runs 3,136 seeded single-round CPU matches.

See [the technical and creative notes](docs/CRAFT.md), [test coverage and limits](docs/QA.md), and [third-party notices](licenses/).
