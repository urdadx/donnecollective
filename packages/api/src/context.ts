import type { Database } from "@robert-collection/db";

import type { PaymentProvider } from "./payments";

export type Context = {
  isAdmin: boolean;
  db: Database;
  storage: {
    deleteImage: (key: string) => Promise<void>;
  };
  // Null when payments aren't configured; checkout then fails closed.
  payments: PaymentProvider | null;
  // The storefront's origin, used for payment return URLs.
  storefrontUrl: string;
  // Paystack requires an email on every payment. When a shopper leaves theirs blank, the receipt
  // goes to this shop address instead (SHOP_EMAIL).
  shopEmail: string | null;
  // Runs work after the response has been sent (the Worker's waitUntil).
  waitUntil: (promise: Promise<unknown>) => void;
  // The current time, in milliseconds, for deciding whether a price offer is running. Real time
  // in production; OFFER_TEST_NOW can move it locally to preview an offer.
  now: () => number;
};
