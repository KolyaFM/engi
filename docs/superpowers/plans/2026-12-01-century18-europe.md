# Eighteenth-century Europe pack implementation plan

> Use superpowers:executing-plans inline, one fresh read-only final reviewer, main per standing user preference.

**Goal:** Deliver an illustrated XVIII-century Engi Europe pack by the accepted XVII pipeline.
**Architecture:** Declarative v3 bundle, licensed WebP/provenance/docs under examples/century18-europe. Reuse existing importer/compiler/trainer and historical browser runner. No production/personal DB changes.
**Tech Stack:** JSON, Python/Pillow, TypeScript/node:test/fake-indexeddb, Chromium/WebKit.
**Spec:** User asks “давай18век” after XVII. European focus with Enlightenment, revolutions, major wars, rulers, science, literature, art and classical music; short questions, full scoped periods, derived starts, real media and previous-pack compatibility; desktop delivery and main push.

## Constraints / review focus
- Mary Theresa rules Habsburg hereditary lands; Joseph II imperial title begins1765, not sole government1780.
- Anne and George III cross changes of state title; grade full monarchy, not a false Great Britain-only interval.
- Peter III calendar boundary and interrupted Philip V/Augustus II must not become false exact continuous reigns.
- Encyclopedie editors are editors, not the only authors. Lyrical Ballads has two credited authors.
- Industrial revolution and Enlightenment do not acquire artificial exact boundaries; artwork versions, shared XVII facts and primary portraits remain honest.

## Tasks
- [x] 1. Add failing semantic tests; research/build source, standalone declarations, scoped periods, musical composer relation, previous-goal/reimport compatibility.
- [x] 2. Acquire licensed media, inspect identities/versions and readable crops; build archive and contents/credits.
- [x] 3. Full tests/build, normal/partial/returning service and XII–XVIII combination, ten-format Chromium/WebKit flows, fresh review/fixes, desktop archive/provenance, commit/push main.
