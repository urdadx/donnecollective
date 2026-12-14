import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type { FormEvent } from "react";

import { CheckoutLayout } from "@/components/donne/checkout-layout";
import { trpc } from "@/utils/trpc";

// Private page for trying a real Paystack payment with a GHS 0.10 hidden test item. Not linked
// from anywhere in the shop; remove it (and the live-test-item product) once live payments are
// confirmed.
const LIVE_TEST_PRODUCT_ID = "live-test-item";

export const Route = createFileRoute("/live-test")({
  component: LiveTestPage,
  head: () => ({
    meta: [{ title: "Payment test — DONNÉ COLLECTIVE" }, { name: "robots", content: "noindex" }],
  }),
});

function LiveTestPage() {
  const start = useMutation(trpc.checkout.start.mutationOptions());

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    start.mutate(
      {
        items: [{ productId: LIVE_TEST_PRODUCT_ID, size: null, color: null, quantity: 1 }],
        customer: {
          name: String(form.get("name") ?? ""),
          email: String(form.get("email") ?? ""),
          phone: String(form.get("phone") ?? ""),
        },
        delivery: { addressLine1: "Payment test, nothing to deliver", country: "Ghana" },
      },
      { onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl) },
    );
  };

  return (
    <CheckoutLayout>
      <span className="checkout-page__eyebrow">PAYMENT TEST</span>
      <h1>Live payment test</h1>
      <div className="checkout-page__test-banner" role="note">
        This is a REAL payment of GHS 0.10 through Paystack, for checking that live payments reach
        the shop. Nothing is delivered.
      </div>
      <form onSubmit={onSubmit}>
        <div className="bag__field">
          <label htmlFor="live-test-name">Full name</label>
          <input id="live-test-name" name="name" required maxLength={120} />
        </div>
        <div className="bag__field">
          <label htmlFor="live-test-email">Email address (optional, for your receipt)</label>
          <input id="live-test-email" name="email" type="email" maxLength={254} />
        </div>
        <div className="bag__field">
          <label htmlFor="live-test-phone">Phone number</label>
          <input
            id="live-test-phone"
            name="phone"
            type="tel"
            required
            minLength={7}
            maxLength={30}
          />
        </div>
        <div className="checkout-page__actions">
          <button type="submit" className="checkout-page__button" disabled={start.isPending}>
            {start.isPending ? "OPENING PAYSTACK…" : "PAY GHS 0.10"}
          </button>
        </div>
        {start.isError ? <p className="bag__error">{start.error.message}</p> : null}
      </form>
    </CheckoutLayout>
  );
}
