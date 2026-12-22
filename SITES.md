# Bloodknell for ChatGPT Sites

The playable static site is in **`dist/`**. Its entry point is **`dist/index.html`**. The archive is prepared for a new Site. Registration and publication are separate from this local release.

## Paste into a Sites-enabled chat with the ZIP attached

> Create a new private ChatGPT Site named Bloodknell from the attached Bloodknell-Sites.zip. Unpack the ZIP and use its existing dist folder as the static directory. Keep the entire game, relative paths, art, audio, fonts, licenses and controls intact. The entry point is dist/index.html. This is a complete, buildless static game. Register the new Site and use its assigned project ID with static.directory set to dist. Give the game the full viewport. Check that the title appears, start Training as Miri with Sena as her Echo, land a hit, open Moves, and return to the menu. Deploy privately and share the resulting Site URL with me.

The prompt asks for **private** hosting. Change that word only if a different audience is intended.

## What goes where

- Keep `index.html`, `game.js`, `phaser.js`, `licenses.txt` and the entire `assets/` tree together under `dist/`.
- The Sites workflow assigns the real project ID. There is deliberately no placeholder identity or credential in this ZIP.
- If the chat cannot unpack the archive, extract it locally and point the Sites workflow at the folder containing `dist/`. In Codex, the project root already contains that folder.
- No backend, account system, database, install command or build command is required for the static bundle. All URLs are relative. No third-party service is contacted during play.
- Use the separate `Bloodknell.html` file for offline play. The multi-file copy loads illustrations, stage art, poses and audio on demand.

## After publishing

1. Open the returned URL on the Mac. Select **Quick Fight**, Miri, an Echo, Sena, and Plum Court. Start the fight. Move in with **D**. Tap **J**, **K**, then **A + L**. With Miri on the left, this should land **Broken Rhythm**.
2. Open the same URL in the phone browser. Select **Training**. Use the pad and action buttons together. Rotate once during a lesson. Pause, choose **Move list**, then resume.
3. Play one Arcade fight. Return to the menu, refresh the same browser and choose **Resume Arcade**. If the host blocks storage, the game warns that progress lasts for the current tab.

Sound starts on an interaction. Fullscreen and physical controllers depend on browser and embed permissions. Offline, preview and hosted games each use their browser's own storage. Saves do not travel between them.
