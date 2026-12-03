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

export const SERVER_URL = ENV.VITE_SERVER_URL.replace(/\/$/, "");

// Placeholder hero image from Unsplash (free license). Swap for brand photography.
export const HERO_IMAGE =
  "https://images.unsplash.com/photo-1662532577856-e8ee8b138a8b?auto=format&fit=crop&w=2000&q=80";

// House fit and care text, shown when a product doesn't set its own.
export const DEFAULT_FIT =
  "Relaxed, boxy fit with a dropped shoulder. True to size — size down for a closer fit.";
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
  if (/^https?:\/\//.test(image)) return image;
  return `${SERVER_URL}/images/${image}`;
}

export function formatPrice(minor: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / 100);
}

export async function uploadProductImage(file: File): Promise<string> {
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
