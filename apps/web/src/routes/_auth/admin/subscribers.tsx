import { Button } from "@robert-collection/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@robert-collection/ui/components/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@robert-collection/ui/components/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Trash2 } from "lucide-react";
import { toast } from "sonner";

import Loader from "@/components/loader";
import { PageHeader, formatDate } from "@/components/admin/page-header";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/subscribers")({
  component: SubscribersPage,
});

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

function SubscribersPage() {
  const queryClient = useQueryClient();
  const subscribers = useQuery(trpc.admin.subscribers.list.queryOptions());
  const remove = useMutation(
    trpc.admin.subscribers.delete.mutationOptions({
      onSuccess: () => {
        toast.success("Removed from the list");
        queryClient.invalidateQueries({ queryKey: trpc.admin.subscribers.list.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.admin.overview.queryKey() });
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  // A CSV with the columns email platforms (Mailchimp, Klaviyo, Brevo…) expect on import.
  const exportCsv = () => {
    const rows = [
      ["Email Address", "Signed up", "Source"],
      ...(subscribers.data ?? []).map((s) => [
        s.email,
        new Date(s.createdAt).toISOString(),
        s.source,
      ]),
    ];
    const blob = new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\n")], {
      type: "text/csv",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `donne-mailing-list-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <>
      <PageHeader
        title="Mailing list"
        description="Emails collected by the BE THE FIRST TO KNOW pop-up."
        actions={
          subscribers.data && subscribers.data.length > 0 ? (
            <Button variant="outline" onClick={exportCsv}>
              <Download className="size-4" /> Export CSV
            </Button>
          ) : null
        }
      />
      {subscribers.isPending ? (
        <Loader />
      ) : subscribers.data?.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No sign-ups yet</EmptyTitle>
            <EmptyDescription>
              Visitors who join from the pop-up on the shop appear here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Signed up</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscribers.data?.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <a className="hover:underline" href={`mailto:${s.email}`}>
                      {s.email}
                    </a>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(s.createdAt)}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${s.email}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate({ id: s.id })}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
