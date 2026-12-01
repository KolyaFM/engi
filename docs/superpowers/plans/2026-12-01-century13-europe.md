# XIII century Europe pack implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline. Keep work on main, as requested by the user.

**Goal:** Deliver the agreed Europe-focused thirteenth-century deck, with actual licensed images and tested learning formats.

**Architecture:** A declarative v3 package in `examples/century13-europe/` uses existing date, period-start, reference, text and image learning support. No application behavior or persistence changes are planned. Exact dates and periods generate chronology and interval tasks; uncertain dates remain descriptive. Background facts and secondary authors stay outside deck membership when appropriate.

**Tech Stack:** JSON, Python/Pillow for downloaded image conversion, existing TypeScript importer and task generators, pnpm pack builder, fake-indexeddb and Playwright.

**Spec:** Approved content report in this conversation: western/central/eastern Europe; 44 event candidates, 32 named people, eight books, six monuments, one painting, four concepts. Keep short questions, useful descriptions, full reigns across century boundaries, no invented portrait authenticity or precise dates.

## Tasks
- [x] Add semantic regression checks for scope, sources, full periods, implicit period starts, ambiguous authors and image eligibility. Observe failure before source exists.
- [x] Research/build source: select facts from approved report, preserve existing XII-century shared identities and property meanings, attach per-fact references and descriptions.
- [x] Download licensed Wikimedia images, record authors/licences/source pages, visually inspect a contact sheet, convert all assets to WebP. Only identifiable works/monuments get image recognition; historical illustrations are explicitly contextual.
- [x] Build archive; validate actual import, all learning targets, repeated seeded question generation and mixed XII/XIII import. Exercise real feed profiles plus forced supported task UI on mobile/desktop.
- [x] Review content and validation results, address findings, package sources and report, copy finished archive to desktop current-packs folder, update provenance. Do not mutate personal browser database.

## Results and rulings
- Delivered 96 learning members, 3 reference authors, 147 facts, 29 WebP assets. Historical lead/source audit fetched 86 valid article leads, plus specialist/archive sources at fact level. All image provenance hashes are verified.
- Full suite611 passed; final focused pack tests4 passed; build passed. Actual-archive Chromium test covers ten presentations and persisted mobile answers, plus desktop layouts. All ten WebKit presentations also passed across the first-six and final-four runs; explicit queue/enabled-state waits replace fixed conveyor sleeps.
- Nine production-service scenarios cover standalone novice/partial/returning and both XII/XIII decks separately/together with novice/partial knowledge. Reports stay under ignored artifacts.
- Ruling: precise office scopes must appear in prompts, not only descriptions. Added reusable office-specific period properties, retaining periodStart and band eligibility. Complex generic country questions remain reference-only to avoid rejecting another valid crown or principality.
- Ruling: nested architecture labels are useful self-check information but not mutually exclusive choice alternatives; choice/matching/categorization disabled for that property.
- Review found both office scoping and nested architecture labels; fixed and reviewed again with no remaining actionable findings.
- Ruling: the partial-knowledge simulation must use the same one-switch grouping for a period and its start as the UI. Its former contradictory inputs caused a false declared-known failure. Corrected the two normalization expressions; kept the original no-known-repeats assertion. No production behavior changed.
- Desktop current-packs folder updated, original XII pack preserved. No personal database was accessed or modified.

## Review focus
- Rulers holding several crowns use explicitly scoped period labels; no truncation at 1201 or 1300.
- Periods must enable both the band exercise and implicit start chronology; no duplicate explicit start facts.
- Mixed authorship is represented honestly; no uniquely graded reverse prompt with several correct answers.
- Illustrations do not silently become historical-person portrait knowledge or image-only chronology cues.
- Approximate boundaries, conventional dates and later architectural additions are disclosed, never graded as uniquely precise years.
- Imported together with XII-century deck, shared entities/properties do not conflict or override old exercise choices.
