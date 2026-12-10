# Freekey Muse Activation

Cloudflare Workers + D1 + static frontend starter for `museai.freekey.my.id`.

## Included
- Customer storefront with four packages; package 3 is WhatsApp manual activation and package 4 is Coming Soon.
- Admin-set LKR prices and enable/disable controls.
- Admin inventory for package 1 login details and package 2 pre-created activation codes.
- Customer stock counts for packages 1 and 2.
- PayPal order creation and server-side capture verification before delivery.
- Automatic customer confirmation email with order details, activation credentials/code, clickable inbox/site links and activation guide (Resend).
- Admin order list and inventory audit status.

## Important before going live
1. Customer email is collected at checkout. After PayPal capture is verified and stock is delivered, the Worker sends the order confirmation and activation details using Resend. Email delivery requires `RESEND_API_KEY` and `EMAIL_FROM` in the Production Worker environment. Verify the sender domain in Resend before using your own sender address.
2. The configured LKR-to-USD conversion is a placeholder (`USD_PER_LKR`). Set it to the exchange rate and pricing policy you intend to use. PayPal checkout currently charges USD converted from the LKR admin price.
3. The current PayPal integration verifies the capture server-side when the buyer returns to the success page. For production resilience, configure PayPal webhooks and reconcile `PAYMENT.CAPTURE.COMPLETED` events so delivery also completes if the buyer closes the browser after paying.
4. Keep the admin password and session secret strong. Never put PayPal secrets in frontend code.
5. Only upload accounts/codes you are authorized to resell. Ensure Muse AI's terms permit the account activation/resale workflow.
6. Do not store customer Gmail passwords. Package 2 inventory contains only the activation code the admin has supplied.

## Deploy

### 1. Create Cloudflare D1
```bash
npm install -g wrangler
wrangler login
wrangler d1 create freekey-muse-db
```
Copy the returned `database_id` into `wrangler.toml`.

### 2. Initialize schema
```bash
wrangler d1 execute freekey-muse-db --remote --file=./schema.sql
```

### 3. Set secrets
```bash
wrangler secret put ADMIN_PASSWORD
wrangler secret put PAYPAL_CLIENT_ID
wrangler secret put PAYPAL_CLIENT_SECRET
```
Set `PAYPAL_ENV` to `sandbox` for testing or `live` for production. This setting is important: if it is omitted, this Worker defaults to Sandbox. For your live website, set the Production variable `PAYPAL_ENV` to `live`:
```bash
wrangler secret put PAYPAL_ENV
```
Enter `sandbox` or `live` when prompted. `USD_PER_LKR` in `wrangler.toml` is a placeholder and should be updated before launch.

### 4. Configure customer email delivery
Create a Resend account, verify a sending domain, then add these Production Worker settings in Cloudflare Dashboard → Workers & Pages → freekey-muse-activation → Settings → Variables and Secrets:
- Secret: `RESEND_API_KEY` (your Resend API key)
- Variable: `EMAIL_FROM` (for example `Freekey Muse <orders@your-verified-domain.com>`; use an address on the domain you verified in Resend)

For an existing D1 database, apply the email-status migration once:
```bash
wrangler d1 execute freekey-muse-db --remote --file=./migrations/0002_order_email.sql
```
For a brand-new database, `schema.sql` already includes the email columns.

### 5. Deploy
```bash
wrangler deploy
```

### 6. Connect domain
In Cloudflare Dashboard, open the Worker > Settings > Domains & Routes and add `museai.freekey.my.id`. Ensure the domain is in the same Cloudflare account/zone and follow the dashboard DNS instructions.

### 7. Configure inventory and prices
Open `/admin.html`, sign in with `ADMIN_PASSWORD`, set package prices in LKR, then add inventory:
- Package 1: one account credential bundle per inventory row. The buyer sees the assigned bundle after payment.
- Package 2: one admin-created activation code per inventory row. The buyer sees the assigned code and `https://muse.freekey.my.id/` guide link can be included in the code's delivery text or added to the success page.

### Local development
```bash
wrangler dev
```

## Notes
- The admin API uses an eight-hour opaque session token stored as a SHA-256 hash in D1. Email delivery status is visible in the admin Orders tab. Failed email sends can be retried by reopening the order success URL; the Worker avoids duplicate sends for already-sent emails.
- Payment amounts are converted to USD for PayPal because PayPal Checkout does not support LKR as a settlement currency in many merchant configurations. Verify the currencies supported by your own PayPal merchant account before launch.
- A production implementation should also add PayPal webhook signature verification, rate limiting, CSRF/origin controls, admin password hashing/rotation, stock reservation expiry, refund handling, and monitoring.


## Customer email and deployment checklist

- Configure the Cloudflare Worker secret `RESEND_API_KEY`.
- Configure `EMAIL_FROM` as `Freekey Muse <orders@muse.freekeymail.dev>` (or leave it unset to use the same default) only after verifying that domain in Resend.
- Confirm the D1 `orders` table has `email_status`, `email_attempted_at`, and `email_sent_at` columns. For an existing database, apply `migrations/0002_order_email.sql` once if those columns are not already present.
- Commit and push the complete project so Cloudflare Pages/Workers deploys both `src/worker.js` and `public/success.js`.
- After a test order, check the success page and Resend → Emails. `email_sent` means Resend accepted the message, not a guarantee that Gmail placed it in the inbox.


## Update 0003 — customer pricing and video tutorials

Before deploying this update, apply the D1 migration from the repository root:

```bash
npx wrangler d1 migrations apply freekey-muse-db --remote
```

This migration adds three product settings: `display_price_lkr` (the LKR price shown to customers), `paypal_price_usd` (the exact USD amount sent to PayPal), and `tutorial_url` (the activation video URL). It also appends `+ 1 Billion Tokens` to every package except Token Refill.

After the migration and deployment, open `/admin.html` → Packages & prices. For each Temp Mail and Automatic Activation package:

1. Set **Customer display price (LKR)** to the amount customers should see.
2. Set **Actual PayPal charge (USD)** to the exact amount PayPal should charge. This is independent of the displayed LKR amount. If left blank, the existing LKR conversion setting is used as a fallback.
3. Paste the corresponding HTTPS video URL into **Video tutorial URL** and save.

The tutorial button is then included on the successful order page and in the order confirmation email. No tutorial URL is invented or prefilled; add the actual video links in the admin dashboard.
