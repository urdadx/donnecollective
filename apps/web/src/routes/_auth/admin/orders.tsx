import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@robert-collection/ui/components/alert-dialog";
import { Badge } from "@robert-collection/ui/components/badge";
import { Button } from "@robert-collection/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@robert-collection/ui/components/empty";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@robert-collection/ui/components/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@robert-collection/ui/components/table";
import type { AppRouter } from "@robert-collection/api/routers/index";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Mail, MapPin, PackageCheck, Phone, XCircle } from "lucide-react";
import type { inferRouterOutputs } from "@trpc/server";
import { useState } from "react";
import { toast } from "sonner";

import Loader from "@/components/loader";
import { PageHeader, formatDate } from "@/components/admin/page-header";
import { formatPrice } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/orders")({
  component: OrdersPage,
});

const STATUS_BADGE = {
  pending: { label: "Awaiting payment", variant: "outline" },
  paid: { label: "Paid", variant: "default" },
  fulfilled: { label: "Fulfilled", variant: "secondary" },
  failed: { label: "Payment failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "secondary" },
} as const;

function OrdersPage() {
  const orders = useQuery(trpc.admin.orders.list.queryOptions());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = orders.data?.find((o) => o.id === selectedId) ?? null;

  return (
    <>
      <PageHeader
        title="Orders"
        description="Orders placed through checkout. Select one for details."
      />
      {orders.isPending ? (
        <Loader />
      ) : orders.data?.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No orders yet</EmptyTitle>
            <EmptyDescription>Orders appear here as soon as a shopper checks out.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reference</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.data?.map((order) => {
                const badge = STATUS_BADGE[order.status];
                return (
                  <TableRow
                    key={order.id}
                    className="cursor-pointer"
                    tabIndex={0}
                    aria-label={`Order ${order.reference} from ${order.customerName}`}
                    onClick={() => setSelectedId(order.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedId(order.id);
                      }
                    }}
                  >
                    <TableCell className="whitespace-nowrap">
                      {formatDate(order.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{order.customerName}</div>
                      <div className="text-xs text-muted-foreground">
                        {order.customerEmail || order.customerPhone}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {order.items
                        .map(
                          (item) =>
                            `${item.quantity}× ${item.name}${[item.color, item.size].some(Boolean) ? ` (${[item.color, item.size].filter(Boolean).join(", ")})` : ""}`,
                        )
                        .join(", ")}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatPrice(order.amountMinor, order.currency)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      {order.stockShortfall ? (
                        <Badge variant="destructive" className="ml-1">
                          Out of stock
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{order.reference}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected ? <OrderDetail order={selected} /> : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

type Order = inferRouterOutputs<AppRouter>["admin"]["orders"]["list"][number];

function OrderDetail({ order }: { order: Order }) {
  const queryClient = useQueryClient();
  const badge = STATUS_BADGE[order.status];

  const setStatus = useMutation(
    trpc.admin.orders.setStatus.mutationOptions({
      onSuccess: (_data, variables) => {
        toast.success(
          variables.status === "fulfilled" ? "Order marked fulfilled" : "Order cancelled",
        );
        queryClient.invalidateQueries({ queryKey: trpc.admin.orders.list.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.admin.overview.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.admin.inventory.pathKey() });
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const canFulfil = order.status === "paid";
  const canCancel = order.status === "paid" || order.status === "pending";

  return (
    <>
      <SheetHeader>
        <SheetTitle className="font-mono">{order.reference}</SheetTitle>
        <SheetDescription>Placed {formatDate(order.createdAt)}</SheetDescription>
        <div>
          <Badge variant={badge.variant}>{badge.label}</Badge>
          {order.paidAt ? (
            <span className="ml-2 text-xs text-muted-foreground">
              Paid {formatDate(order.paidAt)}
            </span>
          ) : null}
        </div>
        {order.stockShortfall ? (
          <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">
            Paid after its checkout had expired, and by then there wasn't enough stock left. Restock
            the items in Inventory, or cancel and refund the customer in Paystack.
          </p>
        ) : null}
      </SheetHeader>

      <div className="flex flex-col gap-6 px-4 pb-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Customer
          </h3>
          <div className="font-medium">{order.customerName}</div>
          {order.customerEmail ? (
            <a
              className="flex items-center gap-2 text-sm hover:underline"
              href={`mailto:${order.customerEmail}`}
            >
              <Mail className="size-4" /> {order.customerEmail}
            </a>
          ) : null}
          {order.customerPhone ? (
            <a
              className="flex items-center gap-2 text-sm hover:underline"
              href={`tel:${order.customerPhone}`}
            >
              <Phone className="size-4" /> {order.customerPhone}
            </a>
          ) : null}
        </section>

        <section className="flex flex-col gap-1">
          <h3 className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Delivery
          </h3>
          {order.deliveryAddressLine1 ? (
            <>
              <address className="flex flex-col text-sm not-italic">
                <span className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  <span className="flex flex-col">
                    <span>{order.deliveryAddressLine1}</span>
                    {order.deliveryAddressLine2 ? <span>{order.deliveryAddressLine2}</span> : null}
                    {order.deliveryCity || order.deliveryRegion ? (
                      <span>
                        {[order.deliveryCity, order.deliveryRegion].filter(Boolean).join(", ")}
                      </span>
                    ) : null}
                    {order.deliveryPostalCode ? <span>{order.deliveryPostalCode}</span> : null}
                    <span>{order.deliveryCountry}</span>
                  </span>
                </span>
              </address>
              {order.deliveryNotes ? (
                <p className="mt-2 rounded-md bg-muted p-2 text-sm whitespace-pre-wrap">
                  {order.deliveryNotes}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No delivery address on this order.</p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Items
          </h3>
          <ul className="divide-y rounded-md border">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                <div>
                  <div className="font-medium">{item.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.color ? `${item.color} · ` : ""}
                    {item.size ? `Size ${item.size} · ` : ""}
                    {item.quantity} × {formatPrice(item.priceMinor, order.currency)}
                  </div>
                </div>
                <div className="tabular-nums">
                  {formatPrice(item.priceMinor * item.quantity, order.currency)}
                </div>
              </li>
            ))}
            <li className="flex justify-between p-3 text-sm font-medium">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(order.amountMinor, order.currency)}</span>
            </li>
          </ul>
        </section>

        {canFulfil || canCancel ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Actions
            </h3>
            <div className="flex flex-wrap gap-2">
              {canFulfil ? (
                <Button
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ id: order.id, status: "fulfilled" })}
                >
                  <PackageCheck className="size-4" /> Mark fulfilled
                </Button>
              ) : null}
              {canCancel ? (
                <AlertDialog>
                  <AlertDialogTrigger
                    render={<Button variant="outline" disabled={setStatus.isPending} />}
                  >
                    <XCircle className="size-4" /> Cancel order
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Cancel order {order.reference}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {order.status === "paid"
                          ? "Its items go back into stock. This does not refund the customer — issue any refund from the Paystack dashboard."
                          : "The order will no longer be awaiting payment, and any stock it was holding goes back on sale."}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep order</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => setStatus.mutate({ id: order.id, status: "cancelled" })}
                      >
                        Cancel order
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
