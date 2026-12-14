import {
  STOCK_HELD,
  STOCK_NONE,
  contactMessage,
  inventory,
  order,
  orderItem,
  product,
  subscriber,
} from "@robert-collection/db/schema/shop";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";

import { publicProcedure, router } from "../index";
import {
  isOutOfStockError,
  releaseExpiredCheckouts,
  stockKey,
  takeStockStatements,
} from "../inventory";
import { activeOffer, offerPriceMinor } from "../offer";
import { applyVerifiedPayment, markOrderFailed, markOrderPaid } from "../orders";

export const productsRouter = router({
  // The price offer running right now, if any (for the offer banner and its countdown).
  offer: publicProcedure.query(({ ctx }) => {
    const now = ctx.now();
    const offer = activeOffer(now);
    // msLeft rather than an end time, so a shopper's wrong clock can't skew the countdown.
    return offer
      ? { title: offer.title, percentOff: offer.percentOff, msLeft: offer.endsAt - now }
      : null;
  }),

  // Published products for the storefront, in the order set in the admin. Products that track
  // stock carry their counts (already net of checkouts in progress) so sold-out sizes and colours
  // can be shown; for the others `stock` is empty and nothing is ever sold out.
  list: publicProcedure.query(async ({ ctx }) => {
    // Give back stock from abandoned checkouts, so a quiet shop never shows a piece as sold out
    // because of a checkout nobody finished. Done after the response is sent, so it doesn't slow
    // the page down; the next visitor sees the freed stock.
    ctx.waitUntil(releaseExpiredCheckouts(ctx.db).catch((error) => console.error(error)));

    // Products and stock are read at the same time (the inventory table is small).
    const [products, rows] = await Promise.all([
      ctx.db
        .select({
          id: product.id,
          name: product.name,
          description: product.description,
          priceMinor: product.priceMinor,
          currency: product.currency,
          image: product.image,
          sizes: product.sizes,
          colors: product.colors,
          images: product.images,
          fabric: product.fabric,
          weight: product.weight,
          fit: product.fit,
          care: product.care,
          trackStock: product.trackStock,
        })
        .from(product)
        .where(eq(product.status, "published"))
        .orderBy(asc(product.sortOrder), desc(product.createdAt)),
      ctx.db
        .select({
          productId: inventory.productId,
          color: inventory.color,
          size: inventory.size,
          quantity: inventory.quantity,
        })
        .from(inventory),
    ]);

    // During an offer, priceMinor is the offer price and regularPriceMinor the usual one.
    const offer = activeOffer(ctx.now());
    return products.map((p) => ({
      ...p,
      priceMinor:
        p.id === LIVE_TEST_PRODUCT_ID ? p.priceMinor : offerPriceMinor(p.priceMinor, offer),
      regularPriceMinor: p.priceMinor,
      stock: p.trackStock
        ? rows
            .filter((row) => row.productId === p.id)
            .map(({ color, size, quantity }) => ({ color, size, quantity }))
        : [],
    }));
  }),
});

export const contactRouter = router({
  submit: publicProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(120),
        email: z.email().max(254),
        subject: z.string().trim().max(200).default(""),
        message: z.string().trim().min(1).max(5000),
        // Honeypot: hidden from people, bots tend to fill it in.
        website: z.string().max(200).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.website) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Message rejected" });
      }
      await ctx.db.insert(contactMessage).values({
        id: crypto.randomUUID(),
        name: input.name,
        email: input.email,
        subject: input.subject,
        message: input.message,
      });
      return { ok: true };
    }),
});

export const newsletterRouter = router({
  // Mailing-list sign-up from the storefront pop-up. Signing up twice is not an error.
  subscribe: publicProcedure
    .input(
      z.object({
        email: z.email().max(254),
        // Honeypot, as on the contact form.
        website: z.string().max(200).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.website) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Sign-up rejected" });
      }
      const email = input.email.trim().toLowerCase();
      await ctx.db
        .insert(subscriber)
        .values({ id: crypto.randomUUID(), email, source: "popup" })
        .onConflictDoNothing({ target: subscriber.email });
      return { ok: true };
    }),
});

const MAX_QUANTITY = 10;

const cartInput = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(100),
        size: z.string().trim().max(40).nullable(),
        color: z.string().trim().max(40).nullable().default(null),
        quantity: z.number().int().min(1).max(MAX_QUANTITY),
      }),
    )
    .min(1)
    .max(30),
  customer: z.object({
    name: z.string().trim().min(1).max(120),
    // Optional: shoppers can check out with just a phone number.
    email: z.union([z.email().max(254), z.literal("")]).default(""),
    phone: z
      .string()
      .trim()
      .min(7)
      .max(30)
      .regex(/^[+\d][\d\s()-]*$/, "Enter a valid phone number"),
  }),
  delivery: z.object({
    addressLine1: z.string().trim().min(1, "Enter your street address").max(200),
    country: z.string().trim().min(1, "Enter your country").max(80),
  }),
});

const referenceInput = z.object({ reference: z.string().min(1).max(64) });

const parseSizes = (sizes: string) =>
  sizes
    .split(",")
    .map((size) => size.trim())
    .filter(Boolean);

// Unambiguous characters only, so a reference can be read out over the phone.
const REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function newReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `DN-${Array.from(bytes, (b) => REFERENCE_ALPHABET[b % REFERENCE_ALPHABET.length]).join("")}`;
}

// A hidden draft product priced at GHS 0.10, bought only from /live-test, so the owner can try
// a real Paystack payment without listing a cheap item in the shop. It never gets the offer
// discount (that would take it below Paystack's minimum).
export const LIVE_TEST_PRODUCT_ID = "live-test-item";

const badRequest = (message: string) => new TRPCError({ code: "BAD_REQUEST", message });

export const checkoutRouter = router({
  // Which payment flow is active, so the storefront can label a test checkout as such.
  config: publicProcedure.query(({ ctx }) => ({ provider: ctx.payments?.name ?? null })),

  // Prices the bag from the product table (client prices are never trusted), records a pending
  // order and hands back the provider's payment URL.
  start: publicProcedure.input(cartInput).mutation(async ({ ctx, input }) => {
    const payments = ctx.payments;
    const paymentEmail = input.customer.email || ctx.shopEmail;
    if (!paymentEmail) {
      throw badRequest("Please enter an email address for your receipt.");
    }
    if (!payments) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "Payments are not configured yet. Please try again later.",
      });
    }

    // Put stock from abandoned checkouts back on sale before checking what's available.
    await releaseExpiredCheckouts(ctx.db).catch((error) => console.error(error));

    // Merge duplicate lines (same product, size and colour).
    const lines = new Map<
      string,
      { productId: string; size: string | null; color: string | null; quantity: number }
    >();
    for (const item of input.items) {
      const key = `${item.productId}\u0000${item.size ?? ""}\u0000${item.color ?? ""}`;
      const existing = lines.get(key);
      if (existing) existing.quantity += item.quantity;
      else lines.set(key, { ...item });
    }

    const productIds = [...new Set(input.items.map((item) => item.productId))];
    const products = await ctx.db
      .select()
      .from(product)
      .where(
        and(
          inArray(product.id, productIds),
          or(eq(product.status, "published"), eq(product.id, LIVE_TEST_PRODUCT_ID)),
        ),
      );
    const byId = new Map(products.map((p) => [p.id, p]));
    // The price is fixed when checkout starts: an order started before an offer ends keeps the
    // offer price even if it's paid a little after midnight.
    const offer = activeOffer(ctx.now());

    const priced = [...lines.values()].map((line) => {
      const p = byId.get(line.productId);
      if (!p) throw badRequest("Some pieces in your cart are no longer available.");
      if (line.quantity > MAX_QUANTITY) {
        throw badRequest(`You can order up to ${MAX_QUANTITY} of each piece.`);
      }
      const sizes = parseSizes(p.sizes);
      if (sizes.length > 0 && (!line.size || !sizes.includes(line.size))) {
        throw badRequest(`Choose an available size for ${p.name}.`);
      }
      const colors = p.colors.map((c) => c.name);
      if (colors.length > 0 && (!line.color || !colors.includes(line.color))) {
        throw badRequest(`Choose an available colour for ${p.name}.`);
      }
      return {
        productId: p.id,
        name: p.name,
        priceMinor:
          p.id === LIVE_TEST_PRODUCT_ID ? p.priceMinor : offerPriceMinor(p.priceMinor, offer),
        currency: p.currency,
        size: sizes.length > 0 ? line.size : null,
        color: colors.length > 0 ? line.color : null,
        quantity: line.quantity,
        trackStock: p.trackStock,
      };
    });

    // Friendly check against current stock. The real guarantee is the reservation below, which
    // fails as a whole if another shopper took the last units in the meantime.
    const tracked = priced.filter((line) => line.trackStock);
    if (tracked.length > 0) {
      const rows = await ctx.db
        .select()
        .from(inventory)
        .where(inArray(inventory.productId, [...new Set(tracked.map((line) => line.productId))]));
      const stock = new Map(
        rows.map((row) => [`${row.productId}\u0000${stockKey(row.color, row.size)}`, row.quantity]),
      );
      for (const line of tracked) {
        const left = stock.get(`${line.productId}\u0000${stockKey(line.color, line.size)}`) ?? 0;
        if (line.quantity > left) {
          const variant = [line.color, line.size].filter(Boolean).join(", ");
          const piece = variant ? `${line.name} (${variant})` : line.name;
          throw badRequest(
            left === 0
              ? `Sorry, ${piece} has just sold out. Please remove it from your cart.`
              : `Only ${left} left of ${piece}. Please lower the quantity in your cart.`,
          );
        }
      }
    }

    const currencies = new Set(priced.map((line) => line.currency));
    if (currencies.size !== 1) {
      throw badRequest(
        "Your cart mixes currencies. Please check out pieces in one currency at a time.",
      );
    }
    const currency = priced[0]!.currency;
    const amountMinor = priced.reduce((sum, line) => sum + line.priceMinor * line.quantity, 0);
    if (amountMinor <= 0) throw badRequest("Your cart total must be more than zero.");

    const orderId = crypto.randomUUID();
    const reference = newReference();
    // The order, its lines and the stock it takes go in one transaction: if any line's stock ran
    // out, nothing is written.
    const stockStatements = tracked.flatMap((line) => takeStockStatements(ctx.db, line));
    try {
      await ctx.db.batch([
        ctx.db.insert(order).values({
          id: orderId,
          reference,
          customerName: input.customer.name,
          customerEmail: input.customer.email,
          customerPhone: input.customer.phone,
          deliveryAddressLine1: input.delivery.addressLine1,
          deliveryCountry: input.delivery.country,
          amountMinor,
          currency,
          status: "pending",
          stockState: tracked.length > 0 ? STOCK_HELD : STOCK_NONE,
        }),
        ctx.db.insert(orderItem).values(
          priced.map((line) => ({
            id: crypto.randomUUID(),
            orderId,
            productId: line.productId,
            name: line.name,
            priceMinor: line.priceMinor,
            size: line.size,
            color: line.color,
            quantity: line.quantity,
            stockHeld: line.trackStock,
          })),
        ),
        ...stockStatements,
      ]);
    } catch (error) {
      if (!isOutOfStockError(error)) throw error;
      throw badRequest(
        "Sorry, something in your cart has just sold out. Please check your cart and try again.",
      );
    }

    try {
      const { redirectUrl } = await payments.initialize({
        reference,
        email: paymentEmail,
        amountMinor,
        currency,
        callbackUrl: `${ctx.storefrontUrl}/checkout/complete`,
        metadata: { order_id: orderId, customer_name: input.customer.name },
      });
      return { reference, redirectUrl };
    } catch (error) {
      console.error(error);
      await markOrderFailed(ctx.db, reference);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "We couldn't start the payment. Please try again.",
      });
    }
  }),

  // Order summary for the return page. With Paystack, a still-pending order is re-checked with
  // the verify API, so the page doesn't depend on the webhook having arrived first.
  confirm: publicProcedure.input(referenceInput).mutation(async ({ ctx, input }) => {
    const load = async () => {
      const [row] = await ctx.db
        .select({
          id: order.id,
          reference: order.reference,
          status: order.status,
          amountMinor: order.amountMinor,
          currency: order.currency,
        })
        .from(order)
        .where(eq(order.reference, input.reference));
      return row;
    };

    let row = await load();
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });

    if (row.status === "pending" && ctx.payments?.name === "paystack") {
      try {
        const verified = await ctx.payments.verify(row.reference);
        if ((await applyVerifiedPayment(ctx.db, row.reference, verified)) !== "unchanged") {
          row = (await load()) ?? row;
        }
      } catch (error) {
        // The webhook will still settle it; show the order as awaiting payment for now.
        console.error(error);
      }
    }

    const items = await ctx.db
      .select({
        name: orderItem.name,
        size: orderItem.size,
        color: orderItem.color,
        quantity: orderItem.quantity,
        priceMinor: orderItem.priceMinor,
      })
      .from(orderItem)
      .where(eq(orderItem.orderId, row.id));

    return {
      reference: row.reference,
      status: row.status,
      amountMinor: row.amountMinor,
      currency: row.currency,
      items,
    };
  }),

  // Test payment page only: records the shopper's Pay / Fail choice. Unavailable unless the mock
  // provider is active (PAYMENT_MODE=mock and no Paystack key).
  mockComplete: publicProcedure
    .input(referenceInput.extend({ outcome: z.enum(["paid", "failed"]) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.payments?.name !== "mock") {
        throw new TRPCError({ code: "NOT_FOUND", message: "Test payments are not enabled" });
      }
      const [row] = await ctx.db
        .select({ status: order.status })
        .from(order)
        .where(eq(order.reference, input.reference));
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Order not found" });
      if (row.status !== "pending") {
        throw new TRPCError({ code: "CONFLICT", message: "This order has already been settled" });
      }
      const outcome =
        input.outcome === "paid"
          ? await markOrderPaid(ctx.db, input.reference, null)
          : await markOrderFailed(ctx.db, input.reference);
      return { outcome };
    }),
});
