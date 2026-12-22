# Bloodknell art masters

The 52 PNGs in the private art workspace are the original full-resolution paintings for the game’s production art. There are five action sheets per fighter, four paired portrait paintings, six arenas, the title illustration and the brush lettering. Keeping the masters here allows new crops and conversions without another lossy encode.

The original art workspace links `.tmp/original` to `studio/original` for the converters. If you have the masters and the link is removed, recreate it from the project root with `mkdir -p .tmp` followed by `ln -s ../studio/original .tmp/original`. See [the art notes](../docs/CRAFT.md) for details.

The game and both release ZIPs use the smaller finished assets. The PNGs stay in this art workspace. Normal builds never run the converters.

## Fighter reference

[Bloodknell-Fighters.html](Bloodknell-Fighters.html) is an offline reference for a phone or second screen. [Bloodknell-Fighters.jpg](Bloodknell-Fighters.jpg) is the single-page version. Both use the default solo bindings and pull the combos from `src/cast.js` during generation. You can regenerate them with `node studio/roster.mjs` from the project root. The browser check uses the same Chrome installation as `npm run smoke`.
