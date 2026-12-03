import {
  CURRENCIES,
  MESSAGE_STATUSES,
  PRODUCT_STATUSES,
  contactMessage,
  order,
  subscriber,
  orderItem,
  product,
} from "@robert-collection/db/schema/shop";
import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { adminProcedure, router } from "../index";

const productInput = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(4000),
  priceMinor: z.number().int().min(0).max(1_000_000_000),
  currency: z.enum(CURRENCIES),
  image: z.string().trim().max(500).nullable(),
  sizes: z.string().trim().max(200),
  colors: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Give each colour a name").max(40),
        hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #741542"),
        image: z.string().trim().max(500).nullable(),
      }),
    )
    .max(12)
    .refine(
      (colors) => new Set(colors.map((c) => c.name.toLowerCase())).size === colors.length,
      "Each colour needs a different name",
    )
    .default([]),
  images: z.array(z.string().trim().min(1).max(500)).max(12).default([]),
  fabric: z.string().trim().max(200).default(""),
  weight: z.string().trim().max(60).default(""),
  fit: z.string().trim().max(500).default(""),
  care: z.string().trim().max(1000).default(""),
  status: z.enum(PRODUCT_STATUSES),
  sortOrder: z.number().int().min(-10_000).max(10_000),
});

const idInput = z.object({ id: z.string().min(1) });

// Images uploaded through the admin live in R2 under this prefix; anything else is an external URL.
// Every R2 image a product uses: its main photo, extra photos and any colour photos.
const storedImages = (row: {
  image: string | null;
  images: string[];
  colors: { image: string | null }[];
}) => new Set([row.image, ...row.images, ...row.colors.map((c) => c.image)].filter(isStoredImage));

const isStoredImage = (image: string | null | undefined): image is string =>
  !!image && image.startsWith("products/");

const productsAdminRouter = router({
  list: adminProcedure.query(({ ctx }) =>
    ctx.db.select().from(product).orderBy(asc(product.sortOrder), desc(product.createdAt)),
  ),

  get: adminProcedure.input(idInput).query(async ({ ctx, input }) => {
    const [row] = await ctx.db.select().from(product).where(eq(product.id, input.id));
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });
    return row;
  }),

  create: adminProcedure.input(productInput).mutation(async ({ ctx, input }) => {
    const id = crypto.randomUUID();
    await ctx.db.insert(product).values({ id, ...input });
    return { id };
  }),

  update: adminProcedure
    .input(productInput.extend({ id: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...values } = input;
      const [existing] = await ctx.db
        .select({ image: product.image, images: product.images, colors: product.colors })
        .from(product)
        .where(eq(product.id, id));
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });

      await ctx.db.update(product).set(values).where(eq(product.id, id));

      // Remove uploaded photos the product no longer uses.
      const kept = storedImages(values);
      for (const key of storedImages(existing)) {
        if (!kept.has(key)) await ctx.storage.deleteImage(key);
      }
      return { id };
    }),

  delete: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    const [existing] = await ctx.db
      .select({ image: product.image, images: product.images, colors: product.colors })
      .from(product)
      .where(eq(product.id, input.id));
    if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });

    await ctx.db.delete(product).where(eq(product.id, input.id));
    for (const key of storedImages(existing)) await ctx.storage.deleteImage(key);
    return { ok: true };
  }),
});

const messagesAdminRouter = router({
  list: adminProcedure
    .input(z.object({ status: z.enum(MESSAGE_STATUSES).optional() }))
    .query(({ ctx, input }) =>
      ctx.db
        .select()
        .from(contactMessage)
        .where(input.status ? eq(contactMessage.status, input.status) : undefined)
        .orderBy(desc(contactMessage.createdAt)),
    ),

  setStatus: adminProcedure
    .input(idInput.extend({ status: z.enum(MESSAGE_STATUSES) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .update(contactMessage)
        .set({ status: input.status })
        .where(eq(contactMessage.id, input.id));
      return { ok: true };
    }),

  delete: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await ctx.db.delete(contactMessage).where(eq(contactMessage.id, input.id));
    return { ok: true };
  }),
});

const ordersAdminRouter = router({
  list: adminProcedure.query(async ({ ctx }) => {
    const orders = await ctx.db.select().from(order).orderBy(desc(order.createdAt));
    if (orders.length === 0) return [];

    const items = await ctx.db
      .select()
      .from(orderItem)
      .where(
        inArray(
          orderItem.orderId,
          orders.map((o) => o.id),
        ),
      );
    return orders.map((o) => ({ ...o, items: items.filter((item) => item.orderId === o.id) }));
  }),

  // Payment status is owned by checkout; the admin only moves orders along after that.
  // Paid → fulfilled or cancelled; an unpaid (pending) order can be cancelled.
  setStatus: adminProcedure
    .input(idInput.extend({ status: z.enum(["fulfilled", "cancelled"]) }))
    .mutation(async ({ ctx, input }) => {
      const allowedFrom = (
        input.status === "fulfilled" ? ["paid"] : ["paid", "pending"]
      ) as (typeof order.$inferSelect.status)[];
      const updated = await ctx.db
        .update(order)
        .set({ status: input.status })
        .where(and(eq(order.id, input.id), inArray(order.status, allowedFrom)))
        .returning({ id: order.id });
      if (updated.length === 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `This order can't be marked ${input.status} from its current status.`,
        });
      }
      return { ok: true };
    }),
});

const subscribersAdminRouter = router({
  list: adminProcedure.query(({ ctx }) =>
    ctx.db.select().from(subscriber).orderBy(desc(subscriber.createdAt)),
  ),

  delete: adminProcedure.input(idInput).mutation(async ({ ctx, input }) => {
    await ctx.db.delete(subscriber).where(eq(subscriber.id, input.id));
    return { ok: true };
  }),
});

export const adminRouter = router({
  // Lets the web app decide whether to show the admin area.
  me: adminProcedure.query(() => ({ ok: true })),

  overview: adminProcedure.query(async ({ ctx }) => {
    const [products, messages, orders, [subscribers]] = await Promise.all([
      ctx.db.select({ status: product.status, n: count() }).from(product).groupBy(product.status),
      ctx.db
        .select({ status: contactMessage.status, n: count() })
        .from(contactMessage)
        .groupBy(contactMessage.status),
      ctx.db.select({ status: order.status, n: count() }).from(order).groupBy(order.status),
      ctx.db.select({ n: count() }).from(subscriber),
    ]);
    const tally = <T extends string>(rows: { status: T; n: number }[]) =>
      Object.fromEntries(rows.map((row) => [row.status, row.n])) as Partial<Record<T, number>>;
    return {
      products: tally(products),
      messages: tally(messages),
      orders: tally(orders),
      subscribers: subscribers?.n ?? 0,
    };
  }),

  products: productsAdminRouter,
  messages: messagesAdminRouter,
  orders: ordersAdminRouter,
  subscribers: subscribersAdminRouter,
});
