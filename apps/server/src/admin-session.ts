import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

import type { AppEnv, Bindings } from "./types";

// Admin access is a single shared password (ADMIN_PASSWORD). A correct password gets a signed,
// expiring cookie; there are no accounts.
const COOKIE = "donne_admin";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const encoder = new TextEncoder();

// Signing with the password as part of the key means changing ADMIN_PASSWORD signs everyone out.
const signingKey = (env: Bindings) => `${env.ADMIN_SESSION_SECRET}:${env.ADMIN_PASSWORD}`;

async function hmac(key: string, data: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
}

const toHex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

// Compares HMACs of both values so the comparison takes the same time whatever the input length.
async function constantTimeEqual(secret: string, a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([hmac(secret, a), hmac(secret, b)]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

// Both settings are required; without a signing secret the cookie couldn't be trusted.
export const isAdminPasswordConfigured = (env: Bindings) =>
  !!env.ADMIN_PASSWORD?.trim() && (env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32;

export function passwordMatches(env: Bindings, input: string): Promise<boolean> {
  return constantTimeEqual(env.ADMIN_SESSION_SECRET, input, env.ADMIN_PASSWORD.trim());
}

export async function startAdminSession(c: Context<AppEnv>) {
  const expires = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const signature = toHex(await hmac(signingKey(c.env), String(expires)));
  setCookie(c, COOKIE, `${expires}.${signature}`, {
    path: "/",
    httpOnly: true,
    // The storefront and API are on different origins, so the cookie must be cross-site.
    secure: true,
    sameSite: "None",
    maxAge: MAX_AGE_SECONDS,
  });
}

export function endAdminSession(c: Context<AppEnv>) {
  deleteCookie(c, COOKIE, { path: "/", secure: true, sameSite: "None" });
}

export async function isAdminRequest(c: Context<AppEnv>): Promise<boolean> {
  if (!isAdminPasswordConfigured(c.env)) return false;
  const value = getCookie(c, COOKIE);
  if (!value) return false;

  const [expires, signature] = value.split(".");
  if (!expires || !signature || Number(expires) * 1000 < Date.now()) return false;

  const expected = toHex(await hmac(signingKey(c.env), expires));
  return constantTimeEqual(c.env.ADMIN_SESSION_SECRET, signature, expected);
}
