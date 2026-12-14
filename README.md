# Rechess with Plus on Shopify

Rechess Plus is a one-time $9.99 unlock sold through the CozyDecor Shopify store.

Accounts and leaderboard
- Accounts live on the server (Netlify Blobs, store "rechess"), so a player signs in on any device and keeps their rating, stats, games and Plus.
- Passwords are hashed with scrypt on the server. The browser only keeps a sign-in token. Five wrong passwords lock sign-in for 30 seconds.
- Every finished game is sent to /api/games. The server replays the moves with the same chess rules as the page (netlify/lib/engine.mjs, made by tools/sync-engine.mjs) and works out the rating itself, so a typed-in rating can't be posted.
- Shared leaderboard at /api/leaderboard, shown in the Ranks tab and on the home rating card.
- Accounts made before accounts went online (kept only in one browser) move to the server the first time the player signs in on that browser. Their rating is kept up to 1200.
- Not built yet: password reset by email (needs an email sending service) and email confirmation.

How Plus works
- Plus is tied to the signed-in account's email. The paywall opens the store checkout for the "Rechess Plus" product in a new tab, with the player's email filled in.
- The page checks /api/plus/status (signed in only) every few seconds. That function asks Shopify for a paid order of Rechess Plus under that email, and turns Plus on when it finds one.
- A refunded or cancelled order turns Plus off again.

Deploy (Netlify)
- Publish folder: public. Functions folder: netlify/functions (already set in netlify.toml).
- Live on Netlify project playrechess (https://playrechess.netlify.app), linked to the GitHub repo wb476733-debug/playrechess, branch main.

Environment variables (add in Netlify, scope Functions)
- SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET: from an app made in Shopify's Dev Dashboard with the read_orders scope, protected customer data (level 1 and the email field) turned on, and installed on the store. The site trades them for a 24-hour token by itself. Mark the secret as a secret value.
- SHOPIFY_ADMIN_TOKEN still works instead, for an older admin-created custom app.
- Optional overrides: SHOPIFY_SHOP_URL, SHOPIFY_ADMIN_DOMAIN, SHOPIFY_PLUS_VARIANT_ID, SHOPIFY_PLUS_PRODUCT_ID. Defaults point at the CozyDecor store and the Rechess Plus product.
- Tap-by-tap steps are in SETUP-STEPS.md.

Before going live
- Publish the Rechess Plus product (it is a draft now) to the Online Store.
- Keep the online store without a password page, or checkout is blocked.
- Check that Shopify Payments payouts are set up.
- Make one test purchase.

Tests (need jsdom installed for the page tests)
- node tests/accounts-test.mjs: accounts, games, leaderboard against a local Netlify Blobs server
- node tests/ui-test.mjs: the real page signing up, playing, ranking, a second device, moving an old account online
- node tests/shopify-test.mjs: Plus against a stand-in Shopify
- After changing the chess engine in index.html run node tools/sync-engine.mjs (accounts-test checks they match).
