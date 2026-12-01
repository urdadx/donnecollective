import { describe, expect, test } from "bun:test";

import {
  MockProvider,
  PaystackProvider,
  getPaymentProvider,
  verifyPaystackSignature,
} from "./payments";

// RFC 4231 test case 2: key "Jefe", data "what do ya want for nothing?", HMAC-SHA-512.
const RFC4231_KEY = "Jefe";
const RFC4231_DATA = "what do ya want for nothing?";
const RFC4231_SHA512 =
  "164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea250554" +
  "9758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737";

describe("verifyPaystackSignature", () => {
  test("accepts the RFC 4231 HMAC-SHA512 vector", async () => {
    expect(await verifyPaystackSignature(RFC4231_DATA, RFC4231_SHA512, RFC4231_KEY)).toBe(true);
    expect(
      await verifyPaystackSignature(RFC4231_DATA, RFC4231_SHA512.toUpperCase(), RFC4231_KEY),
    ).toBe(true);
  });

  test("rejects a tampered body, wrong key, or bad signature", async () => {
    expect(await verifyPaystackSignature(`${RFC4231_DATA} `, RFC4231_SHA512, RFC4231_KEY)).toBe(
      false,
    );
    expect(await verifyPaystackSignature(RFC4231_DATA, RFC4231_SHA512, "jefe")).toBe(false);
    expect(
      await verifyPaystackSignature(RFC4231_DATA, RFC4231_SHA512.slice(0, -2), RFC4231_KEY),
    ).toBe(false);
    expect(await verifyPaystackSignature(RFC4231_DATA, null, RFC4231_KEY)).toBe(false);
    expect(await verifyPaystackSignature(RFC4231_DATA, RFC4231_SHA512, "")).toBe(false);
  });
});

describe("getPaymentProvider", () => {
  const store = "http://localhost:3001";
  test("fails closed with no configuration", () => {
    expect(getPaymentProvider({}, store)).toBeNull();
    expect(getPaymentProvider({ PAYSTACK_SECRET_KEY: "  ", PAYMENT_MODE: "" }, store)).toBeNull();
    expect(getPaymentProvider({ PAYMENT_MODE: "live" }, store)).toBeNull();
  });
  test("uses the mock only when PAYMENT_MODE=mock", () => {
    expect(getPaymentProvider({ PAYMENT_MODE: "mock" }, store)).toBeInstanceOf(MockProvider);
  });
  test("prefers Paystack whenever a key is set", () => {
    expect(
      getPaymentProvider({ PAYSTACK_SECRET_KEY: "sk_test_x", PAYMENT_MODE: "mock" }, store),
    ).toBeInstanceOf(PaystackProvider);
  });
});
