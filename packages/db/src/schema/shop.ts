import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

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
    // When on, shoppers can only buy what the inventory table holds; when off, stock is unlimited.
    trackStock: integer("track_stock", { mode: "boolean" }).notNull().default(false),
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
    // Whether this order currently holds stock (see STOCK_* below). Stock is taken when checkout
    // starts and given back if the payment fails, the checkout is abandoned or the order is cancelled.
    stockState: integer("stock_state").notNull().default(0),
    // Paid, but the stock had already gone back (for example a payment completed long after the
    // checkout expired) and there was not enough left: the admin needs to restock or refund.
    stockShortfall: integer("stock_shortfall", { mode: "boolean" }).notNull().default(false),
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
    // Set when the product tracked stock at checkout, so exactly these lines are given back later.
    stockHeld: integer("stock_held", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [index("order_item_order_idx").on(table.orderId)],
);

// order.stockState values. The two "_CLAIMED" values only exist inside one database batch: a batch
// first claims the order, then moves stock only if its claim succeeded, then settles the state, so
// two requests (a webhook and the return page, say) can never move the same order's stock twice.
export const STOCK_NONE = 0;
export const STOCK_HELD = 1;
export const STOCK_TAKING = 2;
export const STOCK_RELEASING = 3;

// Units available to sell for each product / colour / size. "" stands for "no colour" or
// "no size". Reserved units are already subtracted, and the CHECK makes the database itself
// refuse any sale or reservation that would take a count below zero.
export const inventory = sqliteTable(
  "inventory",
  {
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    color: text("color").notNull().default(""),
    size: text("size").notNull().default(""),
    quantity: integer("quantity").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.color, table.size] }),
    check("inventory_quantity_not_negative", sql`${table.quantity} >= 0`),
  ],
);

// Visitors who joined the mailing list from the storefront pop-up.
export const subscriber = sqliteTable("subscriber", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  source: text("source").notNull().default("popup"),
  createdAt: createdAt(),
});
