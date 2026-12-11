import { ENV } from "../env";

// Brand name, always written in capitals with the accent.
export const BRAND = "DONNÉ COLLECTIVE";
export const BRAND_SHORT = "DONNÉ";

export const SOCIAL_LINKS = [
  {
    network: "instagram",
    label: "Instagram",
    handle: "@shopdonne.co",
    href: "https://www.instagram.com/shopdonne.co/",
  },
  {
    network: "tiktok",
    label: "TikTok",
    handle: "@shopdonne.co",
    href: "https://www.tiktok.com/@shopdonne.co",
  },
] as const;

// The API's address. In production it is the site's own domain (the storefront Worker passes
// /trpc, /images and admin calls on to the API), so the page uses whichever of
// donnecollective.com or www.donnecollective.com it was opened on, and every call stays
// same-origin.
export const SERVER_URL = apiBase(ENV.VITE_SERVER_URL.replace(/\/$/, ""));

function apiBase(configured: string): string {
  if (typeof window === "undefined") return configured;
  const bare = (host: string) => host.replace(/^www\./, "");
  try {
    if (bare(new URL(configured).hostname) === bare(window.location.hostname)) {
      return window.location.origin;
    }
  } catch {
    // Not a full URL: use it as it is.
  }
  return configured;
}

// Brand campaign photo; Vite fingerprints it so it can be cached forever.
export { default as HERO_IMAGE } from "@/assets/hero.avif";

// House care text, shown when a product doesn't set its own.
export const DEFAULT_CARE = [
  "Machine wash cold (30°C), inside out, with similar colours",
  "Do not bleach",
  "Hang to dry or tumble dry low",
  "Cool iron on the reverse; do not iron prints",
  "Do not dry clean",
].join("\n");

// Product images are either R2 keys served by the API or absolute URLs.
export function imageUrl(image: string | null | undefined): string | null {
  if (!image) return null;
  // Full URLs, and the site's own bundled files ("/assets/…", data: URLs), are used as they are.
  if (/^(https?:|data:|\/)/.test(image)) return image;
  return `${SERVER_URL}/images/${image}`;
}

// src / srcSet / sizes for a product photo, so the browser downloads a copy sized for the
// screen instead of the largest one. Photos hosted on Unsplash can be fetched at any width; our
// own uploads (R2) are already capped at upload time and come at one size.
export function responsiveImage(
  image: string | null | undefined,
  widths: number[],
  sizes: string,
): { src: string; srcSet?: string; sizes?: string } | null {
  const src = imageUrl(image);
  if (!src) return null;
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return { src };
  }
  if (url.hostname !== "images.unsplash.com") return { src };
  const at = (width: number) => {
    const copy = new URL(url);
    copy.searchParams.set("w", String(width));
    copy.searchParams.set("auto", "format");
    return copy.toString();
  };
  return {
    src: at(widths[Math.floor(widths.length / 2)] ?? widths[0] ?? 900),
    srcSet: widths.map((width) => `${at(width)} ${width}w`).join(", "),
    sizes,
  };
}

export function formatPrice(minor: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 100);
}

// Product photos are shown at most ~900px wide (1800px on sharp screens), so anything larger
// only slows the shop down.
const MAX_IMAGE_EDGE = 1800;

// Resizes a photo to MAX_IMAGE_EDGE and re-encodes it as WebP (JPEG where the browser can't
// encode WebP) before upload. Keeps the original if that is already smaller, or if the browser
// can't decode it (say, an AVIF on an older browser).
export async function optimizeImage(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const encode = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    let blob = await encode("image/webp", 0.84);
    if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg", 0.86);
    if (!blob || (blob.size >= file.size && scale === 1)) return file;

    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    const name = `${file.name.replace(/\.[^.]+$/, "") || "photo"}.${extension}`;
    return new File([blob], name, { type: blob.type });
  } catch {
    return file;
  }
}

export async function uploadProductImage(original: File): Promise<string> {
  const file = await optimizeImage(original);
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(`${SERVER_URL}/admin/images`, {
    method: "POST",
    body,
    credentials: "include",
  });
  const result = (await response.json().catch(() => ({}))) as { key?: string; error?: string };
  if (!response.ok || !result.key) throw new Error(result.error ?? "Upload failed");
  return result.key;
}
