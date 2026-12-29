# Photos and personalization in Dress Code

On December 29, 2026, the tester used Chromium with a 390 × 844 touch viewport, the Russian interface and the Baku time zone. Each series began with a new guest profile at `http://127.0.0.1:4173/`. The tests used geometric silhouettes and catalog images. They covered the interface without accessing personal photos or accounts or evaluating measurement accuracy on people.

These findings, screenshots and timings describe the original build. The logs are English translations of the original runs.

## P1 · The scan led back to a sample outfit

1. [Today](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/01-home.png) offered three actions. “Add from photo” opened [item import](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/07-body-intro.png). When the tester uploaded a test silhouette instead of a garment, the app asked for a name and category for [“Purple · Tops”](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/08-body-draft.png). This panel had no link to measurements.
2. The measurement flow was under Profile → [Sizes and measurements](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/02-size.png) → Measure from two photos. After confirming adulthood and consent, the tester entered a measured height and uploaded front and side views. The app accepted both and returned [three draft measurements](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/03-dimensions.png). It did not estimate weight or age, and neither had an input field.
3. The tester checked the outlines, selected “Use measurements” and tapped [Save](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/04-form.png). Clothing size stayed blank. A manual comparison with a brand’s chart was available. Returning to [Today](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/05-after.png) showed the original demo outfit. “Choose my items” opened the [general catalog](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/06-catalog.png).

**Suggested fix.** Before opening a file picker, distinguish “Photos of me” from “Photos of clothes” and explain each option briefly. Ask for consent before moving photos between modes. After saving, offer to build an outfit, ask about the occasion and preferred fit, then show combinations with their sources. Let users with an empty wardrobe browse ideas immediately and mark similar items they own. Use actual brand charts for sizing advice.

## P1 · The recommendations showed no benefit from measurements

The tester added ten catalog items to one wardrobe and saved [size S, height 155 cm, chest/waist/hips 85/66/90 cm](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/S-profile.png) under Sizes and measurements. They reloaded Today and reviewed three outfits, then repeated the test with [size XL, height 192 cm, chest/waist/hips 114/106/117 cm](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/XL-profile.png). Conditions and clothes stayed the same. All three corresponding screenshot pairs were byte-for-byte identical, including the explanations.

[First outfit for S](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/S-look-1.png) · [First outfit for XL](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/XL-look-1.png) · [Comparison log](measure.txt)

In the reviewed build, `src/domain/stylist.ts` used fit preferences, warmth and other properties without using profile height or body measurements.

**Suggested fix.** Where a real size chart exists, explain how the garment is likely to fit. Otherwise, identify the missing data. The same style can work for different measurements. The issue was that the scan yielded no visible benefit. Avoid arbitrary changes based on age or weight.

## P2 · Batch imports needed clearer feedback

- **Four separate catalog photos.** [All four cards](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/08-separate-draft.png) were ready after 24.4 seconds on the test computer. The first suggested names were correct, but the app automatically selected only the sweater and loafers. The shirt and trousers needed confirmation. A single cold start on that computer says little about phone performance.
- **One [group photo](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/stack.jpg).** [“Split into 4 items”](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/08-pile-draft.png) worked. The first suggestion for the trousers was [shorts](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/11-pile-finished.png), which the app correctly left for review. After the tester tapped “Add to wardrobe · 3 items,” the [remaining card](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/12-pile-partial.png) stayed in the queue. The app gave no explicit confirmation that it had saved the other three items. The tester chose trousers from the suggestions and confirmed. The [final wardrobe](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/13-pile-final.png) held all four items, but the notification said “Added to wardrobe · 1 item.” The app did not open a finished outfit automatically. “Build your own outfit” was below the fold.
- **Progress during the split.** While the third and fourth items were still loading, the [main button](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/vision/09-pile-split.png) already offered to save two items. Show separate counts for processed items, selected items and items awaiting review.

**Suggested fix.** Summarize the entire batch with “Saved 3 of 4 · 1 to review.” Offer a preview followed by “Confirm suggested names” for a quick review. Once there are enough items for an outfit, keep “What should I wear today?” visible after import.

## Repeat the scenarios

The archived scripts now use English labels and the `en-US` locale. With the local server running, project dependencies installed and Playwright Chromium available, run these commands from the project root.

```sh
export PATH="$PWD/.local/tools/node/bin:$PATH"
mkdir -p .local/qa-vision
node docs/qa-2026-12-29/vision/test.mjs
node docs/qa-2026-12-29/vision/multi.mjs
node docs/qa-2026-12-29/vision/measure.mjs
```

The original runs left the app code unchanged. See the logs for [photo import and measurements](run.txt), [splitting a group photo](multi.txt) and [comparing profiles](measure.txt).
