# Nineteenth-century Europe pack implementation plan

> Execute inline on main as requested; one fresh read-only final reviewer.

**Goal:** Deliver illustrated XIX-century Europe deck through the accepted XIII–XVIII pipeline.
**Design:** Europe/Russia, Napoleonic settlement, revolutions and reform, national unification, industrial/scientific development, literature/art/music. Same v3 schema, licensed WebP, short prompts, human descriptions, full scoped periods and hidden starts. Reuse importer/compiler/trainer/browser; no personal DB changes.
**Files:** examples/century19-europe/{bundle.json,media-sources.json,media/,README.md,CONTENTS.md,CREDITS.md,VALIDATION.md}; tests/century19-pack.test.ts and century19-pack-browser.mjs. Scratch builders/research/reports stay in ignored artifacts.
**Constraints:** Napoleon first imperial reign1804–1814 separate from1815; LouisXVIII interrupted, no false continuous reign. FrancisII/I one person/two crowns. WilliamI imperial1871 not Prussian1861; VictorEmmanuelII Italy1861 not Sardinia1849. Britain/Russia full reigns may continue intoXX. Laws distinguished from implementation and discoveries from sole-inventor legends. Shared18 facts/goals preserved; add Napoleon's new scoped property without enabling it in old18 deck. Multiple authors Manifesto Marx/Engels; Capital specifically volumeI. All properties explicit, no approximations forced into exact periods.

## Tasks
- [x] 1. Add failing semantic/mechanics/compatibility tests, research and construct source.
- [x] 2. Acquire and inspect licensed WebP assets, build archive and documentation.
- [x] 3. Full tests/build, standalone3profiles and XII–XIX individual/all combined2profiles, ten-format Chromium/WebKit, fresh review, desktop archive/index, commit and push main.
