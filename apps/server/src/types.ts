import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import type { createAuth } from "@robert-collection/auth";
import type { Database } from "@robert-collection/db";

export type Bindings = {
  DB: D1Database;
  IMAGES: R2Bucket;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  CORS_ORIGIN: string;
  ADMIN_EMAILS: string;
  // Receives the Paystack receipt when a shopper checks out without an email.
  SHOP_EMAIL?: string;
  // Paystack secret key (sk_test_… / sk_live_…). When set, checkout uses Paystack.
  PAYSTACK_SECRET_KEY?: string;
  // "mock" enables the local test payment flow when no Paystack key is set. Never set in production.
  PAYMENT_MODE?: string;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    db: Database;
    auth: ReturnType<typeof createAuth>;
  };
};
