import { useMutation } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { CheckoutLayout, referenceFromSearch } from "@/components/donne/checkout-layout";
import Confetti from "@/components/donne/confetti";
import { cart } from "@/lib/cart";
import { formatPrice } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

// Return page for both Paystack (callback_url) and the local test payment.
export const Route = createFileRoute("/checkout/complete")({
  validateSearch: referenceFromSearch,
  component: CheckoutCompletePage,
  head: () => ({ meta: [{ title: "Your order — DONNÉ COLLECTIVE" }] }),
});

const COPY = {
  paid: {
    title: "Thank you.",
    lead: "Your payment was received and your order is confirmed. The DONNÉ COLLECTIVE team will be in touch about delivery.",
  },
  fulfilled: {
    title: "Thank you.",
    lead: "Your order is confirmed and on its way.",
  },
  pending: {
    title: "Almost there.",
    lead: "We're waiting for confirmation of your payment. This page will update shortly; you can also refresh it.",
  },
  failed: {
    title: "Payment failed.",
    lead: "Your payment didn't go through and you have not been charged. Your cart is saved, so you can try again.",
  },
  cancelled: {
    title: "Order cancelled.",
    lead: "This order has been cancelled. Get in touch if you have any questions.",
  },
} as const;

function CheckoutCompletePage() {
  const { reference } = Route.useSearch();
  const order = useMutation(trpc.checkout.confirm.mutationOptions());
  const status = order.data?.status;

  useEffect(() => {
    if (reference) order.mutate({ reference });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  // A webhook may settle the payment a moment after the shopper returns; check again a few times.
  useEffect(() => {
    if (status !== "pending") return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts > 10) window.clearInterval(timer);
      else order.mutate({ reference });
    }, 3000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, reference]);

  useEffect(() => {
    if (status === "paid" || status === "fulfilled") cart.clear();
  }, [status]);

  // Celebrate a successful payment once per order, not on every reload of this page.
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (status !== "paid" || !reference) return;
    const key = `donne.celebrated.${reference}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Storage unavailable: still celebrate.
    }
    setCelebrate(true);
  }, [status, reference]);

  const data = order.data;
  const copy = data ? COPY[data.status] : null;
  const failed = data?.status === "failed";

  return (
    <CheckoutLayout>
      {celebrate ? <Confetti /> : null}
      <span className="checkout-page__eyebrow">YOUR ORDER</span>
      {!reference ? (
        <>
          <h1>Order not found.</h1>
          <p className="checkout-page__lead">This link is missing its order reference.</p>
        </>
      ) : order.isError && !data ? (
        <>
          <h1>Order not found.</h1>
          <p className="checkout-page__lead">{order.error.message}</p>
        </>
      ) : !data || !copy ? (
        <p className="checkout-page__lead">Checking your payment…</p>
      ) : (
        <>
          <h1>{copy.title}</h1>
          <p className="checkout-page__lead">{copy.lead}</p>
          <ul className="checkout-page__summary">
            {data.items.map((item, i) => (
              <li key={i}>
                <span>
                  {item.quantity}× {item.name.toUpperCase()}
                  {[item.color?.toUpperCase(), item.size].filter(Boolean).length
                    ? ` — ${[item.color?.toUpperCase(), item.size].filter(Boolean).join(" / ")}`
                    : ""}
                </span>
                <span>{formatPrice(item.priceMinor * item.quantity, data.currency)}</span>
              </li>
            ))}
            <li className="is-total">
              <span>{failed ? "TOTAL (NOT CHARGED)" : "TOTAL"}</span>
              <span>{formatPrice(data.amountMinor, data.currency)}</span>
            </li>
          </ul>
          <span className="checkout-page__ref">REFERENCE {data.reference}</span>
        </>
      )}
      <Link className="checkout-page__button" to="/">
        {failed ? "RETURN TO SHOP" : "CONTINUE SHOPPING"}
      </Link>
    </CheckoutLayout>
  );
}
