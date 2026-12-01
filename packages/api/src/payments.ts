// Payment providers for checkout.
//
// Paystack is used whenever PAYSTACK_SECRET_KEY is set. Without it, the mock provider is used ONLY
// when PAYMENT_MODE=mock is set explicitly (local development, via .dev.vars). With neither, there
// is no provider and checkout fails closed — a deployed Worker can never fall back to the mock.

export type PaymentProviderName = "paystack" | "mock";

export type InitializePaymentInput = {
  reference: string;
  email: string;
  amountMinor: number;
  currency: string;
  // Where the shopper returns after paying (Paystack appends ?trxref=…&reference=…).
  callbackUrl: string;
  metadata?: Record<string, unknown>;
};

export type VerifiedPayment = {
  status: "success" | "failed" | "pending";
  amountMinor: number | null;
  currency: string | null;
};

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  initialize(input: InitializePaymentInput): Promise<{ redirectUrl: string }>;
  verify(reference: string): Promise<VerifiedPayment>;
}

export type PaymentEnv = {
  PAYSTACK_SECRET_KEY?: string;
  PAYMENT_MODE?: string;
};

export function getPaymentProvider(env: PaymentEnv, storefrontUrl: string): PaymentProvider | null {
  const secret = env.PAYSTACK_SECRET_KEY?.trim();
  if (secret) return new PaystackProvider(secret);
  if (env.PAYMENT_MODE?.trim() === "mock") return new MockProvider(storefrontUrl);
  return null;
}

const PAYSTACK_API = "https://api.paystack.co";

type PaystackResponse<T> = { status: boolean; message: string; data?: T };

export class PaystackProvider implements PaymentProvider {
  readonly name = "paystack";

  constructor(private readonly secretKey: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${PAYSTACK_API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
    const body = (await response.json().catch(() => null)) as PaystackResponse<T> | null;
    if (!response.ok || !body?.status || !body.data) {
      throw new Error(`Paystack ${path} failed: ${response.status} ${body?.message ?? ""}`.trim());
    }
    return body.data;
  }

  async initialize(input: InitializePaymentInput) {
    const data = await this.request<{ authorization_url: string }>("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: input.email,
        amount: input.amountMinor,
        currency: input.currency,
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: input.metadata,
      }),
    });
    return { redirectUrl: data.authorization_url };
  }

  async verify(reference: string): Promise<VerifiedPayment> {
    const data = await this.request<{ status: string; amount: number; currency: string }>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );
    const status =
      data.status === "success"
        ? "success"
        : data.status === "failed" || data.status === "reversed"
          ? "failed"
          : "pending"; // abandoned, ongoing, processing, queued…
    return { status, amountMinor: data.amount, currency: data.currency };
  }
}

// Local-only stand-in for Paystack: sends the shopper to the storefront's test payment page, where
// they choose Pay or Fail. The outcome is recorded by `checkout.mockComplete`, which only works
// while this provider is active.
export class MockProvider implements PaymentProvider {
  readonly name = "mock";

  constructor(private readonly storefrontUrl: string) {}

  async initialize(input: InitializePaymentInput) {
    const url = new URL("/checkout/test-payment", this.storefrontUrl);
    url.searchParams.set("reference", input.reference);
    return { redirectUrl: url.toString() };
  }

  // The mock has no external state to check; the test payment page records the outcome directly.
  async verify(): Promise<VerifiedPayment> {
    return { status: "pending", amountMinor: null, currency: null };
  }
}

// Paystack signs webhook bodies with HMAC-SHA512 using the secret key, hex-encoded in the
// `x-paystack-signature` header. Compares in constant time.
export async function verifyPaystackSignature(
  rawBody: string,
  signature: string | null | undefined,
  secretKey: string,
): Promise<boolean> {
  if (!signature || !secretKey) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(rawBody)));
  const expected = Array.from(mac, (byte) => byte.toString(16).padStart(2, "0")).join("");

  const given = signature.trim().toLowerCase();
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
