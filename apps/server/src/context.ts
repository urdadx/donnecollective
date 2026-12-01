import type { Context as ApiContext } from "@robert-collection/api/context";
import { getPaymentProvider } from "@robert-collection/api/payments";
import { isAdminEmail } from "@robert-collection/auth";
import type { Context as HonoContext } from "hono";

import type { AppEnv } from "./types";

export type CreateContextOptions = {
  context: HonoContext<AppEnv>;
};

export async function createContext({ context }: CreateContextOptions): Promise<ApiContext> {
  const session = await context.var.auth.api.getSession({
    headers: context.req.raw.headers,
  });
  return {
    db: context.var.db,
    session,
    isAdmin: isAdminEmail(session?.user.email, context.env.ADMIN_EMAILS),
    storage: {
      deleteImage: (key) => context.env.IMAGES.delete(key),
    },
    payments: getPaymentProvider(context.env, storefrontUrl(context.env.CORS_ORIGIN)),
    storefrontUrl: storefrontUrl(context.env.CORS_ORIGIN),
    shopEmail:
      context.env.SHOP_EMAIL?.trim() ||
      context.env.ADMIN_EMAILS.split(",")
        .map((entry) => entry.trim())
        .find(Boolean) ||
      null,
  };
}

export type Context = Awaited<ReturnType<typeof createContext>>;

// CORS_ORIGIN is the storefront's URL; take the first one if several are listed.
export function storefrontUrl(corsOrigin: string): string {
  return (corsOrigin.split(",")[0] ?? "").trim().replace(/\/$/, "");
}
