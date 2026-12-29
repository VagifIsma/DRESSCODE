# Running Dress Code

This guide covers the 1.0 private preview. One computer can run the web client, account server and operator tools. Mobile builds include the interface and both models.

## Community on a shared server

All members must use the same DRESSCODE server. A local-only server has its own separate community. The server creates community tables on startup for SQLite or PostgreSQL. Community requests require an active account session. The feed uses pages of 12 posts. Members can publish a validated combination of template keys and colors. They cannot send photos, arbitrary captions or private profile data in a post. Ratings are unique per account and post. The feed returns totals and the current member’s own rating.

Posts, follows, bookmarks and votes live on the server outside the wardrobe backup. Deleting an account removes its posts and interactions through foreign-key cascades. Deleting a post removes ratings and bookmarks from the live database. Treat database snapshots as private data. A restore of an older snapshot can bring back individual posts removed after the snapshot. The account erasure journal covers whole accounts only.

## Local setup

**Portable Windows build.** Extract the complete x64 ZIP to a writable folder under your user profile. Launch `start-dresscode.cmd`, open [the local app](http://127.0.0.1:4173/) and leave the terminal open. Press Ctrl+C to stop. Windows file access follows the folder ACL. Keep the folder and any snapshots private to your Windows user.

**Portable Linux build.** On x86-64 Linux with glibc, extract the entire archive, change to `DRESSCODE` and run `./start-dresscode.sh`. Open [the local app](http://127.0.0.1:4173/). Stop it with Ctrl+C. The launcher listens on this computer only. To avoid a port conflict, use `PORT=4183 ./start-dresscode.sh`. The browser keeps separate storage for each port.

**Source checkout.** Use Node.js 24 and npm from the directory containing `package.json`. The first install and model download require internet access.

```sh
npm ci --include=dev
npm run build
npm start
```

On Linux, `./start-dresscode.sh --build` uses the installed runtime or a local copy in `.local/tools/node`. For live reload, run `npm run dev`. Vite serves the app on port 5173 and proxies the API on 4174. Rebuild after changes to refresh the PWA and models in `dist`. Opening `index.html` directly bypasses the server.

On a development machine with tools in `.local`, use `./start-dresscode.sh --npm run build`, `./start-dresscode.sh --npm run build:android` or `./start-dresscode.sh --npm run test:e2e`. The launcher discovers the JDK, Android SDK and WebKit for that command only. The source archive excludes those tools.

## Configuration

Copy `.env.example` to `.env` to override defaults. Process variables take precedence. Use the same working directory for all commands and absolute paths for persistent data. The portable equivalent of `npm start` is `./runtime/node --env-file-if-exists=.env runtime/start.mjs`.

| Setting | Purpose |
| --- | --- |
| `DRESSCODE_HOST`, `PORT` | Default to 127.0.0.1 and 4173. Binding to an external interface requires an HTTPS `PUBLIC_ORIGIN`. |
| `PUBLIC_ORIGIN` | Full origin such as `https://wardrobe.example.org` without a trailing slash. Enables Secure cookies. Serve the web client and API from the same origin. |
| `NODE_ENV` | Set to `production` for deployment. |
| `DATABASE_URL` | SQLite path (default `.local/data/dresscode.sqlite`), a dedicated `postgresql://` database or `:memory:` for isolated tests. |
| `ERASURE_LOG` | Persistent JSONL file of deleted IDs and timestamps. SQLite defaults to a sibling file ending in `.erased.jsonl`. Set explicitly for PostgreSQL. |
| `EDITION_DIR` | Preserve this editorial directory across upgrades. |
| `OPEN_METEO_API_KEY` | Server-side forecast key. Local noncommercial previews can run without it. In production or with `PUBLIC_ORIGIN`, missing keys leave manual weather entry available. |
| `VITE_API_URL` | Optional HTTPS origin without a path for a custom mobile build. Set at build time. All `VITE_*` values are public. |
| `DRESSCODE_STATIC_DIR` | Select a built site directory when hosting multiple builds. Defaults to `dist`. |

Check process health without reading accounts.

```sh
curl -fsS -H 'x-dresscode: 1' http://127.0.0.1:4173/api/health
```

The `weather` field reports configuration. Request a city forecast to test the provider. A standalone preview APK without a server queries Open-Meteo directly. For commercial use, choose an [Open-Meteo plan](https://open-meteo.com/en/pricing), configure a server key and set `VITE_API_URL` at build time.

## Phone and internet access

1. Configure a domain and trusted certificate. Serve the app at the domain root behind an HTTPS reverse proxy. Keep the process on 127.0.0.1 for a same-host proxy. Forward both the site and `/api/` on one origin. Set `PUBLIC_ORIGIN` and restart. The build creates no public address.
2. Allow 36 MiB for `PUT /api/vault` to accommodate the 35 MiB sync limit plus the envelope. Preserve `X-Dresscode`, `X-Wardrobe`, `Origin` and `Cookie`. Disable API caching. Exclude bodies, access headers, forecast request URLs and wardrobe data from logs.
3. Support root assets and hash routes such as `/#closet`. Serve correct MIME types for JavaScript, WebAssembly, WebP and fonts. Allow both large ONNX downloads. Before deploying an update, test opening the previous version offline and accepting the update on reconnection.
4. Keep the database and erasure log outside `dist`, accessible only to the service account. Wardrobes and exports lack end-to-end encryption. Protect disks and backups with encryption and access controls. Use a separate test database.
5. Review rights, consent, withdrawal, retention, advertising disclosures and local data policies before launch. Test load and address limits. The single-process server keeps rate limits and the weather cache in memory. A proxy can cause users to share limits.
6. On a physical phone, test registration, photos, filters, disconnection and recovery. Enter the HTTPS server in the APK's sign-in settings. An HTTPS site can be added to the home screen, including on an iPhone without Xcode.

## Storage and recovery

Guests must export their own data from **Profile → Data and privacy**. Server backups exclude guest wardrobes and unpublished drafts. Registered users can access their wardrobe elsewhere after sync finishes. Sessions last 30 days. Changing a password ends other sessions. Email recovery is unavailable.

### Device storage

IndexedDB holds confirmed items, images and temporary drafts. Schema v4 splits large values into chunks of up to 24,576 code units. One transaction with [strict durability requested](https://www.w3.org/TR/IndexedDB/#transaction-durability) writes the chunk list, item data and version. User exports remain single JSON files. Model weights use a separate browser cache.

Old entries migrate on save. Older Android WebViews could abort an entire transaction on a [large value read failure](https://developer.chrome.com/release-notes/130#improved_error_reporting_in_indexeddb_for_large_value_read_failures). A damaged photo now leaves the other items accessible. Signed-in clients check the server copy and block incomplete uploads when local changes need resolution.

If a wardrobe fails to open, check free space and retry. For a guest, select a saved JSON export. For an account, check the copy on the same server. Compare item, outfit and diary counts. Replacement affects the selected owner's local copy and temporary drafts. Keep the app and its data until you verify the backup. Inspect the restored content and export a fresh file.

### SQLite

Startup creates the tables. Keep a persistent `ERASURE_LOG` separate from any restored location. Use the actual live log path for both server and commands. The example uses a private operator directory. You can save a snapshot during operation. **Stop writes before restoring.**

```sh
export ERASURE_LOG=/srv/dresscode/private/erased.jsonl
npm run snapshot -- save /srv/dresscode/backups/closet-01.sqlite
npm run snapshot -- restore /srv/dresscode/backups/closet-01.sqlite /srv/dresscode/data/checked-01.sqlite
```

For portable Linux replace `npm run snapshot --` with `./runtime/node --env-file-if-exists=.env runtime/snapshot.mjs`. Both commands require a new destination and support for hard links within its directory. Snapshots exclude active sessions. The tool checks integrity and foreign keys and reports snapshot date, remaining accounts and applied deletions.

**If the current log is missing, stop recovery until it is available.** An empty or snapshot-era log could restore deleted accounts. Restore into a new path. Point `DATABASE_URL` to the checked output, keep the current `ERASURE_LOG` and require fresh sign-in. Verify that a surviving test account works and a deleted account remains inaccessible before reopening access. Use the saved snapshot only as input to `restore`.

### PostgreSQL and retention

Use a dedicated database. Startup creates tables and indexes. Use PostgreSQL backup tools and exclude rows from `sessions`. Restore into a clean database with the current `ERASURE_LOG`. Start behind restricted access and verify deletions. Before listening, the server replays the log and cleans up marked records. The snapshot utility supports SQLite only.

The plan proposes rotating snapshots within 30 days. Configure rotation in storage and test a separate restore. Account deletion removes live data and sessions. A database marker remains for 35 days to clear returning devices. The external log has no automatic truncation. Keep it current until all affected backups expire. Servers cannot immediately erase offline devices or personal exports.

## Checks and releases

```sh
npm run assets:check
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
npm run test:visual
npm run studio:build
npm run studio:check -- --all
```

Install the browser engines' system libraries. Playwright starts a temporary database and server on port 4273. Use `DRESS_WEBKIT` for a separate WebKit installation. Never point `DRESS_TEST_URL` at production. For PostgreSQL, set `TEST_DATABASE_URL` to a test database and run `node_modules/.bin/tsx --test tests/server.test.ts`.

**Visual checks.** After building, `npm run test:visual` starts an isolated server and a fixed-clock Chromium session. It compares Today and wardrobe views with three PNG files in `docs/screens`. A pixel differs if any channel changes by more than 12. The frame tolerance is 0.3%. Inspect `.local/visual-check`, browser versions and font smoothing before updating references. The script leaves them unchanged.

**Performance.** Run `npm run benchmark:ui` after building and installing Playwright Chromium. It manages a temporary server, measures loading and response in five profiles per size and times outfit selection with 5, 30, 150 and 500 items. For Android, open a matching debug APK on a test emulator and use its adb ID in `DRESSCODE_EMULATOR=emulator-5554 npm run benchmark:ui`. This runs the current source function inside the active WebView. Results go to `.local/performance-web.json` or `.local/performance-android.json`. See the recorded [web](performance-web.json) and [Android](performance-android.json) runs.

**Studio.** Build `delivery/DRESSCODE-studio.html` with `npm run studio:build`. Check it offline in Chromium, Firefox and WebKit with `npm run studio:check -- --all`. Omit `-- --all` for Chromium only. Set `DRESS_STUDIO` to check a different file. Screenshots and a sample edition go to `.local/studio-qa`. See the [Studio guide](STUDIO.md).

**Windows.** On Windows x64 with Node.js 24, npm and tar.exe, run `npm ci --include=dev` and `npm run package:windows`. Set `NODE_LICENSE` to the matching Node.js license file when it is outside the runtime directory. The result is `delivery/DRESSCODE-windows-x64.zip`. The archive excludes the live database and local configuration.

**Linux.** Run `npm run package:linux` on x86-64 Linux. The script uses the current Node executable and `LICENSE` from the parent of its `bin` directory. Set `NODE_LICENSE` for another location. The package includes `dist`, Studio, compiled commands, measurements and instructions. It excludes the live database.

**Android.** Install JDK 21, Android SDK 36 and Build Tools 36. Set `ANDROID_HOME` and `JAVA_HOME`. Allow Gradle and Maven access on first use. Run `npm run build:android` to create `android/app/build/outputs/apk/debug/app-debug.apk`. Supported ABIs are arm64-v8a, armeabi-v7a, x86 and x86_64 with minSdk 24 and targetSdk 36. Run `cd android && ./gradlew :app:testDebugUnitTest` for local tests. From that directory use `./gradlew :app:connectedDebugAndroidTest` with a dedicated emulator. Back up personal data before changing signatures. Use your release key, increment the version code and verify the signed build before distribution.

**iOS.** On a Mac with Xcode, install dependencies, run `npm run mobile:sync` and then `npx cap open ios`. Choose a team, available bundle ID and device. The project uses Swift Package Manager, iOS 15+ and the local web model worker. Check camera and library permissions on hardware. Match `PrivacyInfo.xcprivacy` to actual usage and [Capacitor plugins](https://capacitorjs.com/docs/apis/filesystem). The complete source project includes a separate guide in `docs/IOS.md`.

**Source and Xcode archives.** Use Python 3.11+. Run `python3 scripts/package-delivery.py source` after preparing the models to package allowed source files, models, docs and tests into `delivery`. For iOS, run `npm run mobile:sync`, then `python3 scripts/package-delivery.py ios`. The archive includes compiled UI, assets and local plugin sources. Packaging checks resources, configuration, photo usage descriptions, Swift package paths and ZIP integrity. Compile and sign separately on a Mac.

From `delivery`, run `sha256sum -c SHA256SUMS` to verify distributed files. Recalculate hashes after rebuilding. See [operator procedures](PARTNERS.md) and [first steps](LAUNCH.md).

## Baku map and availability

The map uses modified [OpenStreetMap](https://www.openstreetmap.org/copyright) data from [Geofabrik Azerbaijan](https://download.geofabrik.de/asia/azerbaijan.html). The ODbL 1.0 dataset is available at `public/baku.json` in source and `/baku.json` on the server. Install Python packages `osmium` and `shapely`, update the source date in the script and run `python3 scripts/city-map.py azerbaijan-latest.osm.pbf` from the project root. Geolocation requires permission on localhost, HTTPS or native. Users can place a pin manually. Distance calculations stay on the device.

`src/domain/nearby.ts` lists categories and storefronts. The map requests public pages for [Decathlon](https://wolt.com/en/aze/baku/venue/decathlon), [Tudors](https://wolt.com/en/aze/baku/venue/tudorss), [Meshque](https://wolt.com/en/aze/baku/venue/meshque-azerbaijan), [Neftçi](https://wolt.com/en/aze/baku/venue/neftchi-pfk) and [Sabah](https://wolt.com/en/aze/baku/venue/sabah-fanstore). Web requests use `GET /api/nearby/:shop` with a three-minute cache. Mobile builds access pages directly. Images load from `imageproxy.wolt.com` without a page referrer. Product links open externally. Requests to Wolt exclude photos, measurements and coordinates.

Listings need a public shop link, price and recognized category. Disabled items and zero stock are hidden. Quantities appear only with explicit storefront permission. Check times describe the page request. Source outages, layout changes and store moves can interrupt loading. Review coverage and reuse rights before commercial release. Physical stock, size availability and reservations need a separate store feed. Paid placements and partner imports run separately.

Map sizing uses explicit labels only. Height helps distinguish listed lengths. Confirm fit against a size chart. The inspiration feed learns locally from item ratings, category and color combinations, fit, formality and prints. Negative votes reduce priority. Daily constraints and personal exclusions take precedence. Reset preferences at the end of the feed.
