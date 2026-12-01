import { publicProcedure, router } from "../index";
import { adminRouter } from "./admin";
import { checkoutRouter, contactRouter, productsRouter } from "./shop";

export const appRouter = router({
  healthCheck: publicProcedure.query(() => {
    return "OK";
  }),
  products: productsRouter,
  contact: contactRouter,
  checkout: checkoutRouter,
  admin: adminRouter,
});
export type AppRouter = typeof appRouter;
