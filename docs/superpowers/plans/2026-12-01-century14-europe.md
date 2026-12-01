# XIV century Europe pack implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline; one read-only final reviewer. Work on main per the user's standing preference.

**Goal:** Deliver an illustrated Europe-focused fourteenth-century deck using the same researched, built and verified pipeline as the XIII deck.

**Architecture:** Declarative v3 source under `examples/century14-europe/`. Reuse compatible property meanings from XIII, with explicit office-scoped periods where required. Content remains separate from application code. Shared browser QA should accept either real archive rather than duplicate the ten-format interaction runner.

**Tech Stack:** JSON, Python/Pillow for licensed image conversion, existing TypeScript v3 builder/importer, fake-indexeddb, Chromium and WebKit.

**Spec:** User request “14 век … по тому же пайплайну” following delivery of the approved XIII-century European deck. Preserve European focus, short prompts, full cross-century reigns/wars, readable descriptions, genuine image provenance and supported task diversity.

## Tasks
- [x] Add failing source semantic checks and a reusable browser runner for both historical decks.
- [x] Research/build roughly100 learning objects: events, rulers, literature, philosophy, architecture, painting and music. Use actual sources and explicitly scoped periods; approximate epidemic boundaries remain reference-only.
- [x] Acquire/audit licensed media, encode WebP, save full credits, visually inspect the contact sheet and choose a cover.
- [x] Build and import the real archive; check normal/partial/returning service profiles and combined XII/XIII/XIV compatibility. Test choices, multiple attribution, chronology/period starts, band/endpoint tasks, mapping, conveyor, flip-grid and recall on mobile/desktop.
- [x] Fresh content/format review; resolve findings. Verify tests/build; document results, copy final archive to the desktop current-packs folder, update provenance, commit/push main. Do not modify the user's browser database.

## Review focus
- Black Death/famine date conventions and the geographic scope of their bounds.
- Full Hundred Years' War and Western Schism periods beyond1400.
- Emperor/king/grand-prince offices exposed in the actual prompts, including Charles IV and Dmitry Donskoy.
- Annunciation attributed to Simone Martini AND Lippo Memmi; primary/secondary authors represented honestly.
- Later architectural additions and manuscript editions disclosed; identity quizzes only for identifiable monuments/art, no invented authentic portrait tests.
- Existing XII/XIII property definitions, types, shared identities and format controls remain compatible.

## Results

103 learning members, 174 facts, 29 licensed WebP assets; final archive copied with SHA-256 to the desktop current-packs folder. Focused XIII/XIV checks8/8; full suite617/617; production build passed. Eleven real-service scenarios passed, including combined XII/XIII/XIV. Chromium ten-format full run and XIII runner regression passed. WebKit mobile formats passed in split runs; the long all-ready fixture has a documented conveyor timeout, which does not reproduce in a fresh isolated conveyor run. Independent review findings resolved.
