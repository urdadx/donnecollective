import { Button } from "@robert-collection/ui/components/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  ShoppingBag,
  Warehouse,
} from "lucide-react";

import { useAdminTheme } from "@/components/admin/use-admin-theme";
import Loader from "@/components/loader";
import { adminLogout } from "@/lib/admin-auth";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin")({
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/products", label: "Products", icon: Package, exact: false },
  { to: "/admin/inventory", label: "Inventory", icon: Warehouse, exact: false },
  { to: "/admin/messages", label: "Messages", icon: Inbox, exact: false },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag, exact: false },
  { to: "/admin/subscribers", label: "Mailing list", icon: Mail, exact: false },
] as const;

function AdminLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const me = useQuery({ ...trpc.admin.me.queryOptions(), retry: false });
  useAdminTheme();

  const signOut = async () => {
    await adminLogout();
    queryClient.removeQueries({ queryKey: trpc.admin.pathKey() });
    navigate({ to: "/login" });
  };

  if (me.isPending) return <Loader />;

  if (me.isError) {
    return (
      <div className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-6 px-4 text-center">
        <h1 className="donne-admin__title">Signed out</h1>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Your admin session has ended. Enter the admin password again to continue.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link to="/" />}>
            Back to shop
          </Button>
          <Button render={<Link to="/login" />}>Sign in</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="donne-admin__shell flex flex-col md:flex-row">
      <aside className="donne-admin__sidebar flex shrink-0 flex-col gap-1 border-b p-4 md:sticky md:top-0 md:h-svh md:w-64 md:border-r md:border-b-0 md:px-0 md:py-6">
        <div className="flex items-center justify-between md:mb-10 md:px-6">
          <Link to="/admin" className="donne-admin__wordmark">
            DONNÉ<span>ADMIN</span>
          </Link>
          <Button variant="ghost" size="sm" className="md:hidden" onClick={signOut}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
        <nav className="flex gap-1 overflow-x-auto md:flex-col md:gap-0" aria-label="Admin">
          {NAV.map(({ to, label, icon: Icon, exact }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact }}
              className="donne-admin__nav-link"
            >
              <Icon />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto hidden flex-col gap-3 border-t border-[var(--donne-line)] px-6 pt-5 md:flex">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="donne-admin__meta flex items-center gap-2 hover:text-[var(--donne-ink)]"
          >
            <ExternalLink className="size-3.5" /> VIEW SHOP
          </a>
          <Button variant="outline" size="sm" className="w-fit" onClick={signOut}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:px-12 md:py-10">
        <Outlet />
      </main>
    </div>
  );
}
