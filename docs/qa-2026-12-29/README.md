# Dress Code QA · December 29, 2026

Three testers reviewed the web app independently. A separate run checked the same issues through the interface. The local server on port 4173 initially failed to respond. Running `./start-dresscode.sh` brought both the API and the web client online. The testers used only test profiles and left the running app’s code and data untouched.

These reports describe the build before the update. The [retest](RETEST.md) covers the subsequent fixes. The reports and logs are English translations. The [original screenshots and results](https://github.com/snopshot26/DRESSCODE/tree/867381c/docs/qa-2026-12-29) show the Russian interface used at the time.

## Where the experience fell short

The original idea was to offer personal advice before someone had cataloged their wardrobe. The [plan](../../PLAN.md) took a different starting point. Section 04 opened with a demo and wardrobe setup. Section 07 used measurements to check a particular garment’s size chart. Section 09 treated shopping as a way to complement items people already owned. Even where the code followed the plan, a new user could struggle to get personal advice.

- [Morning routine on a phone](morning/REPORT.md) covers first use, plans for the day and how temperature affected shoe choices.
- [Photos and personalization](vision/REPORT.md) compares two measurement profiles with identical wardrobes and tests one group photo against four separate files.
- [Shopping](shopping/REPORT.md) covers a new profile, sizes, budgets and sample inventory.

## Recommended fixes in priority order

| Area | Relevant files | What to verify |
| --- | --- | --- |
| 1. Weather | `src/domain/weather.ts`, `src/components/Context.tsx`, `src/domain/stylist.ts` | “Minus five” and −5 lead to the same conditions or a request for clarification. A new request clears the previous automatic evening temperature. Closed-toe shoes take priority even for a short outing at +5 °C. |
| 2. Requests | `src/domain/requests.ts`, `src/components/Context.tsx` | “Without” and “I don’t want” exclude the named items from every outfit for the day. The app explains conflicting constraints and honors preferences given before wardrobe setup. |
| 3. Sizes | `src/components/Shop.tsx`, `src/domain/market.ts` | Shoes and clothing have separate filters. EU 42 and 42 give the same results when the sizing system is known to be European. If it is unknown, the app asks for clarification. |
| 4. Home screen | `src/components/Today.tsx`, `Profile.tsx`, `BodyScan.tsx`, `Photos.tsx` | A new profile offers two independent paths. After uploading a photo of themselves, users see a fit example with an explanation or a list of missing information. After adding clothes, they can immediately build an outfit for their day. |
| 5. Shopping | `src/components/Shop.tsx`, `src/domain/market.ts` | Users can get an outfit and a shopping list with an empty wardrobe. The app labels ads, lets users search again with new filters and gets prices and availability from a real source. |

## Original results and scope

[The first full run](https://github.com/snopshot26/DRESSCODE/blob/867381c/docs/qa-2026-12-29/intent/results.json) included ten checks. Both controls passed and eight checks found discrepancies. Three of the eight failures exposed the same problem with negation. This targeted set cannot estimate the success rate across all user requests.

The screenshots and data cover only the web app. The testers did not assess a hardware camera, a native build, a physical phone, measurement accuracy on people or fulfillment by a real store.

## Run the checks

From the project root, with Node.js 24, project dependencies and Playwright Chromium installed, run

```sh
npm run build
node --import tsx tests/acceptance/intent.mjs
```

The [acceptance script](../../tests/acceptance/intent.mjs) starts a temporary server with its own in-memory database. Each independent scenario gets a fresh profile. The change-of-plans check keeps both requests in one session. The script writes results to `.local/intent-check/` and exits with code 1 on a discrepancy. This run is separate from the original 140 browser checks.

## English edition

All ten [English request checks](intent/results.json) passed on December 29. The screenshots in `intent/` show the corresponding English screens. To reproduce the checks, build the site and run `node --import tsx tests/acceptance/intent.mjs`. The script writes new captures and results to `.local/intent-check/` using a temporary database and isolated browser profiles.
