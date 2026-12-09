import { trpcServer } from "@hono/trpc-server";
import { releaseExpiredCheckouts } from "@robert-collection/api/inventory";
import { applyVerifiedPayment } from "@robert-collection/api/orders";
import { PaystackProvider, verifyPaystackSignature } from "@robert-collection/api/payments";
import { appRouter } from "@robert-collection/api/routers/index";
import { createDb } from "@robert-collection/db";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import {
  endAdminSession,
  isAdminPasswordConfigured,
  isAdminRequest,
  passwordMatches,
  startAdminSession,
} from "./admin-session";
import { createContext } from "./context";
import type { AppEnv, Bindings } from "./types";

const app = new Hono<AppEnv>();

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

app.use(logger());
app.use("/*", (c, next) =>
  cors({
    // CORS_ORIGIN may list several storefront origins, comma-separated.
    origin: c.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })(c, next),
);

// D1 is a binding on the request's env, so the database is set up per request.
app.use("/*", async (c, next) => {
  c.set("db", createDb(c.env.DB));
  c.set("isAdmin", await isAdminRequest(c));
  await next();
});

// Admin sign-in with the shared ADMIN_PASSWORD; sets a signed session cookie.
app.post("/admin/login", async (c) => {
  if (!isAdminPasswordConfigured(c.env)) {
    return c.json({ error: "The admin password isn't set up yet." }, 503);
  }
  const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: undefined }));
  const password = typeof body.password === "string" ? body.password : "";
  if (!password || !(await passwordMatches(c.env, password))) {
    // Slow down guessing.
    await new Promise((resolve) => setTimeout(resolve, 600));
    return c.json({ error: "Incorrect password" }, 401);
  }
  await startAdminSession(c);
  return c.json({ ok: true });
});

app.post("/admin/logout", (c) => {
  endAdminSession(c);
  return c.json({ ok: true });
});

app.use(
  "/trpc/*",
  trpcServer({
    endpoint: "/trpc",
    router: appRouter,
    createContext: (_opts, context) => createContext({ context }),
  }),
);

// Product image upload for the admin. Returns the R2 key to store on the product.
app.post("/admin/images", async (c) => {
  if (!c.var.isAdmin) return c.json({ error: "Admin access required" }, 401);

  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return c.json({ error: "No file uploaded" }, 400);

  const extension = IMAGE_TYPES[file.type];
  if (!extension) return c.json({ error: "Use a JPG, PNG, WebP or AVIF image" }, 400);
  if (file.size > MAX_IMAGE_BYTES) return c.json({ error: "Images must be 8 MB or smaller" }, 400);

  const key = `products/${crypto.randomUUID()}.${extension}`;
  await c.env.IMAGES.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });
  return c.json({ key });
});

// Public image delivery from R2. Keys are unique per upload, so they can be cached forever.
app.get("/images/*", async (c) => {
  const key = c.req.path.slice("/images/".length);
  if (!key.startsWith("products/")) return c.notFound();

  // Serve from Cloudflare's edge cache when this photo was fetched near this visitor before; only
  // the first request in each location goes to R2. Keys are unique per upload, so cached copies
  // never go stale.
  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(new URL(c.req.path, c.req.url).toString(), { method: "GET" });
  const cached = await cache.match(cacheKey);
  // Re-wrapped: cached responses have read-only headers, and the CORS middleware adds to them.
  if (cached) return new Response(cached.body, cached);

  const object = await c.env.IMAGES.get(key);
  if (!object) return c.notFound();

  const response = new Response(object.body as ReadableStream, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: object.httpEtag,
    },
  });
  c.executionCtx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
});

// Paystack webhook. Point the Paystack dashboard (Settings → API Keys & Webhooks → Webhook URL) at
// https://<worker-host>/webhooks/paystack. The body is HMAC-SHA512-signed with the secret key; on
// charge.success the transaction is re-verified with Paystack before the order is marked paid.
app.post("/webhooks/paystack", async (c) => {
  const secret = c.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) return c.json({ error: "Paystack is not configured" }, 503);

  const rawBody = await c.req.text();
  const signature = c.req.header("x-paystack-signature");
  if (!(await verifyPaystackSignature(rawBody, signature, secret))) {
    return c.json({ error: "Invalid signature" }, 401);
  }

  let event: { event?: string; data?: { reference?: unknown } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  // Other events are acknowledged so Paystack doesn't keep retrying them.
  if (event.event !== "charge.success") return c.json({ ok: true });

  const reference = event.data?.reference;
  if (typeof reference !== "string" || !reference)
    return c.json({ error: "Missing reference" }, 400);

  // A failure here returns 500 so Paystack retries the webhook later.
  const verified = await new PaystackProvider(secret).verify(reference);
  const outcome = await applyVerifiedPayment(c.var.db, reference, verified);
  return c.json({ ok: true, outcome });
});

app.get("/", (c) => {
  return c.text("OK");
});

export default {
  fetch: app.fetch,
  // Cron trigger (optional, see wrangler.jsonc): puts stock from checkouts abandoned for over
  // 30 minutes back on sale, on top of the sweep that runs when products are listed.
  async scheduled(_controller: unknown, env: Bindings) {
    const released = await releaseExpiredCheckouts(createDb(env.DB));
    if (released > 0) console.log(`Released stock from ${released} abandoned checkout(s).`);
  },
};
