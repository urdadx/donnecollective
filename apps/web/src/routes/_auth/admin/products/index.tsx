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
  EmptyContent,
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
import { Link, createFileRoute } from "@tanstack/react-router";
import { ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import Loader from "@/components/loader";
import { PageHeader } from "@/components/admin/page-header";
import { formatPrice, imageUrl } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/products/")({
  component: ProductsPage,
});

function ProductsPage() {
  const queryClient = useQueryClient();
  const products = useQuery(trpc.admin.products.list.queryOptions());
  const remove = useMutation(
    trpc.admin.products.delete.mutationOptions({
      onSuccess: () => {
        toast.success("Product deleted");
        queryClient.invalidateQueries({ queryKey: trpc.admin.products.list.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.products.list.queryKey() });
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const addButton = (
    <Button render={<Link to="/admin/products/new" />}>
      <Plus className="size-4" /> Add product
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Products"
        description="Published products appear under New Arrivals, in sort order."
        actions={addButton}
      />
      {products.isPending ? (
        <Loader />
      ) : products.data?.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No products yet</EmptyTitle>
            <EmptyDescription>Add your first piece to show it in the shop.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>{addButton}</EmptyContent>
        </Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Image</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Sort</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.data?.map((product) => {
                const src = imageUrl(product.image);
                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      {src ? (
                        <img
                          src={src}
                          alt=""
                          className="size-12 rounded object-cover object-top"
                          loading="lazy"
                        />
                      ) : (
                        <div className="grid size-12 place-items-center rounded bg-muted">
                          <ImageOff className="size-4 text-muted-foreground" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/admin/products/$productId"
                        params={{ productId: product.id }}
                        className="donne-admin__product-name hover:underline"
                      >
                        {product.name}
                      </Link>
                      {product.sizes ? (
                        <div className="text-xs text-muted-foreground">{product.sizes}</div>
                      ) : null}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatPrice(product.priceMinor, product.currency)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={product.status === "published" ? "default" : "secondary"}>
                        {product.status === "published" ? "Published" : "Draft"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{product.sortOrder}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${product.name}`}
                          render={
                            <Link to="/admin/products/$productId" params={{ productId: product.id }} />
                          }
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger
                            render={
                              <Button variant="ghost" size="icon" aria-label={`Delete ${product.name}`} />
                            }
                          >
                            <Trash2 className="size-4" />
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete “{product.name}”?</AlertDialogTitle>
                              <AlertDialogDescription>
                                This removes the product and its uploaded photo. Past orders keep
                                their copy of the name and price. This can't be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                variant="destructive"
                                onClick={() => remove.mutate({ id: product.id })}
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
