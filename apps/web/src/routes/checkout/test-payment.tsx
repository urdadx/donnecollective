import { useMutation } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { CheckoutLayout, referenceFromSearch } from "@/components/donne/checkout-layout";
import { formatPrice } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

// Local test stand-in for the Paystack payment page. Only works while the server runs with
// PAYMENT_MODE=mock and no Paystack key; otherwise the API refuses to record an outcome.
export const Route = createFileRoute("/checkout/test-payment")({
  validateSearch: referenceFromSearch,
  component: TestPaymentPage,
  head: () => ({ meta: [{ title: "Test payment — DONNÉ COLLECTIVE" }] }),
});

function TestPaymentPage() {
  const { reference } = Route.useSearch();
  const navigate = useNavigate();
  const order = useMutation(trpc.checkout.confirm.mutationOptions());
  const complete = useMutation(trpc.checkout.mockComplete.mutationOptions());

  useEffect(() => {
    if (reference) order.mutate({ reference });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  const settle = (outcome: "paid" | "failed") =>
    complete.mutate(
      { reference, outcome },
      { onSuccess: () => navigate({ to: "/checkout/complete", search: { reference } }) },
    );

  const data = order.data;

  return (
    <CheckoutLayout>
      <span className="checkout-page__eyebrow">PAYMENT</span>
      <h1>Test payment</h1>
      <div className="checkout-page__test-banner" role="note">
        THIS IS A TEST. No card is charged and no money moves. Real checkout uses Paystack once a
        Paystack key is configured.
      </div>
      {!reference ? (
        <p className="checkout-page__lead">This payment link is missing its order reference.</p>
      ) : order.isError ? (
        <p className="checkout-page__lead">{order.error.message}</p>
      ) : !data ? (
        <p className="checkout-page__lead">Loading your order…</p>
      ) : data.status !== "pending" ? (
        <p className="checkout-page__lead">
          This order has already been settled.{" "}
          <Link to="/checkout/complete" search={{ reference }}>
            View the order
          </Link>
          .
        </p>
      ) : (
        <>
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
              <span>TOTAL</span>
              <span>{formatPrice(data.amountMinor, data.currency)}</span>
            </li>
          </ul>
          <div className="checkout-page__actions">
            <button
              type="button"
              className="checkout-page__button"
              disabled={complete.isPending}
              onClick={() => settle("paid")}
            >
              PAY (TEST)
            </button>
            <button
              type="button"
              className="checkout-page__button checkout-page__button--ghost"
              disabled={complete.isPending}
              onClick={() => settle("failed")}
            >
              FAIL (TEST)
            </button>
          </div>
          {complete.isError ? <p className="bag__error">{complete.error.message}</p> : null}
          <span className="checkout-page__ref">REFERENCE {reference}</span>
        </>
      )}
    </CheckoutLayout>
  );
}
