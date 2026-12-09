import type { Database } from "@robert-collection/db";
import { order } from "@robert-collection/db/schema/shop";
import { eq } from "drizzle-orm";

import { markPaidTakingStock, settleOrderReleasingStock } from "./inventory";
import type { VerifiedPayment } from "./payments";

export type PaymentOutcome = "paid" | "failed" | "unchanged" | "mismatch" | "not_found";

// Marks an order paid only when the provider's verified amount and currency match the order.
// Idempotent: repeated webhooks or callback checks leave a paid/fulfilled/cancelled order alone,
// because the update only applies to orders that are still pending (or failed, for a retry that
// later succeeds on the same reference). Stock the order holds stays sold; stock that had gone back
// is taken again (see markPaidTakingStock).
export async function markOrderPaid(
  db: Database,
  reference: string,
  verified: Pick<VerifiedPayment, "amountMinor" | "currency"> | null,
): Promise<PaymentOutcome> {
  const [row] = await db
    .select({ id: order.id, amountMinor: order.amountMinor, currency: order.currency })
    .from(order)
    .where(eq(order.reference, reference));
  if (!row) return "not_found";

  if (
    verified &&
    (verified.amountMinor !== row.amountMinor || verified.currency?.toUpperCase() !== row.currency)
  ) {
    console.error(
      `Payment mismatch for ${reference}: expected ${row.amountMinor} ${row.currency}, ` +
        `got ${verified.amountMinor} ${verified.currency}`,
    );
    return "mismatch";
  }

  return (await markPaidTakingStock(db, row.id)) ? "paid" : "unchanged";
}

// Only a still-pending order can fail; a paid order is never downgraded. Its stock goes back on sale.
export async function markOrderFailed(db: Database, reference: string): Promise<PaymentOutcome> {
  const [row] = await db.select({ id: order.id }).from(order).where(eq(order.reference, reference));
  if (!row) return "not_found";
  return (await settleOrderReleasingStock(db, row.id, ["pending"], "failed"))
    ? "failed"
    : "unchanged";
}

export async function applyVerifiedPayment(
  db: Database,
  reference: string,
  verified: VerifiedPayment,
): Promise<PaymentOutcome> {
  if (verified.status === "success") return markOrderPaid(db, reference, verified);
  if (verified.status === "failed") return markOrderFailed(db, reference);
  return "unchanged";
}
