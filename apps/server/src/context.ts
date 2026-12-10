import type { Context as ApiContext } from "@robert-collection/api/context";
import { getPaymentProvider } from "@robert-collection/api/payments";
import type { Context as HonoContext } from "hono";

import type { AppEnv } from "./types";

export type CreateContextOptions = {
  context: HonoContext<AppEnv>;
};

export async function createContext({ context }: CreateContextOptions): Promise<ApiContext> {
  return {
    db: context.var.db,
    isAdmin: context.var.isAdmin,
    storage: {
      deleteImage: (key) => context.env.IMAGES.delete(key),
    },
    payments: getPaymentProvider(context.env, storefrontUrl(context.env.CORS_ORIGIN)),
    storefrontUrl: storefrontUrl(context.env.CORS_ORIGIN),
    shopEmail: context.env.SHOP_EMAIL?.trim() || null,
    waitUntil: (promise) => context.executionCtx.waitUntil(promise),
    now: clock(context.env.OFFER_TEST_NOW),
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;

// OFFER_TEST_NOW (an ISO date, e.g. 2026-12-15T21:00:00Z) makes the API act as if it were that
// moment, so an offer day can be tried out locally. Unset in production.
function clock(testNow: string | undefined): () => number {
  const fixed = testNow ? Date.parse(testNow) : Number.NaN;
  return Number.isNaN(fixed) ? () => Date.now() : () => fixed;
}

// CORS_ORIGIN is the storefront's URL; take the first one if several are listed.
export function storefrontUrl(corsOrigin: string): string {
  return (corsOrigin.split(",")[0] ?? "").trim().replace(/\/$/, "");
}
