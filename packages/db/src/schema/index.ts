import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const waitlistEntries = sqliteTable("waitlist_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  firstName: text("first_name").notNull(),
  email: text("email").notNull().unique(),
  preferredSize: text("preferred_size", {
    enum: ["xs", "s", "m", "l", "xl", "xxl"],
  }),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
