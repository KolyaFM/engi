# Fifteenth-century Europe pack implementation plan

> Use superpowers:executing-plans inline. One fresh read-only final reviewer. Work on main as requested.

**Goal:** Deliver an illustrated XV-century Europe Engi pack by the established XIV pipeline.
**Architecture:** Declarative v3 JSON, licensed WebP and provenance in examples/century15-europe. Reuse existing meanings and browser runner. No production or personal-database changes.
**Tech Stack:** JSON, Python/Pillow, TypeScript importer/compiler/trainer, isolated Chromium/WebKit.
**Spec:** User asks “давай 15 век” after the XIV package. Same European focus, short questions, descriptions, periods/start chronology, media, compatibility, verification, desktop delivery and main push.

## Global constraints
- Keep cross-century periods complete and shared entities/facts consistent.
- Never conflate discontinuous reigns, claimed crowns or approximate literary/art dates with exact continuous ranges.
- Use genuine licensed images and short non-answer-revealing names.

## Tasks
- [x] 1. Add source regression checks, watch missing-source failures; research and build content with explicit office scopes. Validate with real importer/compiler and combined XIII/XIV/XV imports.
- [x] 2. Acquire images, verify provenance and visual identity, build archive. Write README, CONTENTS, CREDITS.
- [x] 3. Run real-service profiles and previous-pack combinations, full tests/build, browser ten-format flows. Fresh final review; resolve important issues; document limits, copy archive and provenance to desktop; commit/push main.

## Review Focus
- Interrupted Henry VI/Edward IV reigns must not appear as continuous dates.
- Crowns of Isabella/Ferdinand/Maximilian/Ivan must be scoped and shared XV boundary rulers must merge safely.
- Workshop/coauthor attributions must give complete truthful answers.
- Later monumental phases and book illustrations must not imply exact original appearance.
- Dates of invention/discovery, reign accession and cultural creation must not overstate precision.

## Results

125 learning members, 198 facts, 28 WebP assets; desktop archive copied with verified SHA-256. Final pack regressions4/4, full suite621/621, build passed. Thirteen real-service scenarios passed with XII–XV combination. Chromium ten-format full run and WebKit split4/2/4 runs passed mobile persistence and desktop layout. Final review findings fixed; source alias collision caught by browser and covered by a distinct-member regression. No production changes or deferred review findings.
