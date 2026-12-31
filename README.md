# FACET v0.07.1
An idle tower defence game. Free, offline, no accounts, no purchases.

- `npm install`, then `npm run dev` to play locally
- `npm test` runs the test suite, including the pace check
- `npm run bot 14 7` plays 14 runs across 7 careers and prints the pace
- `npx tsx tools/long.ts 30` simulates 30 days of play and prints the progress
- `npm run build` makes the GitHub Pages site in `dist`

**Go live:** push to a `main` branch, then in the repo choose Settings, Pages, Source: GitHub Actions.

| Folder | What lives there |
| --- | --- |
| `src/data` | Upgrades, enemies, ultimates, fusions, perks, cards, labs, tiers. Add content here. |
| `src/sim` | The game rules. No screen code, so the bot, the tests and closed-app runs all use the same rules. |
| `src/render` | Glass artwork and effects, all drawn in code |
| `src/ui` | Buttons, panels and pop-ups |
| `src/game.ts` | Coins, cores, unlocks, leaving and returning |
| `src/save.ts` | Saving, repair, backup, export and import. Raise `SAVE_VERSION` and add a `MIGRATE` step when the save shape changes. |

**Balance knobs:** `waveHp`, `waveDmg`, `waveCash` and `waveCoin` in `src/sim/sim.ts`, and prices in `src/data/upgrades.ts`. Run the bot after any change.
