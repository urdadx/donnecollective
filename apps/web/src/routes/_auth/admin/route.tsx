import { Button } from "@robert-collection/ui/components/button";
import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ExternalLink, Inbox, LayoutDashboard, LogOut, Package, ShoppingBag } from "lucide-react";

import Loader from "@/components/loader";
import { ModeToggle } from "@/components/mode-toggle";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin")({
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/products", label: "Products", icon: Package, exact: false },
  { to: "/admin/messages", label: "Messages", icon: Inbox, exact: false },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag, exact: false },
] as const;

function AdminLayout() {
  const navigate = useNavigate();
  const me = useQuery({ ...trpc.admin.me.queryOptions(), retry: false });

  const signOut = () =>
    authClient.signOut({ fetchOptions: { onSuccess: () => navigate({ to: "/login" }) } });

  if (me.isPending) return <Loader />;

  if (me.isError) {
    return (
      <div className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold">No admin access</h1>
        <p className="text-sm text-muted-foreground">
          This account isn't on the admin list. Sign in with an admin email, or ask the site owner to
          add yours to <code>ADMIN_EMAILS</code>.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link to="/" />}>
            Back to shop
          </Button>
          <Button onClick={signOut}>Sign out</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-1 border-b bg-muted/30 p-3 md:w-60 md:border-r md:border-b-0">
        <div className="flex items-center justify-between px-2 py-2 md:mb-4">
          <Link to="/admin" className="text-lg font-black tracking-tighter">
            DONNE <span className="font-normal text-muted-foreground">admin</span>
          </Link>
          <div className="md:hidden">
            <ModeToggle />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Admin">
          {NAV.map(({ to, label, icon: Icon, exact }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact }}
              className="flex items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[status=active]:bg-muted data-[status=active]:font-medium data-[status=active]:text-foreground"
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden flex-col gap-2 border-t pt-4 md:flex">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-3 py-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ExternalLink className="size-4" /> View shop
          </a>
          <p className="truncate px-3 text-xs text-muted-foreground" title={me.data.email}>
            {me.data.email}
          </p>
          <div className="flex items-center gap-2 px-1">
            <ModeToggle />
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="size-4" /> Sign out
            </Button>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
