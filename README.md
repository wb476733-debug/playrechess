# Rechess with Plus on Shopify

Rechess Plus is a one-time $9.99 unlock sold through the CozyDecor Shopify store.

How it works
- The paywall opens the store checkout for the "Rechess Plus" product in a new tab, with the player's email filled in.
- The page checks /api/plus/status every few seconds. That function asks Shopify for a paid order of Rechess Plus under that email, and turns Plus on when it finds one.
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

Tests
- tests/shopify-test.mjs (12 checks) runs the site against a stand-in Shopify (needs jsdom): node tests/shopify-test.mjs
