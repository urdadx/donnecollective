import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@robert-collection/ui/components/card";
import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/admin/page-header";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/")({
  component: OverviewPage,
});

function OverviewPage() {
  const overview = useQuery(trpc.admin.overview.queryOptions());
  const data = overview.data;

  const stats = [
    {
      label: "Live products",
      value: data?.products.published ?? 0,
      hint: `${data?.products.draft ?? 0} in draft`,
      to: "/admin/products",
    },
    {
      label: "New messages",
      value: data?.messages.new ?? 0,
      hint: `${data?.messages.read ?? 0} read`,
      to: "/admin/messages",
    },
    {
      label: "Paid orders",
      value: (data?.orders.paid ?? 0) + (data?.orders.fulfilled ?? 0),
      hint: `${data?.orders.pending ?? 0} awaiting payment`,
      to: "/admin/orders",
    },
    {
      label: "Mailing list",
      value: data?.subscribers ?? 0,
      hint: "Joined from the pop-up",
      to: "/admin/subscribers",
    },
  ] as const;

  return (
    <>
      <PageHeader title="Overview" description="What's happening in the DONNÉ COLLECTIVE shop." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} to={stat.to} className="rounded-xl transition-opacity hover:opacity-80">
            <Card>
              <CardHeader>
                <CardDescription>{stat.label}</CardDescription>
                <CardTitle className="donne-admin__stat tabular-nums">
                  {overview.isPending ? "–" : stat.value}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                {overview.isPending ? " " : stat.hint}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
