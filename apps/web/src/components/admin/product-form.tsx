import { Button } from "@robert-collection/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@robert-collection/ui/components/field";
import { Input } from "@robert-collection/ui/components/input";
import { NativeSelect, NativeSelectOption } from "@robert-collection/ui/components/native-select";
import { Textarea } from "@robert-collection/ui/components/textarea";
import { Link } from "@tanstack/react-router";
import { ImagePlus, Loader2, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { imageUrl, uploadProductImage } from "@/lib/shop";

import { ProductColors, type ColorValue } from "./product-colors";

export const CURRENCIES = ["GHS", "NGN", "ZAR", "KES", "USD"] as const;
type Currency = (typeof CURRENCIES)[number];
type Status = "draft" | "published";

export type ProductValues = {
  name: string;
  description: string;
  priceMinor: number;
  currency: Currency;
  image: string | null;
  sizes: string;
  colors: ColorValue[];
  status: Status;
  sortOrder: number;
};

export const EMPTY_PRODUCT: ProductValues = {
  name: "",
  description: "",
  priceMinor: 0,
  currency: "GHS",
  image: null,
  sizes: "",
  colors: [],
  status: "draft",
  sortOrder: 0,
};

export function ProductForm({
  initial,
  submitLabel,
  saving,
  onSubmit,
}: {
  initial: ProductValues;
  submitLabel: string;
  saving: boolean;
  onSubmit: (values: ProductValues) => void;
}) {
  const [values, setValues] = useState(initial);
  const [price, setPrice] = useState(initial.priceMinor ? (initial.priceMinor / 100).toFixed(2) : "");
  const [uploading, setUploading] = useState(false);
  // Colour photo uploads in progress; saving waits for them.
  const [colorUploads, setColorUploads] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const set = <K extends keyof ProductValues>(key: K, value: ProductValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      set("image", await uploadProductImage(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(price);
    if (!values.name.trim()) return toast.error("Give the product a name");
    if (!price || !Number.isFinite(amount) || amount < 0) return toast.error("Enter a valid price");
    const colors = values.colors.map((color) => ({ ...color, name: color.name.trim() }));
    if (colors.some((color) => !color.name)) return toast.error("Give each colour a name");
    if (new Set(colors.map((color) => color.name.toLowerCase())).size !== colors.length) {
      return toast.error("Each colour needs a different name");
    }
    onSubmit({ ...values, colors, priceMinor: Math.round(amount * 100) });
  };

  const preview = imageUrl(values.image);

  return (
    <form onSubmit={submit} className="grid max-w-5xl gap-8 lg:grid-cols-[280px_1fr]">
      <div className="flex flex-col gap-3">
        <span className="donne-admin__label">Photo</span>
        <div className="relative aspect-[4/5] overflow-hidden rounded-lg border bg-muted">
          {preview ? (
            <img src={preview} alt="" className="size-full object-cover object-top" />
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex size-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <ImagePlus className="size-6" />
              Upload a photo
            </button>
          )}
          {uploading ? (
            <div className="absolute inset-0 grid place-items-center bg-background/70">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : null}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="hidden"
          onChange={(event) => onFile(event.target.files?.[0])}
        />
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus className="size-4" /> {preview ? "Replace" : "Upload"}
          </Button>
          {preview ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => set("image", null)}>
              <X className="size-4" /> Remove
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">JPG, PNG, WebP or AVIF, up to 8 MB. Portrait (4:5) works best.</p>
      </div>

      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="product-name">Name</FieldLabel>
          <Input
            id="product-name"
            value={values.name}
            onChange={(event) => set("name", event.target.value)}
            maxLength={120}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="product-description">Description</FieldLabel>
          <Textarea
            id="product-description"
            value={values.description}
            onChange={(event) => set("description", event.target.value)}
            rows={4}
            maxLength={4000}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field>
            <FieldLabel htmlFor="product-price">Price</FieldLabel>
            <Input
              id="product-price"
              inputMode="decimal"
              placeholder="0.00"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="product-currency">Currency</FieldLabel>
            <NativeSelect
              id="product-currency"
              className="w-full"
              value={values.currency}
              onChange={(event) => set("currency", event.target.value as Currency)}
            >
              {CURRENCIES.map((currency) => (
                <NativeSelectOption key={currency} value={currency}>
                  {currency}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="product-sizes">Sizes</FieldLabel>
          <Input
            id="product-sizes"
            placeholder="S, M, L"
            value={values.sizes}
            onChange={(event) => set("sizes", event.target.value)}
            maxLength={200}
          />
          <FieldDescription>Separate sizes with commas.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>Colours</FieldLabel>
          <ProductColors
            colors={values.colors}
            onChange={(colors) => set("colors", colors)}
            onUploadingChange={(busy) => setColorUploads((n) => n + (busy ? 1 : -1))}
          />
          <FieldDescription>
            Shoppers pick a colour before adding to cart; its photo replaces the main photo. The
            first colour is shown first.
          </FieldDescription>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="product-status">Status</FieldLabel>
            <NativeSelect
              id="product-status"
              className="w-full"
              value={values.status}
              onChange={(event) => set("status", event.target.value as Status)}
            >
              <NativeSelectOption value="draft">Draft — hidden from the shop</NativeSelectOption>
              <NativeSelectOption value="published">Published — shown in the shop</NativeSelectOption>
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="product-sort">Sort order</FieldLabel>
            <Input
              id="product-sort"
              type="number"
              value={values.sortOrder}
              onChange={(event) => set("sortOrder", Number(event.target.value) || 0)}
            />
            <FieldDescription>Lower numbers show first.</FieldDescription>
          </Field>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={saving || uploading || colorUploads > 0}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {submitLabel}
          </Button>
          <Button variant="outline" render={<Link to="/admin/products" />}>
            Cancel
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
