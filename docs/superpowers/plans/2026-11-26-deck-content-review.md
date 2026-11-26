# Deck content review implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement inline.

**Goal:** Inspect deck objects, facts and question wording from deck settings and copy precise references for requested pack edits.

**Architecture:** Read the current Bundle without database writes. Build a memoized deck content index from membership and facts. Render a full-size view within the existing settings dialog, retaining its selection state and focus handling. Reuse question templates and historical date formatting.

**Tech Stack:** React, TypeScript, existing CSS and KnowledgeImage.

**Spec:** User-approved proposal in the conversation, 2026-11-26. Objects and questions tabs, search and type filters, expandable objects, numbered references and copy buttons.

## Constraints and review focus
- Keep study choices intact when switching views.
- Show linked reference entities separately from deck members.
- Include image-valued facts, nonlearnable facts, disabled questions and period starts.
- Distinguish author templates and generic wording; show actual interpolated examples.
- Support mobile and desktop and large packs without generating study tasks.
- Copy includes deck name, entity/property IDs and text; handle clipboard errors visibly.

## Tasks
- [x] Add tested read-only content index and question previews in `src/services/deck-content-review.ts`. Test membership, references, images, custom prompts, era formatting and disabled fields in `tests/deck-content-review.test.ts`.
- [x] Add `DeckContentReview.tsx` and CSS, integrate entry and back navigation in `DeckPropertySheet.tsx`. Include search, type filter, expand all, numbered copy and accessible focus containment.
- [x] Verify focused tests, build and browser mobile/desktop with real packs. Confirm no persistence mutations, accurate previews and copying. Review final diff.

## Verification
- 40 focused tests passed, including date eras, period starts, deck choices and question templates.
- Production build passed.
- Chromium browser tests passed on the real XII-century, French artists and US states packages at 393px and 1440px. Checked all pack entities, copying, filters, expand/collapse, return navigation, visible focus wrapping and absence of entity/fact/learning writes.
- Independent review findings fixed and rechecked.
- Source pack metadata is queried once on opening; content is lazy-loaded.
