import { Link } from "@tanstack/react-router";

import { CheckoutLayout } from "./checkout-layout";

// Shown for any address the site doesn't have.
export default function NotFound() {
  return (
    <CheckoutLayout>
      <title>Page not found — DONNÉ COLLECTIVE</title>
      <span className="checkout-page__eyebrow">404</span>
      <h1>Page not found</h1>
      <p className="checkout-page__lead">
        This page doesn&rsquo;t exist or has moved. Everything in the collection is on the home
        page.
      </p>
      <Link to="/" className="checkout-page__button checkout-page__button--link">
        BACK TO THE SHOP
      </Link>
    </CheckoutLayout>
  );
}
