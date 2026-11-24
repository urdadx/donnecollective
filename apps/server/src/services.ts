import { createAuth } from "@robert-collection/auth";
import { createDb } from "@robert-collection/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
