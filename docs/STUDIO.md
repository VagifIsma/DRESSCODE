# Dress Code Studio

Open `DRESSCODE-studio.html` in a modern browser. The Linux package puts it beside the launcher. From source, run `npm run studio:build` and open the file in `delivery`. Studio works offline without a server or account.

Start with **Stores → Open sample**. Try **Record payment**, then **Full refund**. Switching sections preserves work. **Download your results before refreshing or closing the tab.**

## Stores

1. Expand the sample store templates. Download the campaign JSON, full inventory CSV and changes CSV. Sample stock expires quickly. Reopen the example for new dates. Sample placements are disabled.
2. Prepare real files using the [operator guide](PARTNERS.md). Select **Check files** and open the campaign and full inventory together. Use UTF-8. A single invalid row stops the import. Keep the originals to reopen the review.
3. Verify city, branch, variant, size, price, stock and freshness. Search, filters and pagination change the list. Top counters cover the whole campaign. Eligibility accounts for dates, enabled status, budget and availability. The shopper's app handles personal constraints and wardrobe compatibility.
4. Choose **Update from CSV** to apply changes. The example leaves 30 variants available and one at zero. Studio leaves the input files and server untouched.
5. For a real campaign choose **Load events**. Each JSON file contains one nonpersonal order code, campaign ID, `paid` or `refund` event and full order amount in AZN. Batch imports apply payments first. Identical repeats add no money. Partial refunds are unsupported.
6. **Download summary** saves JSON totals. Give the operator the original files too. **Print summary** includes the current list page. Fees are estimates. Payments, contracts and ad publication happen outside Studio.

## Editorial

1. Open **Editorial** and enter a new edition ID and date. Edit the sample combination, headline and explanation. The catalog preview sits beside the form on wide screens and below it on phones.
2. Choose 1–28 days and enter a source, season and editor. Optionally specify cities, occasions, exceptions and required categories. Explain the actual basis for the tip. Studio has no live popularity feed.
3. Choose **Add tip** and reorder tips with **Move up** or **Move down**. Put the most specific rule first when dates or occasions overlap. The first match applies in the bolder mode. The catalog illustrates the rule. Personal results depend on weather, restrictions and available clothes.
4. **Download edition** validates dates, unique rule IDs, fields, combinations and a 128 KB file limit. Reserved IDs `current` and `studio-01` cannot identify new editions. Use **Open edition** to edit saved JSON. Save your draft before confirming replacement.
5. The server owner checks, publishes or rolls back separately using the [operator commands](PARTNERS.md). Choose another ID if the server has seen it before.

## Pilot

Use **Load reports** for voluntary `dresscode-pilot-1` reports from one cohort. Enter original enrollment, including withdrawals. The sample shows incomplete coverage with five fictional reports from 30 invitees.

- **I'll wear this** marks the decision time. Diary confirmation records actual wear separately.
- Repeat use means wearing suggested outfits on at least three distinct days in the first 14, including at least one in week two. Multiple entries on one day count once.
- Duplicate codes resolve to the longest period, then the most events. Keep only the latest export for exact ties.
- Confirm consent, comparable periods and comparable rule versions. The final decision also requires observation and the conditions in the product plan.
- **Download summary** excludes participant codes, individual events and wardrobe content. Studio rejects wardrobe backups. Select only pilot reports.

## Data handling

Studio processes selected files in page memory. Load up to 150 at once, at most 12 MB each and 32 MB combined. Catalog images and fonts are embedded. Original files, downloads, saved PDFs and download history remain under browser and device control. Take care on shared computers. Confirm the close action to clear a section or close the tab to end the entire session.
