import { createFileRoute, redirect } from "@tanstack/react-router";

// The old starter dashboard now lives at /admin.
export const Route = createFileRoute("/_auth/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/admin" });
  },
});
