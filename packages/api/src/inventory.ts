import type { Database } from "@robert-collection/db";
import {
  STOCK_HELD,
  STOCK_NONE,
  STOCK_RELEASING,
  STOCK_TAKING,
  inventory,
  order,
  orderItem,
} from "@robert-collection/db/schema/shop";
import { and, eq, inArray, lt, sql } from "drizzle-orm";

type OrderStatus = (typeof order.$inferSelect)["status"];

// How long an unpaid checkout holds its stock before it goes back on sale.
export const RESERVATION_MINUTES = 30;

// Inventory rows use "" for "no colour" / "no size".
export const stockKey = (color: string | null | undefined, size: string | null | undefined) =>
  `${color ?? ""}\u0000${size ?? ""}`;

export type StockLine = {
  productId: string;
  color: string | null;
  size: string | null;
  quantity: number;
};

// Takes stock for one line, as two statements for a batch. The update subtracts the units; if
// there aren't enough, the CHECK on inventory.quantity makes it fail. The guard inserts an
// impossible -1 row only when there is no stock row at all, so that fails too. Either way the
// whole batch rolls back: nothing is ever oversold.
export function takeStockStatements(db: Database, line: StockLine) {
  const color = line.color ?? "";
  const size = line.size ?? "";
  return [
    db.run(
      sql`insert into ${inventory} (product_id, color, size, quantity)
          select ${line.productId}, ${color}, ${size}, -1
          where not exists (select 1 from ${inventory}
            where product_id = ${line.productId} and color = ${color} and size = ${size})`,
    ),
    db
      .update(inventory)
      .set({ quantity: sql`${inventory.quantity} - ${line.quantity}`, updatedAt: new Date() })
      .where(
        and(
          eq(inventory.productId, line.productId),
          eq(inventory.color, color),
          eq(inventory.size, size),
        ),
      ),
  ] as const;
}

// True when a database error came from the "never below zero" check, i.e. not enough stock.
export function isOutOfStockError(error: unknown): boolean {
  for (let e: unknown = error; e; e = (e as { cause?: unknown }).cause) {
    if (
      String((e as { message?: unknown }).message ?? e).includes("inventory_quantity_not_negative")
    ) {
      return true;
    }
  }
  return false;
}

const orderInState = (orderId: string, state: number) =>
  sql`exists (select 1 from ${order} where ${order.id} = ${orderId} and ${order.stockState} = ${state})`;

const heldLines = (db: Database, orderId: string) =>
  db
    .select({
      productId: orderItem.productId,
      color: orderItem.color,
      size: orderItem.size,
      quantity: orderItem.quantity,
    })
    .from(orderItem)
    .where(and(eq(orderItem.orderId, orderId), eq(orderItem.stockHeld, true)));

// Moves an order from one of `from` to `to`, giving back any stock it holds. One batch, so it is
// all-or-nothing, and the claim step makes it safe to run twice at once: only one run moves stock.
// Returns false when the order was not in one of `from` (already settled), so nothing changed.
export async function settleOrderReleasingStock(
  db: Database,
  orderId: string,
  from: OrderStatus[],
  to: OrderStatus,
): Promise<boolean> {
  const lines = (await heldLines(db, orderId)).filter((line) => line.productId);
  const claimed = orderInState(orderId, STOCK_RELEASING);
  const results = await db.batch([
    db
      .update(order)
      .set({ stockState: STOCK_RELEASING })
      .where(
        and(eq(order.id, orderId), inArray(order.status, from), eq(order.stockState, STOCK_HELD)),
      ),
    ...lines.map((line) =>
      db
        .update(inventory)
        .set({ quantity: sql`${inventory.quantity} + ${line.quantity}`, updatedAt: new Date() })
        .where(
          and(
            eq(inventory.productId, line.productId!),
            eq(inventory.color, line.color ?? ""),
            eq(inventory.size, line.size ?? ""),
            claimed,
          ),
        ),
    ),
    db
      .update(order)
      .set({
        status: to,
        stockState: sql`case when ${order.stockState} = ${STOCK_RELEASING} then ${STOCK_NONE} else ${order.stockState} end`,
      })
      .where(and(eq(order.id, orderId), inArray(order.status, from)))
      .returning({ id: order.id }),
  ]);
  const settled = results[results.length - 1] as { id: string }[];
  return settled.length > 0;
}

// Marks a pending or failed order paid. If its stock had already gone back (the checkout expired
// or a first attempt failed), the stock is taken again; if that is no longer possible the order is
// still marked paid (the money was taken) but flagged as a stock shortfall for the admin.
export async function markPaidTakingStock(db: Database, orderId: string): Promise<boolean> {
  const payable: OrderStatus[] = ["pending", "failed"];
  const lines = (await heldLines(db, orderId)).filter((line) => line.productId);

  if (lines.length > 0) {
    const claimed = orderInState(orderId, STOCK_TAKING);
    try {
      const results = await db.batch([
        db
          .update(order)
          .set({ stockState: STOCK_TAKING })
          .where(
            and(
              eq(order.id, orderId),
              inArray(order.status, payable),
              eq(order.stockState, STOCK_NONE),
            ),
          ),
        ...lines.map((line) =>
          db
            .update(inventory)
            .set({ quantity: sql`${inventory.quantity} - ${line.quantity}`, updatedAt: new Date() })
            .where(
              and(
                eq(inventory.productId, line.productId!),
                eq(inventory.color, line.color ?? ""),
                eq(inventory.size, line.size ?? ""),
                claimed,
              ),
            ),
        ),
        db
          .update(order)
          .set({ status: "paid", paidAt: new Date(), stockState: STOCK_HELD })
          .where(and(eq(order.id, orderId), eq(order.stockState, STOCK_TAKING)))
          .returning({ id: order.id }),
      ]);
      if ((results[results.length - 1] as unknown[]).length > 0) return true;
      // Not claimed: the order still holds its stock (the usual case) or is already settled.
    } catch (error) {
      if (!isOutOfStockError(error)) throw error;
      const updated = await db
        .update(order)
        .set({ status: "paid", paidAt: new Date(), stockShortfall: true })
        .where(and(eq(order.id, orderId), inArray(order.status, payable)))
        .returning({ id: order.id });
      if (updated.length > 0) {
        console.error(`Order ${orderId} was paid after its stock went back; not enough left.`);
      }
      return updated.length > 0;
    }
  }

  const updated = await db
    .update(order)
    .set({ status: "paid", paidAt: new Date() })
    .where(and(eq(order.id, orderId), inArray(order.status, payable)))
    .returning({ id: order.id });
  return updated.length > 0;
}

// Puts stock from abandoned checkouts back on sale. Runs from the Worker's cron trigger and at the
// start of every checkout, so the counts shoppers see stay close to real.
export async function releaseExpiredCheckouts(db: Database, now = Date.now()): Promise<number> {
  const cutoff = new Date(now - RESERVATION_MINUTES * 60_000);
  const expired = await db
    .select({ id: order.id })
    .from(order)
    .where(
      and(
        eq(order.status, "pending"),
        eq(order.stockState, STOCK_HELD),
        lt(order.createdAt, cutoff),
      ),
    )
    .limit(50);
  let released = 0;
  for (const row of expired) {
    if (await settleOrderReleasingStock(db, row.id, ["pending"], "failed")) released += 1;
  }
  return released;
}
