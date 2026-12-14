import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useState } from "react";

import ComingSoon, { isShopOpen } from "@/components/donne/coming-soon";
import DonneHome from "@/components/donne/donne-home";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({
    meta: [{ title: "DONNÉ COLLECTIVE — Contemporary Fashion" }],
  }),
});

// Before launch, a countdown; when it reaches zero the shop appears in place, without a reload.
function Home() {
  const [open, setOpen] = useState(() => isShopOpen());
  const onOpen = useCallback(() => setOpen(true), []);
  return open ? <DonneHome /> : <ComingSoon onOpen={onOpen} />;
}
