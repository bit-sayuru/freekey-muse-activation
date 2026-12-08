# Customer confirmation email setup

The Worker sends the customer an email only after PayPal capture verification succeeds and the purchased inventory is assigned. The email includes the order reference, package, LKR amount, payment confirmation, delivery details, clickable inbox/activation links, Muse AI website link, and the activation guide.

## 1. Set up Resend

1. Create/sign in to a Resend account at https://resend.com/.
2. Add a domain you control and complete the DNS verification records Resend provides.
3. Create an API key. Keep it private.
4. Choose a sender address on the verified domain, for example `Freekey Muse <orders@your-domain.com>`. Do not use this example literally unless you own and verified that domain.

## 2. Add Cloudflare Worker settings

Open Cloudflare Dashboard → Workers & Pages → `freekey-muse-activation` → Settings → Variables and Secrets. Select **Production**. Add:

- **Secret** `RESEND_API_KEY`: paste the Resend API key.
- **Variable** `EMAIL_FROM` (recommended): enter your verified sender, e.g. `Freekey Muse <orders@muse.freekeymail.dev>`. If omitted, the Worker uses `Freekey Muse <orders@muse.freekeymail.dev>` as its default sender. This only works if `muse.freekeymail.dev` is verified in your Resend account.

Save the changes. Do not add the API key as a plain-text variable and do not share it in screenshots.

## 3. Apply the D1 migration (existing database only)

Run once from the project folder:

```bash
wrangler d1 execute freekey-muse-db --remote --file=./migrations/0002_order_email.sql
```

If you are initializing a brand-new database using `schema.sql`, the email columns are already included; do not run the migration as well.

## 4. Deploy

```bash
wrangler deploy
```

## 5. Test safely

Use a low-priced test package with available inventory and a real email address you can access. Complete a real, verified payment only when you are ready to charge the card. Confirm that the success page displays the email-sent notice and that the message arrives (check Spam/Promotions too). The Admin → Orders table shows the email status. The success page says the email was sent only after Resend accepts the send request; inbox placement can still depend on Gmail filtering. Check Resend → Emails for delivery, bounce, or rejection events.

If a send fails, the order remains delivered; reopening/refreshing its success page retries a failed or pending email. Already-sent emails are not sent again.
