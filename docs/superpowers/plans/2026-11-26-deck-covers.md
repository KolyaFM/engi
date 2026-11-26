# Deck covers implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline.

**Goal:** Allow an optional dedicated deck cover, retaining automatic selection from deck images, and update the US states pack with a flag photograph and readable bilingual nicknames.

**Architecture:** A deck-owned image descriptor stores a local URL, license and source. It never creates an entity or learning media row. V3 `deck.cover` accepts `{file,license,sourceUrl?}`, omission preserves an existing cover and null restores automatic selection. A shared file-path collector covers entity images and the optional cover. Existing IndexedDB deck rows require no indexed schema migration.

**Tech stack:** Existing React/TypeScript, v3 validation and importer, Cache Storage.

**Spec:** User request in conversation. Automatic image unless an explicit pack cover exists, dedicated US flag photograph for states, English nicknames followed by understandable Russian translations.

## Tasks
- [x] Add regression tests for optional/explicit/cleared covers, shared files, old packs, unchanged learning targets, import/build, backup and deletion lifecycle.
- [x] Extend deck type, validators, shared package file collection and semantic importer. Use cover in deck presentation. Preserve existing automatic image selection.
- [x] Include cover bytes in backups and cover references in cache cleanup. Document package syntax and architecture.
- [x] Download a licensed flag photograph, build the updated states pack with shortened questions, improved translations and explicit date-format settings from the audit.
- [x] Verify tests/build/browser. Update actual-pack folder.

## Validation and delivery
- `pnpm test`: 608/608 passed. After the review fix, all six focused cover tests passed, including restore rollback on conflicting review history.
- `pnpm build` passed. Real states archive imports with 100 entities, 100 learning media rows, 50 deck members and one separate cached cover file. Mobile/desktop browser rendering and the content-review browser flow passed.
- Review found a missing cover reference check in backup rollback; fixed with a regression reproduced before the fix.
- Updated `usa-50-states-v4-cover-and-nicknames.engi` in the desktop current-packs folder, preserving the original source archive.
- Background update of the personal localhost database was attempted through the existing HMR connection, but no browser claimed the job within 120 seconds. No personal database mutation or backup occurred; the temporary hook and bridge were removed. The prepared archive remains available for import.

## Review focus
- No cover-only learning entities, media or targets.
- Covers survive backup restoration and remain while any deck uses their bytes.
- No repeated package scans on rendering; no cover-driven progress invalidation.
- Reimport preserves existing deck settings and user edits.
- Photo credit/license stored in the pack, original pack preserved.
