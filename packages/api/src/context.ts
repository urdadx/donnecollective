import type { Session } from "@robert-collection/auth";
import type { Database } from "@robert-collection/db";

export type Context = {
  session: Session | null;
  db: Database;
};
