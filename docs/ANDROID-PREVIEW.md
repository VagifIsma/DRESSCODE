# Android preview and shared server

## Try the app on one phone

Open the [Android preview workflow](https://github.com/VagifIsma/DRESSCODE/actions/workflows/android-preview.yml), choose a successful run on `wardrobe-studio` and download the **DressCode-Android** artifact while signed in to GitHub. Extract the ZIP. It contains a release-signed APK and SHA256SUMS. The workflow verifies the APK signature and the packaged CLIP model before upload. The artifact expires after 14 days. Use **Run workflow** to build a new copy.

The app targets Android 7.0 or newer. Start with the guest wardrobe, add a shirt, trousers and shoes, then try **Wardrobe → Visual search**. The sample site only demonstrates a subset of the app. It cannot host user accounts.

Export an encrypted backup before replacing an older debug build. Android may require uninstalling it first, which clears local data. The personal workflow now uses one release certificate and an increasing version code. Its SHA-256 fingerprint is `B5:BA:BB:76:F1:00:D4:9A:52:A0:ED:0A:8C:03:8F:F8:3B:59:4F:B8:76:36:50:05:3F:6F:12:04:72:85:5B:29`. Test upgrades on hardware before relying on them.

## Connect two phones

Run a single instance of the API with a persistent PostgreSQL database on a host with Docker Compose, a public DNS hostname and inbound TCP 80 and 443. Point DNS to this host first. Use a fresh deployment directory. Set the following in a private `.env` file with restricted permissions. Generate the two secrets independently with `openssl rand -hex 32`. Never commit them.

```dotenv
DC_DOMAIN=wardrobe.example.org
DC_DB_PASSWORD=replace-with-random-hex
DRESSCODE_VAULT_KEY=replace-with-independent-64-character-hex
```

```sh
docker compose up -d --build
docker compose ps
curl -fsS -H 'x-dresscode: 1' https://wardrobe.example.org/api/health
```

Replace the example domain in both places. Caddy serves HTTPS and forwards to the internal app. PostgreSQL has no published port. The Compose stack persists database files, deletion records and certificate data in separate volumes. Arrange encrypted backups of PostgreSQL, the erasure journal and the independent vault key before adding real accounts. Changing a password in the environment alone does not rotate an existing database credential. Per-IP limits may be shared behind the proxy. Configure trusted proxy limits, monitoring and [operator controls](SECURITY-READINESS.md) before a public launch.

Both phones must use the same server. Open **Profile → Sign in or create account → Sync server**, enter the HTTPS origin without a path and save. Register different accounts, share the member codes and follow each other to test messages. Enable guest transfer only if you intend to copy those items into the account. For synchronization testing, sign in with the same account on both devices instead.

## Optional Google sign-in on Android

Use the [Android Credential Manager setup](https://developer.android.com/identity/sign-in/credential-manager-siwg) and [Google ID token verification guidance](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token). Configure the consent screen and test users in Google Cloud. In one project create both of these OAuth clients.

- An Android client for `studio.dresscode.wardrobe` using the SHA-1 of the actual APK signing certificate. Read the SHA-1 fingerprint with `apksigner verify --print-certs DressCode-preview.apk`.
- A Web application client used as the server audience. Only its public client ID belongs in the configuration. Never put a client secret in the application or repository.

Set `DRESSCODE_GOOGLE_CLIENT_ID` on the server and recreate the app container. Set the repository Actions variables `DRESSCODE_GOOGLE_CLIENT_ID` and `DRESSCODE_API_URL` to the same Web client ID and the public HTTPS origin respectively. Rebuild Android, verify the Android signing certificate registration and install. For a local build, set `VITE_GOOGLE_CLIENT_ID` and `VITE_API_URL` before running `npm run build:android` with JDK 21 and Android SDK 36.

The Google button appears only in a configured Android build with a fixed HTTPS server. After password registration, open **Account and sign out → Security and devices → Google sign-in**. Enter the account password and choose **Connect Google**. Sign out, then use **Sign in with Google**. Disconnect it in the same settings. Password recovery clears the link. The server checks issuer, audience, signature, expiry and a single-use nonce, and stores the provider subject. It never links accounts by email. A linked identity does not recover a private wardrobe passphrase.

The automated identity tests use locally signed test tokens and a simulated Google key endpoint. Test the Android account chooser and production certificates on hardware before distribution.
