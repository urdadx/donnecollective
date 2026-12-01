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
import { Card, CardContent, CardHeader } from "@robert-collection/ui/components/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@robert-collection/ui/components/empty";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Archive, Mail, MailOpen, Reply, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import Loader from "@/components/loader";
import { PageHeader, formatDate } from "@/components/admin/page-header";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/messages")({
  component: MessagesPage,
});

const FILTERS = [
  { value: "new", label: "New" },
  { value: undefined, label: "All" },
  { value: "read", label: "Read" },
  { value: "archived", label: "Archived" },
] as const;

type Status = "new" | "read" | "archived";

function MessagesPage() {
  const [filter, setFilter] = useState<Status | undefined>("new");
  const queryClient = useQueryClient();
  const messages = useQuery(trpc.admin.messages.list.queryOptions({ status: filter }));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: trpc.admin.messages.list.pathKey() });
    queryClient.invalidateQueries({ queryKey: trpc.admin.overview.queryKey() });
  };
  const setStatus = useMutation(
    trpc.admin.messages.setStatus.mutationOptions({
      onSuccess: refresh,
      onError: (error) => toast.error(error.message),
    }),
  );
  const remove = useMutation(
    trpc.admin.messages.delete.mutationOptions({
      onSuccess: () => {
        toast.success("Message deleted");
        refresh();
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return (
    <>
      <PageHeader title="Messages" description="Sent through the contact form on the shop." />
      <div className="mb-4 flex flex-wrap gap-1" role="tablist" aria-label="Filter messages">
        {FILTERS.map((option) => (
          <Button
            key={option.label}
            role="tab"
            aria-selected={filter === option.value}
            variant={filter === option.value ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {messages.isPending ? (
        <Loader />
      ) : messages.data?.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>{filter === "new" ? "You're all caught up" : "No messages here"}</EmptyTitle>
            <EmptyDescription>
              Messages from the contact form on the shop appear here.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {messages.data?.map((message) => (
            <Card key={message.id} className={message.status === "new" ? "border-primary/40" : undefined}>
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{message.name}</span>
                    <a
                      href={`mailto:${message.email}`}
                      className="text-sm text-muted-foreground hover:underline"
                    >
                      {message.email}
                    </a>
                    {message.status === "new" ? <Badge>New</Badge> : null}
                    {message.status === "archived" ? <Badge variant="secondary">Archived</Badge> : null}
                  </div>
                  <div className="mt-1 text-sm">
                    {message.subject || <span className="text-muted-foreground">No subject</span>}
                  </div>
                </div>
                <time className="text-xs text-muted-foreground" dateTime={new Date(message.createdAt).toISOString()}>
                  {formatDate(message.createdAt)}
                </time>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="text-sm whitespace-pre-wrap">{message.message}</p>
                <div className="flex flex-wrap gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    render={
                      <a
                        href={`mailto:${message.email}?subject=${encodeURIComponent(
                          `Re: ${message.subject || "Your message to DONNE"}`,
                        )}`}
                      />
                    }
                  >
                    <Reply className="size-4" /> Reply
                  </Button>
                  {message.status === "new" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setStatus.mutate({ id: message.id, status: "read" })}
                    >
                      <MailOpen className="size-4" /> Mark read
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setStatus.mutate({ id: message.id, status: "new" })}
                    >
                      <Mail className="size-4" /> Mark unread
                    </Button>
                  )}
                  {message.status !== "archived" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setStatus.mutate({ id: message.id, status: "archived" })}
                    >
                      <Archive className="size-4" /> Archive
                    </Button>
                  ) : null}
                  <AlertDialog>
                    <AlertDialogTrigger render={<Button size="sm" variant="ghost" />}>
                      <Trash2 className="size-4" /> Delete
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this message?</AlertDialogTitle>
                        <AlertDialogDescription>
                          The message from {message.name} will be permanently removed. Archive it
                          instead if you might need it later.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          variant="destructive"
                          onClick={() => remove.mutate({ id: message.id })}
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
