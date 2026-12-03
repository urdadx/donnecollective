import { createFileRoute } from "@tanstack/react-router";

import DonneHome from "@/components/donne/donne-home";

export const Route = createFileRoute("/")({
  component: DonneHome,
  head: () => ({
    meta: [{ title: "DONNÉ COLLECTIVE — Contemporary Fashion" }],
  }),
});
