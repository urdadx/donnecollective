import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { PageHeader } from "@/components/admin/page-header";
import { EMPTY_PRODUCT, ProductForm } from "@/components/admin/product-form";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/products/new")({
  component: NewProductPage,
});

function NewProductPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useMutation(
    trpc.admin.products.create.mutationOptions({
      onSuccess: () => {
        toast.success("Product added");
        queryClient.invalidateQueries({ queryKey: trpc.admin.products.list.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.products.list.queryKey() });
        navigate({ to: "/admin/products" });
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  return (
    <>
      <PageHeader title="Add product" />
      <ProductForm
        initial={EMPTY_PRODUCT}
        submitLabel="Add product"
        saving={create.isPending}
        onSubmit={(values) => create.mutate(values)}
      />
    </>
  );
}
