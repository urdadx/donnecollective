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
  quantity: number;
};

const STORAGE_KEY = "donne.bag.v1";
export const MAX_LINE_QUANTITY = 10;

const lineKey = (line: Pick<CartLine, "productId" | "size">) =>
  `${line.productId}|${line.size ?? ""}`;

function isLine(value: unknown): value is CartLine {
  const v = value as CartLine;
  return (
    !!v &&
    typeof v.productId === "string" &&
    typeof v.name === "string" &&
    typeof v.priceMinor === "number" &&
    typeof v.currency === "string" &&
    (v.size === null || typeof v.size === "string") &&
    Number.isInteger(v.quantity) &&
    v.quantity > 0
  );
}

function read(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed
          .filter(isLine)
          .map((line) => ({ ...line, quantity: Math.min(line.quantity, MAX_LINE_QUANTITY) }))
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
  setQuantity(line: Pick<CartLine, "productId" | "size">, quantity: number) {
    const key = lineKey(line);
    commit(
      quantity <= 0
        ? lines.filter((l) => lineKey(l) !== key)
        : lines.map((l) =>
            lineKey(l) === key ? { ...l, quantity: Math.min(quantity, MAX_LINE_QUANTITY) } : l,
          ),
    );
  },
  // Choosing a size can make a line identical to another one; they are merged.
  setSize(line: Pick<CartLine, "productId" | "size">, size: string) {
    const key = lineKey(line);
    const current = lines.find((l) => lineKey(l) === key);
    if (!current || current.size === size) return;
    const targetKey = lineKey({ productId: line.productId, size });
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
        : lines.map((l) => (lineKey(l) === key ? { ...l, size } : l)),
    );
  },
  remove(line: Pick<CartLine, "productId" | "size">) {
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
  currency: string;
  image: string | null;
  sizes: string;
};

// Adds one of a product. Size is chosen in the cart; a one-size piece needs no choice.
export function addProductToCart(product: StoreProduct) {
  const sizes = parseSizes(product.sizes);
  cart.add({
    productId: product.id,
    name: product.name,
    priceMinor: product.priceMinor,
    currency: product.currency,
    image: product.image,
    size: sizes.length === 1 ? sizes[0]! : null,
  });
}
