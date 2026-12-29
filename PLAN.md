# Dress Code

**Choose what to wear from your own clothes in a minute.** First find out whether people wear a suggested outfit and return for another. In parallel, test whether a retailer will pay for a purchase the service helped generate.

Product and development plan · December 28, 2026 · Version 1.0

> **From the office to dinner**
>
> It's 16°C now and will drop to 11°C this evening. Wear a light sweater, gray trousers and loafers. Bring the burgundy jacket. Take it off indoors and the outfit still works.

In this fictional example, tap **Swap item**, choose the loafers and indicate a long walk. If comfortable sneakers are available and the dress code allows them, only the shoes change. Otherwise, explain the gap immediately.

This document records the proposed design, experiments and acceptance criteria. See the [development log](docs/PROGRESS.md) for what has been implemented and tested.

## 01. The product

Our first user leaves home in a hurry, rotates a handful of familiar looks and worries about dressing for the occasion. They want to get dressed without studying fashion. A first visit should produce one outfit they could wear today. On a return visit, a decision should take a minute, even with an item in the wash.

**Two customers have different needs.** A person with no shopping budget should have a useful wardrobe. A store could eventually pay to reach someone for whom a garment creates real options. Consider a separate business subscription only when partners manage inventory regularly and renew campaigns.

| Need | First test | Later |
| --- | --- | --- |
| I'm heading out | Occasion, time outside, one look and a precise swap | Full days, habits, multiple outings and travel |
| Here's my wardrobe | Familiar templates and local storage | Photo batches, recognition, review and sync |
| This feels right | Fit, warmth, restrictions and pins | Brand sizing, measurements and optional photo assistance |
| Something fresh | One optional styling tip | Updates for season, place and taste |
| What should I buy? | A sample catalog outside the morning routine | Branch inventory, reservations and sales reports |

**Working assumptions.** Dress Code is a working name. This edition uses an English interface, adult participants, Baku and AZN examples and one district for the first commercial test. The launch market, brand, trademark, team, contracts and budget remain open. Review the name, domain, audience language and local data, advertising and hosting requirements before public launch. At planning time the repository had no application, user metrics or catalog.

**Tone.** People can choose understated, bold, relaxed or dressy and change their minds daily. Avoid body judgments, guesses about orientation and promises of romantic success. Someone can pin favorite holiday socks and keep the rest of the look quiet so the pattern stands out.

## 02. Why start with a smaller pilot?

Three agents independently argued for full launch, stopping development and a smaller pilot. Each reviewed the other two cases in a second round. The smaller pilot won because it tests unaided morning decisions before a store integration. A full launch depends on data that no partner has supplied.

### Risks and decisions

| Priority | Risk | Evidence or uncertainty | Response |
| --- | --- | --- | --- |
| P0 | People fill a wardrobe once and leave | [Acloset](https://www.acloset.app/) covers recognition, weather and plans. [Whering](https://whering.co.uk/) offers daily outfits. We lack retention data. | Compare repeat use and wear with the usual routine. |
| P0 for ads | A wasted trip to a mall | The [local inventory specification](https://support.google.com/merchants/answer/14819809?hl=en) connects items, stores and stock. No store agreement exists. | Require variant-level data and expiry. Show reservation confirmation separately. |
| P0 for revenue | The retailer pays for an inevitable purchase | A code links a sale to a campaign. Incrementality requires a comparison without exposure. | Agree on a control and independent sales measurement first. |
| P1 | Four combinations quickly run out | Two tops × two bottoms × one pair of shoes yield at most four bases. | Allow additions anytime and count feasible choices. |
| P1 | Sizing errors undermine trust | [3DLOOK](https://3dlook.ai/mobile-tailor/) uses two prescribed views. [BodyM](https://registry.opendata.aws/bodym/) pairs front and side silhouettes with measurements. | Start with a favorite garment's size. Validate guided capture in real fittings. |
| P1 | Hidden ads displace useful advice | Stores would pay, while users want to wear their own clothes. Trust effects remain uncertain. | Separate rankings in code. Measure abandonment after opening shopping. |

### Alternatives considered

- **Stop because competitors overlap.** Feature lists cannot tell us how quickly our audience reaches a result. Observe the task.
- **Test everything at once.** Losing someone at a body-photo request tells us little about outfit quality. Separate the experiments.
- **Ask a stylist to do the work.** A stylist can prepare rules and evaluate looks. Having them fill a wardrobe would conceal the user's effort.
- **Use clicks to prove store value.** Even a coded purchase leaves incremental lift unknown. Agree on measurement before billing.
- **Treat an open specification as an inventory feed.** A partner must supply the data and grant rights to use it and the images.

Speed, enjoyment, small-wardrobe coverage, purchase frequency and willingness to pay remain unknown. [Indyx](https://www.myindyx.com/) illustrates a personal stylist model worth testing separately if ads fail. Service marketing is weak evidence of demand.

## 03. Pilot and decision criteria

These figures are proposed trial thresholds. Agree on them before recruitment and revisit them after the first cohort. No study results or industry benchmarks are implied.

### Before recruitment

1. Interview 8–10 adults who struggled with outfit choices at least twice in a week. Include different budgets, silhouettes, coverage needs, mobility and dress codes. Ask about a specific morning, timing, shoe changes, forgotten items and abandoned apps.
2. Run five separate phone prototype sessions. Without hints, build a personal outfit, remove an unavailable bottom and return after closing the tab. If fewer than four succeed, fix the main obstacle and repeat.
3. Prepare a test wardrobe and three forecast scenarios. Show what persists, how to leave and how to erase data. Ask separately for research event consent. Keep ordinary use available to nonparticipants.
4. Interview five local stores in parallel. Request a sample export, actual update frequency, reservation and return rules, sales reconciliation and a concrete willingness to fund a pilot. Record verbal interest separately from agreed money.

### Observe 30 participants

Collect three ordinary baseline mornings, then run the prototype for 14 days. Keep all 30 starters in the denominator, including onboarding dropouts. Report invitations, refusals and gaps separately. Any compensation must be independent of accepted outfits.

| When | Participant action | Record |
| --- | --- | --- |
| Baseline | Time the choice, note the occasion and rate confidence from 1 to 5 | Personal median for comparable days. Exclude changing clothes in both conditions. |
| Day 1 | Add a few items independently and accept or reject the first look | Setup time, skipped steps and first reason for rejection |
| Days 2–7 | Use freely, add clothes, swap or mark laundry | Decision time, feasible combinations and voluntary returns |
| Days 8–14 | Return without daily reminders | Confirmed days, differences from baseline and gaps |
| Follow-up | Record actual wear and discuss the last rejection | No choice, wrong style, weather, too slow or forgot to record |

**I'll wear this** expresses intention. Confirm actual wear at the next open or in the diary. Record independent modifications separately. The primary measure counts the final proposed look after agreed swaps. Modified outfits are secondary. Count at most one positive day per person per local date.

### Decide whether to continue

- **Expand the wardrobe and add photography** if at least 10 of 30 confirm a suggested look on three distinct days including one in week two, the median of individual repeat-choice medians is at most 60 seconds and a majority with paired measurements decide faster than usual. Require at least 15 people with comparable days. Also report setup time, incomplete mornings and the 90th percentile.
- **Pause expansion** at four or fewer repeat users. Investigate missing clothes and measurement quality. If most who declined had fewer than two viable options, check choice coverage first.
- **Otherwise**, change one source of rejection and repeat with a fresh cohort. Try starting with favorite shoes. Insufficient coverage cannot support a success claim.
- **Evaluate stores separately.** Without verifiable stock, payment terms and reconciliation, keep fictional examples. Wardrobe success alone cannot justify a paid campaign console.

Novelty, weather and keeping a diary could change behavior in this small before-and-after study. Before scaling, repeat with another group alternating ordinary and assisted mornings.

## 04. From first visit to leaving home

### First visit

Show a finished outfit labeled **Example**, a short invitation to use existing clothes, **Choose my items** and a way to view the example. Keep examples separate from personal data. Before a result, require no account, personal photo, questionnaire, location or notification consent.

1. **Choose a base.** Present a visual shelf with colors and short names. Cover tops, bottoms, one-pieces, footwear, mid-layers, outerwear and accessories. Start with a dress and shoes, a suit or separates.
2. **Add variety.** Enable **Build an outfit** as soon as one complete base exists. Suggest another top, bottom and pair of shoes. Count alternatives after checking compatibility. Avoid a five-item cap. Suggest nicknames like “Gray shirt with pocket” for similar items.
3. **Set conditions.** Search once for a city or choose warm, cool or cold and dry or rainy. Allow users to forget the city. On return, show the last explicit settings above the result.
4. **Get an answer.** Show the clothes and a brief reason immediately. Record intent with **I'll wear this**. Offer saving, editing and optional sync after the decision.
5. **Return.** Open Today and allow skipping yesterday's wear question. If local data disappeared, offer sign-in, backup import or a fresh start. Claim recovery only after it succeeds.

### Two morning questions

| Question | Quick answers | Effect |
| --- | --- | --- |
| Where are you going? | Office, walk, date, meeting, class, celebration or custom. Allow a second event. | Appropriateness, formality and footwear |
| How long outside? | Up to 15 minutes, up to an hour or longer. Add a long walk and return time. | Forecast window, layers, rain protection and shoe comfort |

Fit both questions on one screen. Offer the usual settings and an editable summary on return. A date yesterday should never become a recurring event without permission.

After testing buttons, translate a description such as “Work in the morning, bar tonight, walking, want these jeans” into visible fields. Clarify only ambiguities that affect the decision. Preserve fields and return to the controls if parsing fails.

### Screen map

| Screen | Main task | Empty or error state |
| --- | --- | --- |
| Today | Choose an outfit or change context | Give a concrete next step like adding shoes. |
| Swap | Show compatible substitutes | Offer to remove a voluntary preference or retain the original. Preserve hard constraints. |
| Wardrobe | Find, add, edit, wash or archive | Clear filters, return an item or add manually. |
| Item | Rename, set availability and fit, explore combinations | Explain deletion effects on saved outfits. |
| Photo import | Camera, library, queue and confirmation | Preserve successful frames and offer manual entry. |
| Outfits | Favorites and dated history | Offer replacements for deleted pieces. |
| Profile | Comfort, sizes, city, data and sync | Tell guests data stays on this device and offer export. |
| What’s missing? | Set a budget and test a new garment | Hide paid offers when nothing matches. Explain filters. |
| Store tools | Inventory, errors, campaigns and reporting | Restrict to operator training examples before partner onboarding. |

### Swap rules

- Tap a garment or **Swap item**. Show what stays fixed and check replacements against the same occasion and weather.
- Keep pins across rebuilds. Ask before replacing pinned sneakers that leak in rain.
- Laundry lasts until manual return. Offer immediate undo. Skipping today expires at local midnight. Only a confirmed dislike changes preferences.
- If a single swap cannot work, name a second item and ask to change it. Keep the original visible until approval.
- Offer warmer, simpler or bolder alternatives. Only meaningful differences qualify. Reordering a collage leaves the outfit unchanged.

## 05. Design and responsive behavior

Aim for a fashion spread usable with one hand. Let clothes show texture and color. Name the occasion in a large headline and explain the choice briefly. The [desktop](docs/screens/web.png) and [mobile](docs/screens/mobile.png) screens illustrate the direction. Use separate accessible controls, live temperatures and real counts. Keep the explanation below the mobile collage and provide direct wardrobe access without a sidebar.

### Visual system

| Role | Proposal | Check |
| --- | --- | --- |
| Paper and text | Background `#F8F6F0`, primary `#181614`, secondary `#625C56` | Estimated contrast 16.7 and 6.1 to 1 |
| Action | Burgundy `#832337` with paper-colored text | About 8.6 to 1. Preserve photo colors. |
| States | Confirmation `#14604A`, error icon and text, outer focus ring | Distinguishable without color. Focus visible over photos. |
| Headline | Prata with Georgia fallback, 40–56 px mobile and 64–96 px wide | Verify license, glyphs, currency and wrapping. |
| Interface | Manrope with system sans fallback, body 16–18 px, captions at least 14 px | Test real long names and localized characters. |
| Rhythm | 4, 8, 12, 16, 24, 32, 48 and 64 px spacing, fine dividers, 0–6 px radii | Avoid boxing every item. |
| Motion | Swap over 160–220 ms while other items stay still | Switch immediately with reduced motion. |

Reserve serif type for short headlines. Use sans serif for prices, temperature, time and errors. A short burgundy line introduces the explanation. Omit blank chat fields, gradients, AI sparkles, trend tickers, public scores and discount banners.

### Images

1. Prepare 24–36 original or licensed pieces spanning casual, formal, modest and layered looks. Use consistent light, clean edges, transparent backgrounds and simple names. Label approximations clearly.
2. Save a personal cutout and thumbnail. Preserve colors and prints. Avoid invented logos, cuts or hidden parts. Offer recropping or a template if masking fails.
3. Arrange separates diagonally, shoes near the base and jackets partly open over inner layers. Reserve a tall region for a dress. Test overlap for recognition and avoid conflicting tap targets.
4. Below the collage, list names and individual swap actions. Relative scale is illustrative and cannot simulate exact fit.
5. Review studio, home and mixed template photos. Improve extraction and composition under indoor light before adding effects.

### Layouts

| Width | Layout | Controls |
| --- | --- | --- |
| 320–479 px | Single stack on four columns with 16 px margins. Weather, occasion, collage, reason and action. | Thumb-friendly actions, bottom swap sheet, safe areas and keyboard clearance |
| 480–767 px | Centered column up to 560 px, compact at low heights | Place actions together when possible, otherwise stack. |
| 768–1023 px | Eight columns, side-by-side outfit and reason in landscape. Check portrait space. | Side panel when space permits. Full touch support. |
| 1024–1439 px | Twelve columns, about seven for the photo and five for the decision, shared header | Top navigation, keyboard and right swap panel with original visible |
| 1440 px and up | Cap content near 1440 px with generous side margins | Keep line and button widths readable. |

Check reading, focus, dialogs, gallery and deletion at 320, 375, 390, 768, 1024, 1440 and 1920 px, short landscape, 200% text and 400% page zoom. Allow vertical scroll without shrinking text. Aim for 44 × 44 CSS px targets or larger. Include labels, alternatives to dragging, Escape, focus return and spoken swap results. Follow [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), [320 CSS px reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) and [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).

### Design handoff

Check Figma libraries against code first. Prepare editable layers, color and spacing variables, text styles and components for items, compositions, daily context, swaps, buttons, messages and partner offers. Define default, focus, pressed, loading, disabled and error states where applicable. Prototype first use, repeat choice and recognition correction.

Compare screenshots with designs, inspect loaded fonts, clipping and layer structure, and walk through on a real phone. Keep the reference bitmap out of the interactive interface.

## 06. Outfit selection

Begin with deterministic rules that work offline and explain decisions. Vision helps enter garments. A language model might later interpret descriptions. Both can make mistakes, so constrain decisions to confirmed items and verifiable conditions.

### Garment information

| Group | Fields | Confirmation |
| --- | --- | --- |
| Identity | Owner, unique ID, name, category, layer, main color and status | Person or chosen template |
| Comfort | Warmth 0–4, wind and rain resistance, walking comfort | Ask the person. Preserve unknowns. |
| Appearance | Secondary color, pattern, volume, length, formality and style | Editable suggestions |
| Fit | Loose, fitted or tight, discomfort areas and preferred fit | Person only. Get fabric from a label or manual entry. |
| Availability | Available, laundry, set aside until a date, archived or deleted | Explicit action, date and undo |
| Provenance | Template, photo or manual entry, model version, field confidence and corrections | Retain origin and prioritize manual edits. |

### Weather and context

For the city, use hourly apparent temperature, precipitation and wind from departure to return in local time. Check both windows on a two-outing day. Explain the main factor, such as rain on the way home. Short walks from a car can make indoor overheating more relevant. Keep “I usually run cold” separate from “warmer today.”

Consider [Open-Meteo forecast fields](https://open-meteo.com/en/docs) with fixed fixtures for tests. Check attribution and limits and choose [commercial access](https://open-meteo.com/en/pricing) or another suitable provider for paid use. Cache by city and time window for a proposed 30 minutes. On failure, display forecast age. After two hours without refresh, request manual conditions and avoid confident weather claims.

Start with apparent temperatures below 5°C, 5–12°C, 13–19°C, 20–26°C and 27°C or above. Allow neighboring choices near boundaries and tune from feedback. A long walk at 13–19°C suggests a base and removable layer. For prolonged rain, exclude known leaky shoes and ask about unknown protection. Explain the limits of ordinary comfort advice for extreme conditions or specialist equipment.

### Version 1 algorithm

1. Snapshot the wardrobe, context and rule versions. Remove other owners' items, unavailable pieces, exclusions and unconfirmed drafts. Check pin conflicts separately.
2. Form a top and bottom or a one-piece base. Add shoes and required layers according to context and personal rules. Add accessories last.
3. Enforce prohibitions, mandatory dress code, coverage, availability, layer compatibility and consequential weather constraints. Ask about critical unknowns. Every selected ID must exist.
4. Score feasible looks with initial weights of 30 for comfort and weather, 25 for appropriateness, 20 for preferences, 15 for color and proportions and 10 for variety. Normalize each feature to 0–1. Drop missing soft features and redistribute weights. Advertising bids have no role.
5. In bolder mode, allocate up to five variety points to a suitable editorial tip. In ordinary mode it gets zero. A negative rating lowers the specific combination while keeping its individual pieces eligible.
6. Use stable tie-breaking. Show one outfit and up to two materially different alternatives. Hide the counter for a single result. If empty, explain the most useful change, such as the lack of available rain shoes.
7. Give two verified reasons. “Dark trousers and loafers suit the meeting. You'll want the jacket this evening.” Recheck the result before saving intent if the wardrobe changed.

**Worked score.** Ratings of 0.9, 1, 0.8, 0.8 and 0.5 yield 27 + 25 + 16 + 12 + 5 = 85 out of 100. Putting the shoes in laundry disqualifies the look regardless of score. Keep scores for debugging. Users need explanations and quick swaps.

Compare with exhaustive enumeration for small wardrobes. For large ones, shortlist compatible bases and expand with layers and shoes under a candidate cap. Compare quality on identical fixtures. If capped search finds nothing, retry a broader search before declaring a gap. Test 5, 30, 150 and 500 items.

### Learn personal taste

- Prioritize explicit preferences over inferred behavior. Let people inspect and reset pins, never-wear choices, fabric limits and fit restrictions.
- Ask whether cold affected feet, top layers or the whole outfit. Favor warmer options in similar conditions without making one rating permanent.
- Adjust formality for a particular occasion after “too dressy.” Dirty clothes carry no taste signal. A skipped question has no negative weight.
- Compare personalized and baseline rankings on future dates. Require improved wear without extra complaints or subgroup regressions before adopting a learned model.

## 07. Garment photos, measurements and sizing

### Capture a wardrobe

Start with one garment per frame against a plain background. Show one example, allow repeated shots and display the full queue. Treat camera and library equally. Offer files and manual entry when permission is denied.

1. Check format, size, orientation, blur and subject visibility. Give useful advice such as “Lay the whole garment flat so both sleeves show.” Offer local cropping for faces or private surroundings before transmission.
2. Extract a mask, thumbnail, likely category, colors and visible attributes. Validate output against a schema. A blue denim jacket may be recognizable while fabric composition, exact size and waterproofing remain unknown.
3. Compare against the owner's existing pieces. Ask whether a similar blue jacket is the same item. Allow identical shirts with separate availability.
4. Present a draft grid. Permit batch confirmation of confident results. For uncertain ones, ask only about disputed fields and keep drafts out of recommendations.
5. Retry failed frames individually and preserve progress when leaving. Cancellation and deletion override late model results. Earlier predictions cannot overwrite newer manual edits.

**Next stage.** Support a photo of an outfit or small group. Offer separate boxes with discard, split and merge actions. Measure misses, extras and correction minutes. For heavily overlapping clothes in a closet, ask for smaller groups instead of promising a complete inventory.

**Vision study.** Collect at least 200 consented photos across categories, backgrounds, lighting and cameras. Separate owners between tuning and independent evaluation. Report category sample sizes, precision, recall, correction rate, edge quality, latency and cost per confirmed item. Initially require at least 95% correct categories among confident results covering at least half of frames for bulk confirmation. Route rare or weak categories to review. The practical test is adding ten items faster than manual entry with comparable mistakes.

### Optional sizing

| Goal | Minimum input | Response |
| --- | --- | --- |
| Wear existing clothes | Comfort and availability | Familiar items without requiring measurements |
| Find a cut | Length, ease, usual pressure points and a favorite example | Explained cut options |
| Check a product | A successful size, brand, size system, relevant measurements and that model's chart | One or two sizes to try with uncertainty disclosed |
| Speed up measuring | Separate consent, prescribed views and height for scale if needed | Editable, removable draft measurements |

Allow manual height with units. Request weight only if a validated method requires it. Adult confirmation suffices for the pilot. Avoid assigning style by age or inferring height, weight or age from an ordinary selfie. Explain any new field and retain a manual path.

**Measurement experiment.** Test separately after the wardrobe launch. Guide clothed front and side capture with distance, camera position, face concealment and deletion options. Check tilt, framing and silhouette visibility. Suggest tape measurement when uncertain. Separate body and garment dimensions and account for ease and stretch. Require charts when moving between brands.

For the same products, compare usual size, manual measurements and photo estimates in real fittings. Record absolute measurement error against controls, first-size success, photo refusals, fit returns and differences by category, device and participant characteristics. Withhold automation where data are sparse or simple methods perform as well. Avoid centimeter accuracy claims without validation.

## 08. Keeping style suggestions current

Represent a trend as a technique someone can recreate from existing clothes. A neutral base with one saturated accent is a teaching example whose local relevance still needs checking.

1. **Monday review.** Compare local stylist observations, permitted collections and search interest. [Google Trends](https://support.google.com/trends/answer/4365533?hl=en) samples searches. Interest alone cannot establish wear or sales.
2. **Document each tip.** Record source, date, city or region, season, compatible items, contexts, exclusions, display period and author. Keep advertisers out of trend selection.
3. **Preview.** Test small and large wardrobes, different silhouettes and coverage preferences. Require no purchase and reject tips that only change a caption.
4. **Offer a choice.** Explain a bolder option briefly, permit return to the original and allow hiding one tip or all updates.
5. **Review in two weeks.** Compare actual wear, refusals and returns to the classic option on comparable exposures. Expire rules automatically after a period such as 28 days pending review. Preserve saved looks.

With sufficient data, suggest combinations to editors using aggregated voluntary feedback. Limit contributions from individuals and small groups. Base styling remains available without current rules.

## 09. Local stores and revenue

### A useful reason to shop

Let the user open **What’s missing?** or start from an item. Ask for district, budget, radius, optional size and nearby or online preference. Allow a metro area without precise coordinates. Request location only after an explicit action. District-level data cannot support a walking distance.

**Count useful additions.** With two suitable shirts, one pair of trousers and loafers, another compatible pair of trousers creates two new bases. If one shirt conflicts with the dress code, show only one.

- Compute feasible personal outfits for the selected occasions. Freeze wardrobe and rule versions.
- Add one virtual candidate and recompute only its combinations. Group near-identical results by core items, color and purpose. Accessory changes add no count.
- Remove close duplicates of existing options. Show up to three examples and explain pairings. For bounded search, say “Found two combinations” without implying exhaustive coverage.
- Suppress even paid slots for zero benefit, excess price, hidden categories or expired stock. Show an existing equivalent first.

A fictional training card in a separate advertising area might read as follows.

> **Ad · Example Store**
>
> Dark straight-leg trousers · 89 AZN
>
> Pair with your ivory and blue shirts. View two combinations.
>
> Central branch · EU 48 · Updated 12 minutes ago
>
> Check with store · Hide offer

Explain placement and permit disabling ads. Limit the pilot to one paid offer per shopping session. Advertisers receive aggregates without photos, measurements, wardrobe lists or precise location. Reserve every daily styling slot for personal recommendations.

### Data agreement and daily operations

| Topic | Required data or action | On invalid data |
| --- | --- | --- |
| Branch | Partner, branch code, address, coordinates, hours, time zone and contact | Hide routes and unsupported proximity. |
| Variant | Model and variant IDs, category, color, size and system, chart and photo rights | Report row errors. Avoid fit promises without charts. |
| Price and stock | Branch, variant, price, currency, stock, observation and expiry | Exclude expired, negative, conflicting or unknown quantities from paid results. |
| Fulfillment | View, ask the seller or confirm a numbered reservation and expiry | Distinguish reported stock from a confirmed hold. |
| Campaign | Dates, cap, fee, disclosure, cancellation and refund policies, eligible branches | Stop on budget exhaustion, errors or revoked access. |

Start with an agreed CSV for one branch. Validate full files before atomic replacement and remove absent rows. Deltas affect listed rows only. Retain the previous snapshot until expiry if a file fails. Reject older updates over newer ones. Propose a maximum age of 60 minutes nearby or a stricter store limit. With daily exports, offer to contact the seller without promising current availability. Recheck before reservations.

An operator should reconcile the catalog and report manually at first. Consider a partner console after a second paid campaign and repeatable work. Roles include organization owner, branch operator and analyst. Provide upload history, row errors, card previews, budget, pause, report export and change records. Isolate organizations.

### Test promotional value

1. Obtain sample stock, spot-check sizes on site and agree on a pilot fee, duration, return window and confirmed event definition. Exclude unverified stock from charges.
2. With consent and independent sales matching, randomize eligible users by stable assignment. A sees ordinary service without a paid slot. B sees a labeled product. C sees that product with wardrobe combinations. Keep price and terms equal. B versus A tests placement. C versus B tests personalization.
3. Include every assigned participant, even without clicks. Prespecify one primary metric, acceptable error, minimum useful effect and sample size from partner baseline conversion. The first 30 wardrobe users cannot establish lift.
4. If only promo codes exist, count attributed orders after cancellations and returns. The unexposed control is unobservable. Report “Sales lift was not measured.” Consider randomly alternating comparable periods or branches with aggregate checkout data later.
5. Compare costs, stock complaints, ad hides, repeat wear and renewal interest. Stop for systematic stock inaccuracies, data exposure or budget violations.

### Economics and sensitivity

Start with a fixed pilot price and report. After reliable reconciliation, test payment for a collected reservation or a share of a paid order after the return window. Combining fee models requires a separate agreement.

| Measure | Formula |
| --- | --- |
| Commission revenue | Net paid orders × average discounted basket × commission rate |
| Variable costs | Recognition and retries + photo storage and delivery + weather + order handling and support |
| Campaign contribution | Contract revenue less variable costs and manual support |
| Partner benefit | Incremental gross profit after returns less service fees and internal expenses |
| Project break-even | Total contribution covers development, acquisition, editorial work, infrastructure and other fixed costs. |

**Illustrative AZN sensitivity.** Of 1,000 shop visitors, 5% buy and 20% of orders are fully refunded. With a 100 AZN basket and 8% commission, 40 orders yield 320 AZN. Variable costs of 220 AZN leave 100 AZN before fixed costs. At 2.5% conversion and the same total costs, revenue falls to 160 AZN and the loss is 60 AZN. Covering 220 AZN requires at least 28 net orders at 8 AZN each. All assumptions are hypothetical.

Include costs of people who never shop. Compare monthly costs per active user, confirmed item and day with a worn look. If placements are rare and commissions fall short, independently test a trip-planning subscription or paid stylist consultation. Preserve the core morning experience.

## 10. Technical plan

### Build in stages

**Standalone prototype.** Use responsive React and TypeScript, IndexedDB for the local wardrobe, a test catalog, pure rule functions and a replaceable weather adapter. Consider installation after testing repeat visits. Share the initial client across devices. A voluntary diary or separate de-identified pilot events are enough for research.

**Synchronized version.** The original proposal for an empty repository considered Next.js, PostgreSQL, private object storage and one queued background worker. Keep wardrobe, context, selection, photos and partners as modules of one application. Split services only after measuring load. Choose compatible supported versions, lock dependencies and document local setup. The current implementation uses Vite and Fastify. See [operations](docs/OPERATION.md) for actual runtime details.

**Data flow.** The browser collects context. The app fetches a city forecast, reads available items owned by the user and applies rules. The client draws a composition by ID. Storage and a worker handle photo import. Existing clothes remain usable if recognition or the commercial catalog fails. Explicit shop requests can use compatibility results while raw wardrobe data stays in the personal module.

### Core entities

| Entity | Store | Invariant |
| --- | --- | --- |
| User, Profile, Consent | Language, optional city, comfort, consent version and withdrawal | Separate permission for body and clothing images. |
| Garment, Asset, RecognitionJob | Owner, version, attributes, status, object reference and attempts | Drafts stay outside confirmed wardrobes. |
| DayContext, Forecast | Local date, outings, occasion, city and forecast time | Keep no precise movement history. |
| Outfit, OutfitItem | Wardrobe and rule versions, contents, reason and source | One owner per personal outfit. |
| Decision, Wear, Feedback | Intent, actual items, day and swap reason | Repeated events preserve counts. |
| TrendRule | Expiry, region, rule, sources and review status | Expired rules cannot affect new recommendations. |
| Organization, Store, Variant, Stock | Partner, branch, model, variant, price and expiry | One current stock row per partner, branch and variant. |
| Campaign, Exposure, Conversion | Limits, experiment, event, amount and refund | Duplicate orders cannot trigger repeat payment. |

### Proposed integration contracts

These endpoints describe proposed operation semantics. Consult the implementation for the live API. Define schemas, size limits, clear error codes, retry eligibility and a request ID. Derive ownership from the session. Local versions can implement the same operations without a separate server.

| Request | Input and response | Retry and error behavior |
| --- | --- | --- |
| `POST /v1/garments` | Client ID, category and attributes → item and version | Same key returns the same result. |
| `PATCH /v1/garments/{id}` | Version and partial changes → new version | Show current data on conflict and offer retry. |
| `POST /v1/imports` | Approved files → individual job IDs | Validate limits first. Allow cancellation per frame. |
| `GET /v1/imports/{id}` | Status, drafts and reason codes | Owner access only. Retry failed frames. |
| `POST /v1/outfits` | Date, context, pins and exclusions → options, reasons, version or gaps | An empty feasible set is a normal response. |
| `POST /v1/outfits/{id}/swap` | Slot, restrictions and pins → valid swaps | Recheck affected items if the wardrobe changed. |
| `POST /v1/wears` | Decision ID, date, confirmation and actual items → diary entry | Handle corrections, undo, time zones and duplicates. |
| `POST /v1/shop/matches` | Budget, district and filters → eligible variants and labels | Return an empty list without fresh data. |
| `POST /v1/partner/inventory` | File and update type → row report | Check organization, versions and repeat files. |
| `DELETE /v1/me` | Confirmed request → deletion status | Revoke read access immediately. Track copies and derivatives. |

### Sync, failure and cost controls

- Show local wardrobe size before registration. After sign-in, offer merging, duplicate review or keeping local data separate. Resume poor-network imports at the last confirmation. Remove originals only after verifying transfer or by explicit choice.
- Version records across devices. Deletion wins over stale offline edits. Clear private caches and thumbnails on shared-device sign-out. Never transfer a local wardrobe automatically to the next account.
- Keep the latest dated outfit accessible offline. Offer manual weather and templates when providers fail. Disable ads when inventory expires.
- Run recognition on addition or explicit retry. Bound duplicate file costs, retries, daily quotas and queue spending. Preserve manual input at limits.
- Provide independent switches for clothing photos, experimental measurements, editorial rules and commercial offers. Revert to previous rules without losing wardrobe data.

## 11. Privacy and control

Treat clothing, home and body photos and related parameters as personal data. These retention periods are design targets. Before launch in a chosen jurisdiction, review processing grounds, consent, ad labeling, processor contracts, cross-border transfers, storage and image rights. Avoid claims of compliance with any specific law while jurisdiction remains open.

| Data | Proposed handling | Verify before real use |
| --- | --- | --- |
| Guest templates | Device only until clearing or explicit transfer | Explain browser data loss, export and deletion. |
| Clothing photo | Delete original after processing, with a 24-hour failure ceiling. Retain the confirmed cutout. | Inspect derivatives for private backgrounds and geotags. |
| Body photos | Disabled by default. Obtain separate permission and delete immediately after calculation. | Require providers to support agreed deletion. |
| Measurements | Store separately at the owner's discretion. | Owner or requested sizing module only. Allow independent deletion. |
| Weather and stores | City or district. Precise coordinates for current request only. | Exclude coordinates from events, logs and route histories. |
| Pilot analytics | Random participant ID. Raw events up to 30 days after review. | Separate contacts, aggregate and delete on schedule. |
| Account deletion | Block access immediately. Target 24 hours to clear live copies and 30 days for backup rotation. | Check objects, thumbnails, jobs, caches, processors and deletion replay after restore. |

Allow approved file types, validate content and decoded dimensions, correct orientation, remove metadata, convert safely and assign private names. Limit upload size, pixels and frequency. Grant short-lived image access after owner verification. Exclude originals, complete access URLs, measurements and user free text from logs. See OWASP guidance on [file uploads](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) and [authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

For external models, explain processing before sending the minimum necessary image. Exclude customer materials from training by default. Document fields, retention, processing locations and deletion procedures for every external system. Support staff should work without viewing photos until there is a separate process with explicit owner permission and logged actions.

**Incident response.** Disable the affected feature, revoke access, establish exposure, preserve only the evidence needed for review and check applicable notification deadlines. Restore service after resolving the cause, verifying isolation and repeating deletion tests.

## 12. Analytics and quality

### Measures

For an established service, track the share of a weekly cohort confirming suggested looks on at least two distinct days the following week. Report confirmed days per person separately. The first pilot uses its own three-day threshold over 14 days to decide whether to continue.

| Events | Measure | Interpretation |
| --- | --- | --- |
| `setup_started`, `base_ready`, `first_outfit_seen` | Time to first outfit and completion rate | Exclude demo use from conversion and retain dropouts. |
| `choice_started`, `outfit_seen`, `intent_saved` | Time from starting a choice to saving intent | Separate first and repeat days. Report incomplete sessions. |
| `no_match`, `swap_requested`, `swap_done` | Reasons for missing alternatives and swap success | Distinguish absent items, conflicts and technical errors. |
| `wear_confirmed`, `wear_edited`, `wear_skipped` | Confirmed days, modifications and gaps | Deduplicate by participant and local date. Honor undo. |
| `photo_reviewed`, `item_confirmed` | Entry time and share of corrected fields | Omit images and personal field contents. |
| `shop_opened`, `offer_seen`, `offer_hidden`, `stock_mismatch` | Demand, ad hides and inaccurate stock | Include nonshoppers in economic calculations. |
| `order_paid`, `order_refunded` | Net revenue, returns and campaign contribution | Reconcile with partners. Count each order once. |

Record rule version, broad device class, wardrobe size band, event type, duration, reason code and experiment group. Omit personal item names and meeting details. Each week review the path from first visit to actual wear, top five rejection reasons, cost per recommended day and device differences. Choose one next test.

### Acceptance scenarios

| ID | Condition or action | Expected result |
| --- | --- | --- |
| T01 | First visit without permissions or account | Build a personal outfit manually. Demo clothes stay separate. |
| T02 | A dress and matching shoes on a warm day | No demand for trousers. Hide empty navigation arrows for a single look. |
| T03 | Patterned socks pinned, quieter look requested | Preserve socks and select other eligible items. |
| T04 | Loafers enter laundry, then undo | Remove from new decisions and restore after undo. |
| T05 | Evening rain with only leaky shoes | Explain the gap without inventing shoes or showing ads. |
| T06 | No city and offline | Local wardrobe and manual weather work. Label stale conditions accurately. |
| T07 | Strict dress code conflicts with a pin | Ask the user. Preserve restrictions until resolved. |
| T08 | Two of ten photos fail | Eight remain ready to confirm. Correct two without paying for the full batch again. |
| T09 | Delete an item during processing or offline | Late results cannot restore it. Mark affected saved looks incomplete. |
| T10 | Two accounts on one phone in succession | Second account sees none of the first account's images, data or history. |
| T11 | Partner bid rises tenfold | Identical personal result for the same wardrobe and context. |
| T12 | Size only at another branch or expired stock | Hide the offer at this branch and prevent false reservations. |
| T13 | Repeat wear, order and refund events | One confirmed day, one order and one adjustment. |
| T14 | Expired editorial tip and updates disabled | Base rules work and saved history remains intact. |
| T15 | Keyboard, screen reader, long names and zoom | Announce the look, show focus and keep controls unclipped and usable without gestures. |
| T16 | Delete a profile and restore a test backup | Personal data stays inaccessible. Complete the cleanup report. |

**Automation.** Unit-test rules and dates, check invariants on generated wardrobes, integrate contracts and queues and run journeys in Chromium, Firefox and WebKit. Compare screenshots with fixed fonts, dates and weather. Test camera, rotation, large photos, network interruption and tab recovery on physical devices with iOS Safari and Android Chrome.

**Performance.** Aim for local recomputation within 300 ms at p95 for 150 garments on an agreed phone. Target [Core Web Vitals](https://web.dev/articles/vitals) at p75 separately on phones and computers with LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1. Begin in the lab and verify on real traffic. Serve appropriately sized thumbnails, reserve dimensions and keep remote recognition out of the home screen's loading path.

## 13. Development sequence

Estimates assume one experienced developer with design and editorial review. Schedule interviews, recruitment, two weeks of observation, contracts, external checks and access delays separately. Recalculate after the first two stages using observed pace.

| Stage | Dependency | Work | Working days | Exit criteria |
| --- | --- | --- | --- | --- |
| A. Design | Start decision | Journey, item shelf, states, mobile and wide layouts, swap prototype | 3–5 | Test empty wardrobe through swap and review on phone. |
| B. Foundation | A | Project, types, local storage, fixtures, export and manual entry | 3–5 | Items survive reload and can be erased. |
| C. Stylist | B | Context, fixed and manual weather, rules, pins, swaps and explanations | 4–7 | T01–T07 pass and all results belong to the owner. |
| D. Pilot | C | Intent, diary, repeat visits, metrics, responsiveness, fixes and private build | 3–5 | T13 for wear, T15, offline use and reproducible instructions. |
| E. Accounts | Pilot decision | Sessions, database, guest sync, permissions, export, deletion and backups | 5–9 | T09, T10 and T16 on test data. |
| F. Photos | E and worker validation | Uploads, jobs, masks, drafts, edits and cost measurement | 7–12 | T08–T10, faster than manual entry and verified cleanup. |
| G. Style | C and editor | Versioned rules, expiry, reversal and comparison against baseline | 2–4 | T14 and an option without shopping. |
| H. Stores | Confirmed partner and E for accounts | Import, filters, outfit comparison, labels, payments and refunds | 7–12 | T11–T13, a real trial report and renewal decision. |
| I. Measurements | Fitting data and consent | Separate research prototype, error and utility analysis | Estimate after method selection | Demonstrate advantage over usual sizing for stated categories. |

The first technical milestone A–D totals **13–22 working days** under these assumptions. Demonstrate early and test with five people before the final build. Store interviews can start at A. Partner availability should never block local wardrobe work.

### First Persistent Mode session

1. Read this plan, inspect repository state and tools, preserve owner edits and keep a log of completed work and risks.
2. Prepare English scenarios and three fixtures for a minimal wardrobe, daily capsule and incomplete rainy-day wardrobe. Define expected outcomes before wiring the UI.
3. Prototype with separate interactive elements. Refine Today at 390 and 1440 px, then check 320 px, tablet and short landscape. Include ordinary user photography.
4. Build the first local journey from choosing clothes and an occasion to seeing a real computed outfit, swapping shoes, saving intent and returning after reload. Keep fixed examples separate.
5. Expand to D. Run type checks, builds, rule tests, end-to-end checks and visual review. Fix and repeat. Document startup, test data and what actually passed.
6. If forecasts, research photos or a partner are unavailable, continue independent work on clearly labeled fixtures. Keep fictional inventory private. Automated checks cannot establish user interest.

### Future scope

| Idea | Decision | Revisit when |
| --- | --- | --- |
| Start with one chosen item, laundry, skip today, warmer | First cycle | Review frequency and ease of swaps. |
| Plan tonight, trip packing, weekly capsule | After repeat wear is established | People regularly choose several days ahead. |
| Fitting-room photo check | Promising follow-up | Recognition and incremental combination counts work. |
| Receipt import, calendar, reminders | Separate opt-in tools | Observed time savings justify new permissions. |
| Virtual try-on and 3D avatar | Research backlog | Budget, consent and independent garment fidelity checks exist. |
| Endless feed, public appearance ratings, mandatory body photos, hidden ads | Exclude | These conflict with quick, respectful choice. |

**Final test.** Stores are off, the internet is down, the jacket is in the wash and there's a minute left to leave. Can the service still help someone choose real clothes or explain exactly what is missing? Once it can, ask whether a particular store can add something useful.
