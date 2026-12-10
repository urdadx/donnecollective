import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import type { Database } from "@robert-collection/db";

export type Bindings = {
  DB: D1Database;
  IMAGES: R2Bucket;
  // The storefront's URL (allowed to call the API with cookies).
  CORS_ORIGIN: string;
  // The single shared password for /admin.
  ADMIN_PASSWORD: string;
  // Signs the admin session cookie. At least 32 random characters.
  ADMIN_SESSION_SECRET: string;
  // Receives the Paystack receipt when a shopper checks out without an email.
  SHOP_EMAIL?: string;
  // Paystack secret key (sk_test_… / sk_live_…). When set, checkout uses Paystack.
  PAYSTACK_SECRET_KEY?: string;
  // "mock" enables the local test payment flow when no Paystack key is set. Never set in production.
  PAYMENT_MODE?: string;
  // Local testing only: pretend it's this time (ISO date) when deciding whether an offer runs.
  OFFER_TEST_NOW?: string;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    db: Database;
    isAdmin: boolean;
  };
};
