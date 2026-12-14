import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

import ComingSoon from "@/components/donne/coming-soon";

// The launch countdown, at /coming-soon. The home page is the shop; when the countdown reaches
// zero this page goes to it.
export const Route = createFileRoute("/coming-soon")({
  component: ComingSoonPage,
  head: () => ({
    meta: [{ title: "DONNÉ COLLECTIVE — Coming soon" }],
  }),
});

function ComingSoonPage() {
  const navigate = useNavigate();
  const onOpen = useCallback(() => void navigate({ to: "/" }), [navigate]);
  return <ComingSoon onOpen={onOpen} />;
}
