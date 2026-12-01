// Drizzle writes one folder per migration (<timestamp>_<name>/migration.sql); Wrangler's D1
// migrations expect flat .sql files. Copy each one into the Worker's migrations directory.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const source = new URL("../src/migrations/", import.meta.url).pathname;
const target = new URL("../../../apps/server/migrations/", import.meta.url).pathname;

mkdirSync(target, { recursive: true });

for (const entry of readdirSync(source, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const sql = join(source, entry.name, "migration.sql");
  if (!existsSync(sql)) continue;
  const dest = join(target, `${entry.name}.sql`);
  if (existsSync(dest)) continue;
  copyFileSync(sql, dest);
  console.log(`Copied ${entry.name}.sql`);
}
