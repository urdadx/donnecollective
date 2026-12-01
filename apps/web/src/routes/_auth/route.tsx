import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth")({
  component: AuthLayout,
  // Only someone signed in with the admin password gets past here.
  beforeLoad: async ({ context }) => {
    const signedIn = await context.queryClient
      .fetchQuery({ ...context.trpc.admin.me.queryOptions(), retry: false, staleTime: 0 })
      .then(() => true)
      .catch(() => false);
    if (!signedIn) throw redirect({ to: "/login" });
  },
});

function AuthLayout() {
  return <Outlet />;
}
