import { db, desc, initializeDatabase, waitlistEntries } from "@donnecollective/db";
import { env } from "@donnecollective/env/server";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { publicProcedure, router } from "../index";

const preferredSize = z.enum(["xs", "s", "m", "l", "xl", "xxl"]);

const waitlistRouter = router({
  join: publicProcedure
    .input(
      z.object({
        firstName: z.string().trim().min(1).max(100),
        email: z.email().trim().toLowerCase().max(320),
        preferredSize: preferredSize.optional(),
      }),
    )
    .mutation(async ({ input }) => {
      await initializeDatabase();

      const inserted = await db
        .insert(waitlistEntries)
        .values(input)
        .onConflictDoNothing({ target: waitlistEntries.email })
        .returning({ id: waitlistEntries.id });

      return { created: inserted.length > 0 };
    }),
  list: publicProcedure
    .input(z.object({ password: z.string() }))
    .mutation(async ({ input }) => {
      if (input.password !== env.WAITLIST_DASHBOARD_PASSWORD) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Incorrect password" });
      }

      await initializeDatabase();

      return db.select().from(waitlistEntries).orderBy(desc(waitlistEntries.createdAt));
    }),
});

export const appRouter = router({
  healthCheck: publicProcedure.query(() => {
    return "OK";
  }),
  waitlist: waitlistRouter,
});
export type AppRouter = typeof appRouter;
