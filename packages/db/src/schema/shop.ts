import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull();

const updatedAt = () =>
  integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull();

export const PRODUCT_STATUSES = ["draft", "published"] as const;

// One colour of a product: a display name, a swatch colour and, optionally, its own photo
// (an R2 key or absolute URL, like product.image).
export type ProductColor = { name: string; hex: string; image: string | null };
export const CURRENCIES = ["GHS", "NGN", "ZAR", "KES", "USD"] as const;

export const product = sqliteTable(
  "product",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    // Prices are stored in minor units (pesewas, kobo, cents) — the form Paystack expects.
    priceMinor: integer("price_minor").notNull(),
    currency: text("currency", { enum: CURRENCIES }).notNull().default("GHS"),
    // Either an R2 object key ("products/…") or an absolute URL for externally hosted images.
    image: text("image"),
    // Comma-separated size labels, e.g. "S, M, L".
    sizes: text("sizes").notNull().default(""),
    // Colour options as JSON; an empty list means the product has no colour choice.
    colors: text("colors", { mode: "json" })
      .$type<ProductColor[]>()
      .notNull()
      .default(sql`'[]'`),
    // Extra photos shown after the main (or colour) photo, as R2 keys or absolute URLs.
    images: text("images", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    // Product details shown in the viewer. Fabric and weight default to the house tee spec.
    fabric: text("fabric").notNull().default("95% cotton, 5% elastane"),
    weight: text("weight").notNull().default("220 GSM"),
    fit: text("fit").notNull().default(""),
    care: text("care").notNull().default(""),
    status: text("status", { enum: PRODUCT_STATUSES }).notNull().default("draft"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("product_status_sort_idx").on(table.status, table.sortOrder)],
);

export const MESSAGE_STATUSES = ["new", "read", "archived"] as const;

export const contactMessage = sqliteTable(
  "contact_message",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    subject: text("subject").notNull().default(""),
    message: text("message").notNull(),
    status: text("status", { enum: MESSAGE_STATUSES }).notNull().default("new"),
    createdAt: createdAt(),
  },
  (table) => [index("contact_message_status_idx").on(table.status, table.createdAt)],
);

export const ORDER_STATUSES = ["pending", "paid", "failed", "fulfilled", "cancelled"] as const;

// Filled in once Paystack checkout is wired up; the admin can already list these.
export const order = sqliteTable(
  "order",
  {
    id: text("id").primaryKey(),
    // Paystack transaction reference.
    reference: text("reference").notNull().unique(),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone"),
    // Delivery address. Nullable so orders placed before these fields existed still load.
    deliveryAddressLine1: text("delivery_address_line1"),
    deliveryAddressLine2: text("delivery_address_line2"),
    deliveryCity: text("delivery_city"),
    deliveryRegion: text("delivery_region"),
    deliveryPostalCode: text("delivery_postal_code"),
    deliveryCountry: text("delivery_country"),
    deliveryNotes: text("delivery_notes"),
    amountMinor: integer("amount_minor").notNull(),
    currency: text("currency", { enum: CURRENCIES }).notNull(),
    status: text("status", { enum: ORDER_STATUSES }).notNull().default("pending"),
    paidAt: integer("paid_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("order_status_idx").on(table.status, table.createdAt)],
);

export const orderItem = sqliteTable(
  "order_item",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    // Kept nullable so deleting a product doesn't erase order history.
    productId: text("product_id").references(() => product.id, { onDelete: "set null" }),
    // Snapshot of the product at purchase time.
    name: text("name").notNull(),
    priceMinor: integer("price_minor").notNull(),
    size: text("size"),
    color: text("color"),
    quantity: integer("quantity").notNull().default(1),
  },
  (table) => [index("order_item_order_idx").on(table.orderId)],
);

// Visitors who joined the mailing list from the storefront pop-up.
export const subscriber = sqliteTable("subscriber", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  source: text("source").notNull().default("popup"),
  createdAt: createdAt(),
});
