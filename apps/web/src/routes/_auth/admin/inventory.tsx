import { Badge } from "@robert-collection/ui/components/badge";
import { Button } from "@robert-collection/ui/components/button";
import { Input } from "@robert-collection/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@robert-collection/ui/components/native-select";
import { Switch } from "@robert-collection/ui/components/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@robert-collection/ui/components/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ImageOff, Loader2, PackagePlus, RotateCcw, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import Loader from "@/components/loader";
import { PageHeader } from "@/components/admin/page-header";
import { imageUrl } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/admin/inventory")({
  validateSearch: (search: Record<string, unknown>): { product?: string } =>
    typeof search.product === "string" && search.product ? { product: search.product } : {},
  component: InventoryPage,
});

// "Set" replaces each count with what's typed; "Add" adds a delivery on top of what's in stock.
type Mode = "set" | "add";

const cellKey = (color: string, size: string) => `${color}\u0000${size}`;

function InventoryPage() {
  const { product: selectedId } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const overview = useQuery(trpc.admin.inventory.overview.queryOptions());

  const select = (id: string) =>
    navigate({ search: id ? { product: id } : {}, replace: true, resetScroll: false });

  // Open the first product when none is chosen yet.
  useEffect(() => {
    if (!selectedId && overview.data?.[0]) select(overview.data[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, overview.data]);

  return (
    <>
      <PageHeader
        title="Inventory"
        description="Stock for each product, colour and size. Sales take stock automatically; failed, abandoned and cancelled orders give it back."
      />
      {overview.isPending ? (
        <Loader />
      ) : !overview.data?.length ? (
        <p className="text-sm text-muted-foreground">
          Add a product first, then manage its stock here.
        </p>
      ) : (
        <div className="flex flex-col gap-10">
          <section className="flex flex-col gap-3">
            <label className="donne-admin__label" htmlFor="inventory-product">
              Product
            </label>
            <NativeSelect
              id="inventory-product"
              className="w-full max-w-md"
              value={selectedId ?? ""}
              onChange={(event) => select(event.target.value)}
            >
              {overview.data.map((p) => (
                <NativeSelectOption key={p.id} value={p.id}>
                  {p.name}
                  {p.status === "draft" ? " (draft)" : ""}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </section>

          {selectedId ? <ProductStock key={selectedId} productId={selectedId} /> : null}

          <section className="flex flex-col gap-3">
            <h2 className="donne-admin__label">All products</h2>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Image</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead className="text-right">Units</TableHead>
                    <TableHead className="text-right">Sold out</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.data.map((p) => {
                    const src = imageUrl(p.image);
                    const allGone = p.trackStock && p.soldOutVariants === p.variantCount;
                    return (
                      <TableRow
                        key={p.id}
                        className="cursor-pointer"
                        data-state={p.id === selectedId ? "selected" : undefined}
                        onClick={() => {
                          select(p.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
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
                        <TableCell className="donne-admin__product-name">{p.name}</TableCell>
                        <TableCell>
                          {!p.trackStock ? (
                            <Badge variant="secondary">Not tracked</Badge>
                          ) : allGone ? (
                            <Badge variant="destructive">Sold out</Badge>
                          ) : (
                            <Badge>Tracked</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {p.trackStock ? p.total : "—"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {p.trackStock ? `${p.soldOutVariants} of ${p.variantCount}` : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function ProductStock({ productId }: { productId: string }) {
  const queryClient = useQueryClient();
  const stock = useQuery(trpc.admin.inventory.get.queryOptions({ productId }));
  const [mode, setMode] = useState<Mode>("set");
  const [track, setTrack] = useState(false);
  // What's typed into each cell, by colour / size.
  const [draft, setDraft] = useState<Record<string, string>>({});

  const data = stock.data;
  const startFresh = (next: Mode) => {
    if (!data) return;
    setTrack(data.trackStock);
    setDraft(
      Object.fromEntries(
        data.cells.map((cell) => [
          cellKey(cell.color, cell.size),
          next === "set" ? String(cell.quantity ?? 0) : "",
        ]),
      ),
    );
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => startFresh(mode), [data]);

  const save = useMutation(
    trpc.admin.inventory.save.mutationOptions({
      onSuccess: (result) => {
        if (result.conflicts.length > 0) {
          toast.warning(
            `${result.conflicts.length} count${result.conflicts.length === 1 ? "" : "s"} changed while you were editing (a sale or another change), so ${result.conflicts.length === 1 ? "it was" : "they were"} not saved. The latest numbers are shown; check and save again.`,
          );
        } else {
          toast.success("Stock saved");
        }
        void queryClient.invalidateQueries({ queryKey: trpc.admin.inventory.pathKey() });
        void queryClient.invalidateQueries({ queryKey: trpc.products.list.queryKey() });
      },
      onError: (error) => toast.error(error.message),
    }),
  );

  const rows = useMemo(() => {
    if (!data) return [];
    const colors = data.colors.length > 0 ? data.colors : [{ name: "", hex: "" }];
    return colors.map((color) => ({
      ...color,
      cells: data.cells.filter((cell) => cell.color === color.name),
    }));
  }, [data]);

  if (stock.isPending) return <Loader />;
  if (!data) return <p className="text-sm text-destructive">{stock.error?.message}</p>;

  const parse = (value: string | undefined) => {
    const n = Number(value);
    return value?.trim() !== "" && Number.isInteger(n) && n >= 0 ? n : null;
  };
  // The count each cell would be saved as (null: invalid, or left blank when adding).
  const target = (cell: (typeof data.cells)[number]) => {
    const typed = parse(draft[cellKey(cell.color, cell.size)]);
    if (mode === "add") return typed === null ? cell.quantity : (cell.quantity ?? 0) + typed;
    return typed;
  };
  const invalid = data.cells.some((cell) => {
    const value = draft[cellKey(cell.color, cell.size)] ?? "";
    return mode === "set" ? parse(value) === null : value.trim() !== "" && parse(value) === null;
  });
  const changes = data.cells.filter((cell) => {
    const next = target(cell);
    return next !== null && next !== cell.quantity;
  });
  const dirty = track !== data.trackStock || changes.length > 0;

  const onSave = () => {
    if (invalid) return toast.error("Use whole numbers of 0 or more.");
    save.mutate({
      productId: data.id,
      trackStock: track,
      cells: changes.map((cell) => ({
        color: cell.color,
        size: cell.size,
        expected: cell.quantity,
        quantity: target(cell)!,
      })),
    });
  };

  return (
    <section className="flex flex-col gap-6 rounded-lg border p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="donne-admin__product-name text-lg">{data.name}</h2>
          <p className="text-sm text-muted-foreground">
            {data.sizes.length > 0 ? `Sizes ${data.sizes.join(", ")}` : "One size"}
            {data.colors.length > 0
              ? ` · ${data.colors.length} colour${data.colors.length === 1 ? "" : "s"}`
              : ""}
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <Switch checked={track} onCheckedChange={setTrack} />
          <span>
            <strong>Track stock</strong>
            <span className="block text-xs text-muted-foreground">
              {track
                ? "Shoppers can only buy what's in stock."
                : "Off: shoppers can buy any quantity."}
            </span>
          </span>
        </label>
      </div>

      {!track ? (
        <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          Stock isn't tracked for this product yet, so it never shows as sold out. Enter the counts
          below, switch on <strong>Track stock</strong>, then save.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="How to enter stock">
        <Button
          type="button"
          size="sm"
          role="radio"
          aria-checked={mode === "set"}
          variant={mode === "set" ? "default" : "outline"}
          onClick={() => {
            setMode("set");
            startFresh("set");
          }}
        >
          Set counts
        </Button>
        <Button
          type="button"
          size="sm"
          role="radio"
          aria-checked={mode === "add"}
          variant={mode === "add" ? "default" : "outline"}
          onClick={() => {
            setMode("add");
            startFresh("add");
          }}
        >
          <PackagePlus className="size-4" /> Add received stock
        </Button>
        <span className="self-center text-xs text-muted-foreground">
          {mode === "set"
            ? "Type how many of each are on the shelf now."
            : "Type how many arrived; they're added to what's in stock."}
        </span>
      </div>

      <div className="flex flex-col gap-4">
        {rows.map((row) => {
          const total = row.cells.reduce((sum, cell) => sum + (cell.quantity ?? 0), 0);
          return (
            <div key={row.name || "default"} className="flex flex-col gap-3 rounded-md border p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {row.hex ? (
                    <span
                      className="size-5 rounded-full border"
                      style={{ background: row.hex }}
                      aria-hidden="true"
                    />
                  ) : null}
                  <strong className="text-sm">{row.name || "All"}</strong>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {track && total === 0 ? (
                    <Badge variant="destructive">Sold out</Badge>
                  ) : (
                    `${total} in stock`
                  )}
                </span>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
                {row.cells.map((cell) => {
                  const key = cellKey(cell.color, cell.size);
                  const id = `stock-${key.replace(/\W+/g, "-")}`;
                  const after = target(cell);
                  const current = cell.quantity ?? 0;
                  return (
                    <div key={key} className="flex flex-col gap-1">
                      <label htmlFor={id} className="text-xs font-medium">
                        {cell.size || "Stock"}
                        {track && current === 0 ? (
                          <span className="ml-1 text-destructive">· sold out</span>
                        ) : null}
                      </label>
                      <Input
                        id={id}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={1}
                        placeholder={mode === "add" ? "+0" : "0"}
                        value={draft[key] ?? ""}
                        onChange={(event) =>
                          setDraft((current) => ({ ...current, [key]: event.target.value }))
                        }
                        className="tabular-nums"
                      />
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {mode === "add"
                          ? `${current} in stock${after !== null && after !== current ? ` → ${after}` : ""}`
                          : cell.quantity === null
                            ? "Not counted yet"
                            : `Was ${current}`}
                        {cell.held > 0 ? ` · ${cell.held} in unpaid checkouts` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Counts are what shoppers can still buy. Units in unpaid checkouts are already taken off;
        they come back if the payment fails or isn't finished within 30 minutes.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!dirty || save.isPending || invalid} onClick={onSave}>
          {save.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          Save stock
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || save.isPending}
          onClick={() => startFresh(mode)}
        >
          <RotateCcw className="size-4" /> Reset
        </Button>
      </div>
    </section>
  );
}
