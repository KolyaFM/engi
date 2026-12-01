# Century decks — world-history expansion

> Execute inline on main, one fresh read-only final review.

**Request/design:** Expand all current XII–XIX decks with the most important non-European events while retaining the European core. No additional Russian material; independent Asian, African and American history, not only European encounters. Preserve names, members, facts, properties, media and progress of existing decks. Do not rename decks: importer matches updates by deck name.
**Content:** 81 memberships/80unique events: early China/India/Japan, Mongol conquests, Mali/Songhay, Aztecs/Incas; Safavid/Mughal/Tokugawa/Qing history; Haiti and American independence; nineteenth-century Latin America, East/SouthAsia, African states and resistance. Approximate state-origin dates stay reference-only with a meaningful text goal. Haiti1791–1804 shared exactly byXVIII/XIX. Full periods and hidden starts remain enabled.
**Files:** Add source examples/century12-world-history from byte-preserved v20archive; update century13–19 sources append-only; curate examples/century-world-expansion/events.json and baseline fingerprints in tests/fixtures; add upgrade/merge/compilation/browser checks and package docs. No new schema or personal DB changes. Browser verification exposed a real shared property-revision collision; fix compiler dependency keys with a red/green interleaving regression, preserving goal IDs and legacy contracts.
**Delivery:** XIIv21-webp and XIII–XIXv2 archives in desktop current-packs folder. Preserve old archives in a named version archive subfolder, update provenance index, commit/pushmain.

## Tasks
- [x]1. Snapshot baseline, write failing regression tests, research and apply additions to eight sources.
- [x]2. Validate standalone/upgrades/reimports/shared goals, preserve original media, regenerate inventories/docs/archives.
- [x]3. Full tests/build, real trainer profiles across8packs/all, browser checks for new global dates and existing mechanics, final review/fixes and desktop delivery.

**Final verification:** 642 tests pass; production build succeeds; 21 isolated importer/trainer profiles pass. Combined eight-pack Chromium passes 13 new-world tasks at mobile/desktop sizes; previous ten formats pass. WebKit reproducer confirms corrected period-band saves; native Windows stress/conveyor limitations are documented separately without claiming a pass. Eight delivered archives match SHA-256; previous versions and provenance index preserved. Fresh read-only review found no blocking issues.
