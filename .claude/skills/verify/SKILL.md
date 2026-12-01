---
name: verify
description: How to run and drive the DONNE shop (storefront, checkout, admin) to verify a change at runtime.
---

# Verifying DONNE

## Run it

- API (Hono on Cloudflare Workers, local D1 + R2): `pnpm --filter server dev` → http://localhost:3000
  (`.claude/launch.json` entry `server`). Reads `apps/server/.dev.vars` only at startup — restart after
  editing it. Health: `curl localhost:3000/` → `OK`; payment mode: `curl localhost:3000/trpc/checkout.config`.
- Web (Vite + TanStack Router): `pnpm --filter web dev` → http://localhost:3001 (launch entry `web`).
- Schema changes: `pnpm db:generate` then `pnpm db:migrate:local`; check with
  `pnpm --filter server exec wrangler d1 migrations list DB --local`.
- Inspect data: `pnpm --filter server exec wrangler d1 execute DB --local --json --command "SELECT …"`
  (the `order` table name needs quoting).
- Admin: `/login` takes only the shared `ADMIN_PASSWORD` from `apps/server/.dev.vars` (no accounts);
  it sets a signed `donne_admin` cookie. API check: `POST /admin/login {"password": …}`, then
  `GET /trpc/admin.me` with the cookie.

## Flows worth driving

- Storefront: hover a product → ADD TO CART bar → cart drawer; size buttons; × removes; CHECKOUT is
  disabled until every piece has a size.
- Checkout details: contact + delivery fields; blank required field is blocked by the browser;
  submit → Paystack test page (provider `paystack`) or the test-payment page (provider `mock`).
  Stop at Paystack's page; don't enter cards unless the change is about payment.
- API probes: `POST /trpc/checkout.start` with a missing/blank `delivery` → 400 with a field message.
- Contact form → message appears in `/admin/messages`.
- Admin pages, plus a sheet/dialog (rendered in a portal) to check the `html.donne-admin` theme.

## Gotchas

- The browser pane pauses CSS transitions while hidden/backgrounded: the cart drawer can report
  `is-open` but stay off-screen. Front the tab (`tabs_select`) before clicking inside it.
- Paystack rejects reserved domains like `.test` for the payer email; blank-email checkouts use
  `SHOP_EMAIL`, so keep that a real-looking address.
- Restarting `pnpm install` re-links node_modules; a long-running Vite server can then 500 on CSS
  imports — restart the web server.
