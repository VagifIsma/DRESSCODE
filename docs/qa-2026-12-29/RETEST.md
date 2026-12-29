# Dress Code retest · December 29, 2026

The [three original reviews](README.md) describe the build before the update. The retest used isolated profiles. All ten [acceptance checks](retest.json) passed. The recorded prompts, labels and results have been translated into English.

## Retest findings

| Scenario | Conditions and outcome |
| --- | --- |
| Empty wardrobe | With height and fit saved, the tester swiped right, skipped an outfit, used undo, reloaded and opened a liked outfit. The wardrobe stayed empty. |
| Multiple angles | The local model grouped a hoodie illustration with a mirrored copy bearing an added graphic. The tester separated and regrouped the images, changed the cover and added and removed a third view. A real photo of the back of a garment with a different print still needs a field test. |
| Two older item records | The tester imported two records with three photos, merged them and reloaded. One item remained with all three views. |
| Day description and sizes | The ten checks covered cold weather, warmer conditions, exclusions and switching between clothing and shoe sizes. The size checks used a simulated partner response. Users never saw these test products. |
| Shopping | In a mobile Chromium viewport, “I want to wear a hoodie. I’m going for a walk and it’s +14 outside” returned a hoodie, joggers and sneakers. From the outfit, the tester opened a hoodie search in Baku, set a test location and enabled “In stock.” Photos loaded, the store link opened and a 1 ₼ budget returned no results. |
| Storefront connection lost | During a network error, the map still showed store locations, distances from the selected point and a source link. The app hid prices and quantities. |
| Recovery | A fix cleared a damaged local photo warning that had persisted after restoring a wardrobe from backup. The tester damaged part of a photo, reloaded and restored the backup. |

## Baku inventory at the time of the retest

Five public Wolt storefronts returned 185 recognized listings. Decathlon had 44, Tudors 47, Meshque 63, Neftçi 13 and Sabah 18. Meshque published quantities for 18 items. Its [M–L hoodie](https://wolt.com/en/aze/baku/venue/meshque-azerbaijan/hoodi-qolsuz-tund-qirmizi-m-l-itemid-622633bfdb2049ab25922ff0) was listed at 46 ₼ with 2 available for online orders. Prices and quantities change. These pages could not confirm stock on store shelves.

[Original map screenshot](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/screens/baku.png) · [Map sources and updates](../OPERATION.md)

## Repeat the checks

1. Run `npm run build`, `npm test`, `npm run test:visual` and `node --import tsx tests/acceptance/intent.mjs`.
2. With Playwright installed, run `npm run test:e2e -- discovery.spec.ts restore.spec.ts --project=desktop --project=phone`.
3. For a live check, open Map, select “Hoodies and sweatshirts” and enable “In stock.” Follow the Wolt link to verify each listing.

The retest covered the mobile interface in Chromium and WebKit. The tester verified the test Android APK signature with `apksigner`. Physical phones, an Xcode build and in-store stock were outside the scope of this retest.
