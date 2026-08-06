import { env } from "@donnecollective/env/server";
import { createClient } from "@libsql/client";
import { desc, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";

import * as schema from "./schema";

export function createDb() {
  const client = createClient({
    url: env.DATABASE_URL,
  });

  return drizzle({ client, schema });
}

export const db = createDb();

let initialization: Promise<unknown> | undefined;

export function initializeDatabase() {
  initialization ??= db.run(sql`
    CREATE TABLE IF NOT EXISTS waitlist_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      preferred_size TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  return initialization;
}

export * from "./schema";
export { desc };
