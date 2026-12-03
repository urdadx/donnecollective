import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import "./donne.css";

// Minimal DONNÉ chrome for the payment and order result pages.
export function CheckoutLayout({ children }: { children: ReactNode }) {
  return (
    <div className="donne checkout-page">
      <header className="checkout-page__header">
        <Link className="wordmark" to="/" aria-label="DONNÉ COLLECTIVE home">
          DONNÉ
        </Link>
      </header>
      <main className="checkout-page__main">{children}</main>
    </div>
  );
}

export function referenceFromSearch(search: Record<string, unknown>): { reference: string } {
  // Paystack appends ?trxref=…&reference=… to the callback URL.
  const value = search.reference ?? search.trxref;
  return { reference: typeof value === "string" ? value.slice(0, 64) : "" };
}
