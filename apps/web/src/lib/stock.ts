import { parseSizes, type StoreProduct } from "./cart";

// Stock as the storefront sees it. Products that don't track stock are never sold out. For the
// others, a colour / size with no saved count has none left. Counts already exclude units held by
// checkouts in progress, and the server re-checks everything when a checkout starts.

export const LOW_STOCK = 3;

const variantColors = (product: StoreProduct) =>
  product.colors && product.colors.length > 0 ? product.colors.map((c) => c.name) : [""];

const variantSizes = (product: StoreProduct) => {
  const sizes = parseSizes(product.sizes);
  return sizes.length > 0 ? sizes : [""];
};

// Units left for one colour / size, or null when the product doesn't track stock (unlimited).
export function unitsLeft(
  product: StoreProduct,
  color: string | null | undefined,
  size: string | null | undefined,
): number | null {
  if (!product.trackStock) return null;
  const row = product.stock?.find(
    (entry) => entry.color === (color ?? "") && entry.size === (size ?? ""),
  );
  return row?.quantity ?? 0;
}

export const isSizeSoldOut = (
  product: StoreProduct,
  color: string | null | undefined,
  size: string,
) => unitsLeft(product, color, size) === 0;

// Every size of this colour is gone.
export const isColorSoldOut = (product: StoreProduct, color: string | null | undefined) =>
  !!product.trackStock &&
  variantSizes(product).every((size) => unitsLeft(product, color, size) === 0);

// Every size of every colour is gone.
export const isProductSoldOut = (product: StoreProduct) =>
  !!product.trackStock && variantColors(product).every((color) => isColorSoldOut(product, color));
