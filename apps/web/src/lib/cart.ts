import { useSyncExternalStore } from "react";

// The shopping bag lives in the browser (localStorage). Prices here are only for display;
// checkout re-prices every line from the product table on the server.
export type CartLine = {
  productId: string;
  name: string;
  priceMinor: number;
  currency: string;
  image: string | null;
  size: string | null;
  // Chosen colour name, for products with colour options.
  color: string | null;
  quantity: number;
};

type LineId = Pick<CartLine, "productId" | "size" | "color">;

const STORAGE_KEY = "donne.bag.v1";
export const MAX_LINE_QUANTITY = 10;

const lineKey = (line: LineId) => `${line.productId}|${line.size ?? ""}|${line.color ?? ""}`;

function isLine(value: unknown): value is CartLine {
  const v = value as CartLine;
  return (
    !!v &&
    typeof v.productId === "string" &&
    typeof v.name === "string" &&
    typeof v.priceMinor === "number" &&
    typeof v.currency === "string" &&
    (v.size === null || typeof v.size === "string") &&
    (v.color === undefined || v.color === null || typeof v.color === "string") &&
    Number.isInteger(v.quantity) &&
    v.quantity > 0
  );
}

function read(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(isLine).map((line) => ({
          ...line,
          color: line.color ?? null,
          quantity: Math.min(line.quantity, MAX_LINE_QUANTITY),
        }))
      : [];
  } catch {
    // Storage blocked (private mode, disabled cookies) or corrupt: start with an empty bag.
    return [];
  }
}

let lines: CartLine[] = typeof window === "undefined" ? [] : read();
const listeners = new Set<() => void>();

function commit(next: CartLine[]) {
  lines = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable or full: the bag still works for this visit.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Keep tabs in sync.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      lines = read();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function retarget(line: LineId, patch: Partial<Pick<CartLine, "size" | "color" | "image">>) {
  const key = lineKey(line);
  const current = lines.find((l) => lineKey(l) === key);
  if (!current) return;
  const next = { ...current, ...patch };
  const targetKey = lineKey(next);
  if (targetKey === key) {
    commit(lines.map((l) => (lineKey(l) === key ? next : l)));
    return;
  }
  const target = lines.find((l) => lineKey(l) === targetKey);
  commit(
    target
      ? lines
          .filter((l) => lineKey(l) !== key)
          .map((l) =>
            lineKey(l) === targetKey
              ? { ...l, quantity: Math.min(l.quantity + current.quantity, MAX_LINE_QUANTITY) }
              : l,
          )
      : lines.map((l) => (lineKey(l) === key ? next : l)),
  );
}

export const cart = {
  add(line: Omit<CartLine, "quantity">, quantity = 1) {
    const key = lineKey(line);
    const existing = lines.find((l) => lineKey(l) === key);
    commit(
      existing
        ? lines.map((l) =>
            lineKey(l) === key
              ? { ...l, ...line, quantity: Math.min(l.quantity + quantity, MAX_LINE_QUANTITY) }
              : l,
          )
        : [...lines, { ...line, quantity: Math.min(quantity, MAX_LINE_QUANTITY) }],
    );
  },
  setQuantity(line: LineId, quantity: number) {
    const key = lineKey(line);
    commit(
      quantity <= 0
        ? lines.filter((l) => lineKey(l) !== key)
        : lines.map((l) =>
            lineKey(l) === key ? { ...l, quantity: Math.min(quantity, MAX_LINE_QUANTITY) } : l,
          ),
    );
  },
  // Choosing a size or colour can make a line identical to another one; they are merged.
  setSize(line: LineId, size: string) {
    retarget(line, { size });
  },
  setColor(line: LineId, color: string, image: string | null) {
    retarget(line, { color, ...(image ? { image } : {}) });
  },
  remove(line: LineId) {
    const key = lineKey(line);
    commit(lines.filter((l) => lineKey(l) !== key));
  },
  clear() {
    commit([]);
  },
};

export function parseSizes(sizes: string): string[] {
  return sizes
    .split(",")
    .map((size) => size.trim())
    .filter(Boolean);
}

export function useCart(): CartLine[] {
  return useSyncExternalStore(
    subscribe,
    () => lines,
    () => lines,
  );
}

export { lineKey as cartLineKey };

export type StoreProduct = {
  id: string;
  name: string;
  description?: string;
  priceMinor: number;
  // The usual price, when an offer has lowered priceMinor (see components/donne/offer-banner.tsx).
  regularPriceMinor?: number;
  currency: string;
  image: string | null;
  sizes: string;
  colors?: { name: string; hex: string; image: string | null }[];
  images?: string[];
  fabric?: string;
  weight?: string;
  fit?: string;
  care?: string;
  // Stock, for products that track it (see lib/stock.ts).
  trackStock?: boolean;
  stock?: { color: string; size: string; quantity: number }[];
};

// Adds one of a product. Size and colour are picked in the product viewer (the cart can still
// change them); the colour's photo becomes the cart thumbnail.
export function addProductToCart(
  product: StoreProduct,
  colorName: string | null = null,
  size: string | null = null,
) {
  const sizes = parseSizes(product.sizes);
  const color = product.colors?.find((c) => c.name === colorName) ?? null;
  cart.add({
    productId: product.id,
    name: product.name,
    priceMinor: product.priceMinor,
    currency: product.currency,
    image: color?.image ?? product.image,
    size: size && sizes.includes(size) ? size : sizes.length === 1 ? sizes[0]! : null,
    color: color?.name ?? null,
  });
}

// A product with colour options can't go straight into the cart: the shopper picks one first.
export const needsColorChoice = (product: StoreProduct) => (product.colors?.length ?? 0) > 0;
