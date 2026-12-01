import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import Loader from "@/components/loader";
import { PageHeader } from "@/components/admin/page-header";
import { ProductForm } from "@/components/admin/product-form";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/products/$productId")({
  component: EditProductPage,
});

function EditProductPage() {
  const { productId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const product = useQuery(trpc.admin.products.get.queryOptions({ id: productId }));
  const update = useMutation(
    trpc.admin.products.update.mutationOptions({
      onSuccess: () => {
        toast.success("Product saved");
        queryClient.invalidateQueries({ queryKey: trpc.admin.products.pathKey() });
        queryClient.invalidateQueries({ queryKey: trpc.products.list.queryKey() });
        navigate({ to: "/admin/products" });
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  if (product.isPending) return <Loader />;
  if (product.isError) {
    return <PageHeader title="Product not found" description="It may have been deleted." />;
  }

  return (
    <>
      <PageHeader title={`Edit ${product.data.name}`} />
      <ProductForm
        key={product.data.id}
        initial={product.data}
        submitLabel="Save changes"
        saving={update.isPending}
        onSubmit={(values) => update.mutate({ id: productId, ...values })}
      />
    </>
  );
}
