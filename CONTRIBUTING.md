# Contributing to Bloodknell

Start from main, use Node 24 and install dependencies with `npm ci`. Run `npm run dev` for a loopback preview. Restart after edits.

Run `npm run package` and `npm run smoke` before submitting a pull request. Include the rebuilt `release/Bloodknell.html` when the playable game changes. Leave ZIPs, temporary captures and raw art out of Git.

For combat changes, add a reproducible test and run `npm run test:balance`. Describe which fighters, controls and devices you tried. Include a screenshot for visible changes. See [the test guide](docs/QA.md) and [the code map](docs/CRAFT.md).

Only contribute material you have permission to share. Report vulnerabilities [privately](SECURITY.md).
