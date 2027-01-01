# Dress Code

**Plan an outfit from clothes you already own.** Tell Dress Code about your day, the weather and a piece you want to wear. It builds looks around your constraints and learns from what you actually wore.

[**Live demo ↗**](https://vagifisma.github.io/DRESSCODE/) · [Quick start](#quick-start) · [Try a day](#try-a-day) · [Architecture](#architecture) · [User guide](USER-GUIDE.md) · [Privacy](docs/SECURITY-READINESS.md)

[![Animated walkthrough of the planner, similar pieces and example store dashboard](docs/screens/wardrobe-studio.gif)](https://vagifisma.github.io/DRESSCODE/)

**Try it in your browser.** Change the weather, select a garment to find similar pieces, then pause a sample campaign in the store dashboard. The [interactive preview](https://vagifisma.github.io/DRESSCODE/) uses 32 illustrations and fictional inventory. Photo input and signed-in tools are available in the [full app](#quick-start).

[Open DressCode on Vercel](https://dresscode-nine-kappa.vercel.app) · [Cloud deployment and account setup](docs/CLOUD.md)

The web app and the latest Android preview use the same Fastify API and Supabase PostgreSQL database. Guest mode stays local. Select **Create without email recovery** to register with a username and password without linking an inbox. Save a recovery code under Security and devices.

## Find your way around

- **Today** shows one outfit at a time. Tap **Choose city** to get the forecast, then **Suggest an outfit** to apply it.
- **Wardrobe** groups Items, Outfits, Diary and Studio. Pick a tool in Studio to plan a week, explore local fashion or ask the stylist.
- **Ideas** groups For you, Following and Explore. Search by public bio or member code. The plus button opens Create. The other shortcuts open Notifications and Messages.
- **Map** lets you pick a country, region and city. Opening the street map sends the selected area and your IP address to OpenStreetMap. The Baku store map also works offline after setup.
- **Profile** shows your collection. Use the moon or sun for appearance and Settings for measurements, preferences and backups.

For a guest-only web preview, build with `VITE_STATIC_PREVIEW=1` and serve `dist/` over HTTPS. Data stays in this browser. Export a backup before switching domains. The preview uses Open-Meteo's non-commercial endpoint and has no shared accounts, synchronization or live community.

## Wardrobe Studio

This is [Vagif Ismayilov’s](https://github.com/VagifIsma) development fork of [Dress Code by SnopShot](https://github.com/snopshot26/DRESSCODE). The original project provides the wardrobe, local recognition, outfit engine and mobile clients. [Upstream pull request #1](https://github.com/snopshot26/DRESSCODE/pull/1) covers the first set of contributions. Visual search, the merchant dashboard and the interactive demo are developed in this fork.

| Contribution | How it works |
| --- | --- |
| [Visual search](src/vision/vector.ts) | Find similar items in your own wardrobe or the catalog. A browser worker creates CLIP embeddings and Orama ranks them in memory. |
| [Merchant dashboard](docs/PARTNERS.md#merchant-dashboard) | Inspect stock by branch, update prices, preview CSV changes and pause offers for an assigned partner. |
| [Personal stylist](src/domain/adviser.ts) | Ask for a warmer look, change the occasion or select a color from a photo. Logged wear influences suggestions for similar days. |
| [Fashion atlas](src/components/Atlas.tsx) | Compare three cities, review your week and plan for a destination. Dated runway reports and community observations appear separately. Small samples stay hidden. |
| [Private wardrobe](src/storage/private.ts) | A separate passphrase protects confirmed clothes and photos before sync. Saved drafts stay on the device. |
| [Community](server/network.ts) | Approve followers, vote between illustrated outfits and share a capsule with a mutual follower. |
| [Shopping](src/domain/buy.ts) | Compare offers, check sizing and see how many outfits a purchase could complete. Watch a price and check for a drop on the next store visit. |

## Android preview

[Download a test build](https://github.com/VagifIsma/DRESSCODE/actions/workflows/android-preview.yml) · [Phone setup, PostgreSQL and Google sign-in](docs/ANDROID-PREVIEW.md)

Guest mode works without a server. Shared accounts need a deployed HTTPS API. Google sign-in needs configured OAuth clients and a matching signing certificate.

## Quick start

Install **Node.js 24** and Git. The first build fetches an [89 MB vision model](docs/MODELS.md) and checks its SHA-256 digest. You can try the wardrobe as a guest without API keys.

```sh
git clone --branch wardrobe-studio https://github.com/VagifIsma/DRESSCODE.git
cd DRESSCODE
npm ci --include=dev
npm run build
npm start
```

Open [localhost on port 4173](http://localhost:4173/). Use `npm run dev` for live reload.

## Try a day

1. On **Today**, select **Choose my items**. Add jeans, trousers, a shirt, a sweater, a jacket and two pairs of shoes. Choose **Build an outfit**.
2. Enter the weather manually. Try “Office this morning, dinner tonight. I want jeans. Walking 40 minutes, back by 9 pm.”
3. Pin a piece, swap the shoes and save a look. Open **Wardrobe → Studio → Ask stylist** to try a different occasion.
4. Record what you wore in **Wardrobe → Diary**. Visit **Fashion atlas** to see the weekly recap.

<p align="center">
  <img src="docs/screens/mobile.png" alt="Suggested look on a phone" width="30%">
  <img src="docs/screens/closet.png" alt="Wardrobe tabs and item import" width="30%">
  <img src="docs/screens/profile-dark.png" alt="Private profile in dark mode" width="30%">
</p>

## Architecture

```mermaid
flowchart LR
  subgraph Device
    UI["React · TypeScript · Capacitor"]
    Vision["ONNX Runtime · U²-Netp · CLIP"]
    Stylist["Outfit engine and wear history"]
    Local[("IndexedDB")]
    UI <-->|"Photo review"| Vision
    Vision --> Search["Orama · 512-dimensional image vectors"]
    UI <--> Stylist
    UI <-->|"Local saves"| Local
  end
  UI <-->|"Optional account sync"| API["Fastify"]
  UI -->|"Illustrations and opt-in photos"| API
  API <--> DB[("SQLite or PostgreSQL")]
```

Recognition runs locally. The optional paid photo renderer sends two selected images to FASHN with explicit consent. Illustrated posts share colors and garment types. Photo posts and 24-hour stories require a separate selection and consent. Only mutual followers can view their photo thread. The service can read shared media and direct messages. Keep the separate wardrobe passphrase safe because account recovery cannot restore it.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e -- --project=desktop --project=phone
```

The fork passed 80 Node checks, including [catalog retrieval and merchant access](tests/merchant.test.ts). Browser checks covered [photo search](tests/ui/vector.spec.ts), [inventory editing](tests/ui/merchant.spec.ts), [second-device unlock](tests/ui/next.spec.ts) and [price alerts](tests/ui/priceWatch.spec.ts) in Edge at desktop and phone sizes. Local checks used SQLite and simulated responses for mail and paid rendering.

Build the standalone demo with `npm run demo:build` and check the output with `node scripts/demo-check.mjs` after installing Chromium. Only the generated files in `.local/pages` belong on the static site. The interactive preview does not load the full model or a backend.

[Deployment and recovery](docs/OPERATION.md) · [Security readiness](docs/SECURITY-READINESS.md) · [Models and data](docs/MODELS.md) · [Partner inventory](docs/PARTNERS.md) · [Studio for teams](docs/STUDIO.md)

## Shared media and sync

The managed server encrypts wardrobe snapshots containing photos or private envelopes before writing them to a private Supabase bucket. It splits large transfers into authenticated parts and checks the complete snapshot before updating its revision. The client retains size limits of 35 MiB for ordinary sync and 50 MiB for encrypted envelopes. Existing snapshots migrate on the next successful save. Back up both the database and the private bucket together.

Social photos are separate encrypted database records in managed deployments. The app resizes selected images and omits the original file metadata. A member can have up to 80 active photos. Stories stop displaying after 24 hours and expired records are removed on the next upload. The browser can opt into generic message alerts with Web Push. Native Android notifications require a separate provider.

Profile settings include English, Russian, Turkish and Azerbaijani for navigation and selected controls. Some screens still use English. Verification codes require a configured email sender and an OTP template. Google requires OAuth clients for the specific origins and signing key.

## Scan an outfit and match a piece

In **Wardrobe → From photo**, choose **On a person** for a head-to-toe shot of one person. Auto checks individual photos for a person. Batches default to single garments. Review every extracted cutout and uncheck any poor results before saving. The [ATR human parsing model](https://huggingface.co/pirocheto/schp-atr-18) runs in a local worker. Its first web download is about 69 MB. Hair and skin labels are discarded and both shoes form one item. Clothing that overlaps can merge, especially shirts and jackets. Use the crop tool for corrections. Inference never uploads the source. Confirmed pieces follow your existing sync preferences.

Open any available item to see **Wear it with**. Each row ranks eligible wardrobe pieces for that category. **Yours** selects real clothes for Review outfit. **Style idea** previews an illustration without adding inventory. Tap the weather bar to select a city, manually enter conditions, or request an approximate city from the hosting provider. Confirm the city and apply the forecast. The current temperature, lowest apparent temperature before your return, precipitation and wind influence the results. If the forecast proxy is unavailable, the app may send rounded coordinates directly to Open-Meteo.
