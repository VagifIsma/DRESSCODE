# DressCode cloud setup

## Runtime boundaries

The web app and Android client share the Fastify API. Local development uses SQLite. The managed deployment uses PostgreSQL with a private dresscode schema. Garment photographs and the optional avatar remain part of the private wardrobe. There is no public storage bucket. Community posts contain illustration IDs and colors. Member discovery matches member codes and opt-in biographies.

Supabase Auth verifies email ownership via a one-time code. Fastify still owns the password hash, account ID, session cookie, passkeys and wardrobe. Existing accounts can continue using their previous sign-in credentials. Email recovery is available only to accounts that enrolled with a verified email. Password reset revokes existing sessions. It cannot unlock a wardrobe protected by an independent encryption passphrase.

## Server

1. Create a Supabase Free project. Use a direct PostgreSQL connection that supports startup options and verified TLS. Configure a dedicated database role with a private schema named `dresscode` and schema creation permission. Keep that schema out of the Data API. Do not point an existing production database at a different search path without migrating its tables first.
2. In Supabase Auth, enable email OTP. Include `{{ .Token }}` in the templates for sign-up and magic link emails. Configure custom SMTP for delivery to external addresses. Use a verified sending domain. The optional Resend login alert integration is separate.
3. Import [the Render blueprint](https://render.com/deploy?repo=https://github.com/VagifIsma/DRESSCODE) from `wardrobe-studio`. Check the Free plan. Supply `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and the exact HTTPS frontend `PUBLIC_ORIGIN` without a trailing slash. Keep the generated vault key in secure storage for recovery. Never put database credentials, SMTP credentials or the vault key into client builds.
4. Check `GET /api/health` and `GET /api/identity` with the `x-dresscode: 1` header. The second response must indicate `emailCodes: true`. Test signup, receipt of the code, login and password reset using an inbox you control.
5. For Android, configure the Render HTTPS origin under Account or set `VITE_API_URL` before the native build. Google sign-in on Android separately needs a registered client and matching app signing identity.

## Frontend

Run `node scripts/publish-web.mjs --guest` for a local-only guest build. To build the connected version, set `DRESSCODE_API_ORIGIN` to the HTTPS Fastify origin and run `node scripts/publish-web.mjs` without flags. The script checks both endpoints and generates a static site with an API rewrite under `dist-web/`. Deploy that directory to the existing DressCode Vercel project. The rewrite keeps the browser session on one origin. Check that /api/health returns JSON on the frontend domain before enabling registration.

Test large photo transfers against hosting limits before inviting users. Keep a backup before changing origins. The free forecast endpoint is for non-commercial testing. For a commercial deployment, turn off NONCOMMERCIAL_PREVIEW and configure the weather provider.
