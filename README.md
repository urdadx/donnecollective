# DONNÉ COLLECTIVE

The shop at [donnecollective.com](https://donnecollective.com): a storefront with Paystack checkout, plus a small admin for products, messages, orders and the mailing list.

Runs on Cloudflare: the API is a Worker with a D1 database and R2 for product photos, and the shop is a static site.

## Project layout

```
apps/web        Storefront and admin (React, TanStack Router)
apps/server     API (Hono + tRPC on Cloudflare Workers)
packages/api    API routes
packages/db     Database schema and migrations (Drizzle)
packages/ui     Shared UI components
```

## Run it locally

```bash
pnpm install
cp apps/server/.dev.vars.example apps/server/.dev.vars   # then fill in the values
pnpm db:migrate:local
pnpm db:seed:local    # optional: sample products
pnpm dev
```

- Shop: http://localhost:3001
- Admin: http://localhost:3001/admin (sign in with `ADMIN_PASSWORD` from `.dev.vars`)
- API: http://localhost:3000

## Inventory

Stock is managed per product, colour and size in **Admin → Inventory**. It's opt-in: a product only sells what's in stock once **Track stock** is switched on for it (otherwise it never sells out).

- Starting a checkout takes the stock straight away, in the same database transaction as the order, and the database refuses any count below zero, so the last item can't be sold twice.
- A successful payment keeps it sold. A failed payment, a cancelled order or a checkout left unpaid for 30 minutes puts it back. Abandoned checkouts are swept whenever products are listed or a checkout starts. An optional cron trigger can sweep them too (see `wrangler.jsonc`; Cloudflare needs a workers.dev subdomain on the account first).
- If a payment completes after its checkout expired and the stock has gone, the order is still marked paid but flagged **Out of stock** in Orders, to restock or refund.

## Price offers

Store-wide offers are set in `packages/api/src/offer.ts` (currently the DONNÉ launch offer: 5% off
everything on 15 December, Ghana time, until midnight). While an offer runs, the shop shows and
charges the offer price automatically, rounded down to a whole GHS 5, with a countdown bar above
the header; at midnight everything goes back to the regular prices. Keep the regular prices in the
admin: lowering them by hand as well would apply the discount twice.

To preview an offer locally, add `OFFER_TEST_NOW=2026-12-15T21:00:00Z` (any time during the offer)
to `apps/server/.dev.vars` and restart the API. Never set it in production.

## Changing the database

Edit `packages/db/src/schema`, then:

```bash
pnpm db:generate
pnpm db:migrate:local
```

## Deploy

```bash
pnpm run deploy:all
```

This applies any new migrations to the live database, then deploys the API (api.donnecollective.com) and the shop (donnecollective.com). Use `pnpm run`, not `pnpm deploy`, which is a different pnpm command.

Production secrets (`ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `PAYSTACK_SECRET_KEY`, `SHOP_EMAIL`) are set on the Worker with `wrangler secret put <NAME>`, never committed.

Pushes to `main` also deploy through GitHub Actions once a `CLOUDFLARE_API_TOKEN` secret is added to the repo.

## Other scripts

- `pnpm check-types`: type-check everything
- `pnpm check`: lint and format
