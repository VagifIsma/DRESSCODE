# Dress Code development log

## December 28, 2026

The project started with a [product plan](../PLAN.md), [reading edition](../DRESSCODE.html) and a Today concept. The initial goal was a one-minute decision from existing clothes, a local guest wardrobe and a separate sample experience. The web app, installable PWA and mobile builds share one interface. Linux supported Android development. Building and signing iOS requires macOS.

This log records the original preview and its measurements. The linked screens illustrate the English interface. Historic results describe the tested build at that time. See the [December 29 QA report](qa-2026-12-29/README.md) for follow-up work.

### First implementation

- Defined a minimal dress wardrobe, an everyday capsule with a shoe swap and rain without suitable shoes before wiring up the screens. Explanations had to remain useful offline.
- Built Today with three separate examples, personal outfits, swaps, pins, exclusions, laundry, diary and wear corrections. Local selection offers up to three outfits independently of shopping.
- Added 32 illustrations and a form without photos. Manual color changes use original illustration luminance. User photographs retain their actual colors.
- Added on-device city search, hourly forecasts through return time, manual weather and stale-condition handling. Checked date changes and outings across midnight.
- Removed incompatible calls after an initial blank screen in WebView 91. On an isolated Android 12 emulator, opened the start screen and 32-item shelf, built an outfit and verified intent survived force-stop.
- Imported two prepared photos, corrected them manually and reopened offline on desktop Chromium, mobile Chromium, Firefox and WebKit. Added a fitting-room check outside the wardrobe and optional local drafts. Uploaded originals stay out of persistent app storage.
- Tested account services with isolated SQLite and PostgreSQL data. The local server remained private. No real credentials, participant photos, partner feeds or fitting measurements were available. Pilot hypotheses remain unverified.

### Progress against the plan

| Stage | Implemented | Still needed |
| --- | --- | --- |
| A. Design | Transparent assets, separate items, text list, touch, swipe, mouse and keyboard. [Desktop](screens/web.png), [phone](screens/mobile.png), [wardrobe](screens/closet.png), [photo import](screens/photo.png) | In-person usability and accessibility on physical devices |
| B. Foundation | Item model, 32 templates, custom form, laundry, archive, IndexedDB and transfer | Real storage quota checks |
| C. Stylist | Two occasions, duration, dress code, city or manual weather, descriptions, pins, swaps, alternatives and gaps | Tune weights using actual wear feedback. |
| D. Pilot | Intent, confirmation, edit and undo by local date. Diary, favorites, builder, [outfit card](screens/look.png), voluntary event export and cohort counts | Recruit participants, interview them and compare against unaided choice. |
| E. Accounts | API, reconnect sync, guest transfer, conflict resolution preserving deletion, passwords, session revocation and server restore | Public hosting, domain, certificate and ongoing operations |
| F. Photos | Local models, batches of 12, individual and group confirmation, suggestions, crops, optional drafts and purchase checks | Independent household photos and timed manual comparison |
| G. Style | Versioned regional editions, date windows, rollback, bolder styling and hiding tips | Regular editions and market review |
| H. Stores | Import, delta, branches, size, budget, ad labels, payment and full refunds through operator tools | Real partner feed, contract, payment and campaign results. Training data require explicit activation. |
| I. Sizing | Optional measurements, product chart and separate local height and two-view experiment | Real fittings and measurement accuracy. No weight or age inference. |

### Acceptance coverage

Paths below are relative to `tests/`. These checks cover parts of the plan. Some scenarios still require hardware, research or a partner.

| Plan IDs | Checks and files |
| --- | --- |
| T01–T02 | Guest outfit, dress with one pair of shoes and persistence after restart in `stylist.test.ts` and `ui/paths.spec.ts` |
| T03–T04 | Pinned socks, shoe swap, laundry undo and dress-to-separates switch in `stylist.test.ts`, `editorial.test.ts` and `ui/advanced.spec.ts` |
| T05–T07 | Missing rain shoes, stale forecast, manual conditions, midnight and dress-code conflicts in `weather.test.ts`, `stylist.test.ts`, `ui/paths.spec.ts` and `ui/notes.spec.ts` |
| T08 | Eight valid and two damaged files, retry, deletion during processing, editing, confirmation and draft recovery in `ui/journeys.spec.ts`. Quick categories and paired shoes in `ui/recognition.spec.ts` |
| T09–T10 | Two clients and accounts, offline sign-out, photo migration, deletion-aware merges and partial local images in `changes.test.ts`, `server.test.ts`, `ui/advanced.spec.ts`, `ui/account.spec.ts` and `ui/restore.spec.ts` |
| T11–T12 | Daily choices independent of bids and branches, freshness, price and size in `market.test.ts`. Explicit ad requests and hides in `ui/advanced.spec.ts` |
| T13 | Duplicate wear, payment and refund handling in `stylist.test.ts`, `pilot.test.ts` and `market.test.ts`. Reconciled a 31-row sample. |
| T14 | Live edition change, rollback, expiry, disable and caching in `editorial.test.ts` and `ui/advanced.spec.ts` |
| T15 | Focus, keyboard, axe, 320–1920 px widths, short screens, enlarged headings and long names in `ui/paths.spec.ts` and `ui/reflow.spec.ts`. VoiceOver and TalkBack sessions remain open. |
| T16 | Guest transfer and clearing, deletion and applying a current erasure log to an older snapshot in `ui/journeys.spec.ts`, `ui/restore.spec.ts`, `restore.test.ts` and `snapshot.test.ts` |

### Findings and fixes

**Browser behavior.** Firefox could change connectivity state without firing an online event after an offline restore. Rechecking state on focus and while offline adds no network calls. A 64-character wide-letter name once pushed all controls off a 320 × 256 CSS px screen. Full-window scrolling restored editing and back navigation.

**Recognition.** Luminance and contour changes raised color matches from 19 to 29 out of 32. The right item appeared among nearby suggestions in 30 cases. The [comparison](vision-benchmark.json) uses tuning images and cannot predict accuracy on unseen photos. Native Android ONNX Runtime processed a shirt mask in about 2.3 seconds and classified it in about 1.8 seconds in the old emulator. A later import ranked shorts first. Selecting trousers from suggestions preserved both photos. That run took 2.32 seconds for segmentation and 2.18 for classification, excluding gallery and card preparation. Browsers use a separate WebAssembly worker.

**Android recovery.** WebView 91 on Android 12 failed to read a large legacy IndexedDB value after restart. Engineering work on test data produced a JSON backup of five items and one photo. The original record became inaccessible after an engine restart. A reproduced partial record was restored through the system file picker and the photo and diary entry verified. Recovery from device data loss cannot be guaranteed.

Schema v4 splits large values and still opens a wardrobe with missing photo chunks. Account tests recovered server images and whole records without uploading incomplete copies. Guest tests covered rejecting invalid files, cancellation and confirmed JSON replacement. A full emulator reboot preserved six items, two photos, one saved intention, the city, all original IDs and a byte-identical control photo. Nine chunks each held at most 24,576 code units.

**Account recovery.** A PostgreSQL 18 test created two accounts, backed them up, deleted one and restored into a clean database. Replaying the journal left one account, one garment and no sessions.

A catalog card and a saved item once shared a label. The two-device test now waits for the dialog to close after saving. A separate offline reload could lose the reply after a successful write. The client checks connectivity before sending and coalesces reconnection events. The server acknowledges identical content again only when the revision advanced exactly once. Other conflicts retain the user's version choice. A deliberately lost reply was exercised on SQLite in four browser configurations and the same API contract checked on PostgreSQL.

**Rules 1.2.** Consider up to eight ratings over 42 days for similar occasions and temperature differences below six degrees. Shoes and upper layers have independent adjustments. Warmth uses actual wear including swaps. Style and repetition are separate. `ui/preferences.spec.ts` covers diary and exclusion changes. Fabric filters support common names and custom terms. Only explicit sample materials are prefilled. Users can hide items with unknown composition. Pins and removals take priority over accessory suggestions.

**Rules 1.3.** Removable layers can go back on for a cool trip home. A test wardrobe included a shirt, sweater, jeans, three pairs of shoes and a bomber. For office and dinner at 14°C falling to 9°C, the bomber appeared unless in laundry or explicitly removed. A 23°C evening kept the lighter option.

**Rendering.** Six series of three runs isolated shadows, panel blur, hover motion and combinations. The slowest selection response improved from 192 ms to 56 ms by dimming the catalog background without blur while preserving shadows and animation.

### Lab measurements

The [desktop Chromium record](performance-web.json) contains raw readings. Each wardrobe size used five warmups and 40 measurements varying mode, weather, occasion and wear history. Fixtures repeated 32 templates with unique IDs. Timing captured the selection function alone. Item and compatibility checks followed the timer.

Five fresh Chromium profiles per viewport opened Today, chose three items, built an outfit and recorded intent. Client and server shared one machine. The 390 × 844 viewport simulated touch without mobile network delays. Values are p75 across runs.

| Viewport | LCP | CLS | Longest interaction | IndexedDB write | Outfit paint with write |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1440 × 900 | 248 ms | 0.0007 | 64 ms | 10.6 ms | 65 ms |
| 390 × 844 | 220 ms | 0 | 48 ms | 22.5 ms | 65 ms |

Paint ran from click through decoding three images and two browser frames, including persistence. Interaction events had a 16 ms minimum. These measurements exclude field INP, model loading and image processing.

The [Android 12 emulator run](performance-android.json) used the installed app's WebView 91. Both engines received the same built selection function. Values show median / p95 in milliseconds.

| Items | Chromium 161 on Linux | Android 12 emulator |
| ---: | ---: | ---: |
| 5 | 0.1 / 0.2 | 0.7 / 1.3 |
| 30 | 3.4 / 9.1 | 5.4 / 28.5 |
| 150 | 10.4 / 31.8 | 22.8 / 75.8 |
| 500 | 11.3 / 31.5 | 37.3 / 95.2 |

Both lab runs met the 300 ms target for 150 items. A physical reference phone still needs testing.

### Release checks

- An in-place Android 12 emulator upgrade preserved the day's outfit, six garments, two photos, city and diary entry. The control photo matched again. Two local Android tests and an emulator resource check ran. The APK used a test signature.
- iOS checks covered permissions, Swift package structure, assets, models and embedded UI. No signed IPA, Mac build or physical iPhone or iPad test was available.
- In Chromium 161 with December 28 fixed, the original desktop reference matched. Of 329,160 mobile pixels, 23 on Today and 75 in Wardrobe differed by over 12 in a channel. This measured stability against the original build's own references.
- The offline [Studio](STUDIO.md) file went through store, editorial and pilot workflows in Chromium, Firefox and WebKit at ten widths from 320 to 1440 px. Checks included loading files, applying a delta, duplicate events, a full refund, filters, downloads, reopening an edition, rule ordering, rejecting a personal backup and resetting. No HTTP requests were observed. Chromium axe checks passed after correcting metrics list markup.
- Type checking, ESLint and 49 logic, storage and server tests passed. All 35 browser scenarios passed in four configurations, 140 cases without skips or individual retries in the final series. The [verification record](verification.json) lists cases, configurations and times. Its `safari` project means mobile WebKit on Linux.
- A separately extracted Linux x86-64 package used bundled Node.js for five more Chromium journeys covering PNG export, swap and wear confirmation, two account sessions, offline reopening and fabric exclusions with warmth feedback. Operator checks covered SQLite snapshot and restore, stock import, duplicate payments yielding one fee, full refund, campaign pause, downloaded edition validation and five fictional pilot reports. Extracted site and Studio files matched the originals.
