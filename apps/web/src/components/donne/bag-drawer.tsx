import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { MAX_LINE_QUANTITY, cart, cartLineKey, parseSizes, useCart } from "@/lib/cart";
import { formatPrice, imageUrl } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

type Step = "bag" | "details";

export default function BagDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lines = useCart();
  const [step, setStep] = useState<Step>("bag");
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  const products = useQuery(trpc.products.list.queryOptions());
  const config = useQuery(trpc.checkout.config.queryOptions());
  const start = useMutation(trpc.checkout.start.mutationOptions());

  // Show current prices; flag pieces that have been unpublished since they were added.
  const view = useMemo(() => {
    const live = new Map(products.data?.map((p) => [p.id, p]));
    return lines.map((line) => {
      const current = live.get(line.productId);
      const sizes = current ? parseSizes(current.sizes) : [];
      return {
        sizes,
        needsSize: sizes.length > 0 && (!line.size || !sizes.includes(line.size)),
        ...line,
        name: current?.name ?? line.name,
        priceMinor: current?.priceMinor ?? line.priceMinor,
        currency: current?.currency ?? line.currency,
        image: current ? current.image : line.image,
        unavailable: !!products.data && !current,
      };
    });
  }, [lines, products.data]);

  const available = view.filter((line) => !line.unavailable);
  const currencies = new Set(available.map((line) => line.currency));
  const currency = available[0]?.currency ?? "GHS";
  const total = available.reduce((sum, line) => sum + line.priceMinor * line.quantity, 0);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const hasUnavailable = view.some((line) => line.unavailable);
  const missingSize = view.some((line) => !line.unavailable && line.needsSize);
  const mixedCurrencies = currencies.size > 1;
  const paymentsOff = config.data && config.data.provider === null;
  // A missing size doesn't disable checkout: clicking explains what's needed instead.
  const checkoutBlocked =
    available.length === 0 || hasUnavailable || mixedCurrencies || !!paymentsOff;
  const canCheckout = !checkoutBlocked && !missingSize;

  const goToCheckout = () => {
    if (missingSize) {
      const names = view
        .filter((line) => !line.unavailable && line.needsSize)
        .map((line) => line.name);
      toast.error("Please select a size", {
        description: `Choose a size for ${names.join(", ")} before checking out.`,
      });
      const firstOption = panelRef.current?.querySelector<HTMLButtonElement>(
        "[data-needs-size] .bag__sizes button",
      );
      firstOption?.scrollIntoView({ block: "center", behavior: "smooth" });
      firstOption?.focus({ preventScroll: true });
      return;
    }
    setStep("details");
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setStep("bag");
      setError("");
    }
  }, [open]);

  useEffect(() => {
    if (lines.length === 0) setStep("bag");
  }, [lines.length]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    setError("");
    start.mutate(
      {
        items: lines.map((line) => ({
          productId: line.productId,
          size: line.size,
          quantity: line.quantity,
        })),
        customer: { name: field("name"), email: field("email"), phone: field("phone") },
      },
      {
        onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
        onError: (err) => setError(err.message || "Checkout couldn't start. Please try again."),
      },
    );
  };

  return (
    <div className={`bag${open ? " is-open" : ""}`} inert={!open}>
      <button
        className="bag__scrim"
        type="button"
        tabIndex={-1}
        aria-label="Close cart"
        onClick={onClose}
      />
      <div
        className="bag__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bag-title"
        tabIndex={-1}
        ref={panelRef}
      >
        <div className="bag__head">
          <h2 id="bag-title">{step === "bag" ? `CART (${count})` : "YOUR DETAILS"}</h2>
          <button className="bag__close" type="button" onClick={onClose}>
            CLOSE <span aria-hidden="true">×</span>
          </button>
        </div>

        {step === "bag" ? (
          <>
            {lines.length === 0 ? (
              <p className="bag__empty">Your cart is empty.</p>
            ) : (
              <ul className="bag__lines">
                {view.map((line) => {
                  const src = imageUrl(line.image);
                  return (
                    <li
                      key={cartLineKey(line)}
                      className={line.unavailable ? "is-unavailable" : undefined}
                      data-needs-size={line.needsSize && !line.unavailable ? "" : undefined}
                    >
                      <div className="bag__thumb">{src ? <img src={src} alt="" /> : null}</div>
                      <div className="bag__line">
                        <div className="bag__line-top">
                          <h3>{line.name.toUpperCase()}</h3>
                          <span>{formatPrice(line.priceMinor * line.quantity, line.currency)}</span>
                        </div>
                        {line.sizes.length > 1 ? (
                          <div
                            className="bag__sizes"
                            role="radiogroup"
                            aria-label={`Size for ${line.name}`}
                          >
                            {line.sizes.map((option) => (
                              <button
                                key={option}
                                type="button"
                                role="radio"
                                aria-checked={line.size === option}
                                className={line.size === option ? "is-selected" : undefined}
                                onClick={() => cart.setSize(line, option)}
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                        ) : line.size ? (
                          <p>SIZE {line.size}</p>
                        ) : null}
                        {line.needsSize ? <p className="bag__prompt">SELECT A SIZE</p> : null}
                        {line.unavailable ? <p>NO LONGER AVAILABLE</p> : null}
                        <div className="bag__line-actions">
                          <div
                            className="bag__qty"
                            role="group"
                            aria-label={`Quantity of ${line.name}`}
                          >
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => cart.setQuantity(line, line.quantity - 1)}
                            >
                              −
                            </button>
                            <span aria-live="polite">{line.quantity}</span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              disabled={line.quantity >= MAX_LINE_QUANTITY || line.unavailable}
                              onClick={() => cart.setQuantity(line, line.quantity + 1)}
                            >
                              +
                            </button>
                          </div>
                          <button
                            type="button"
                            className="bag__remove"
                            onClick={() => cart.remove(line)}
                          >
                            REMOVE
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {lines.length > 0 ? (
              <div className="bag__foot">
                <div className="bag__total">
                  <span>SUBTOTAL</span>
                  <span>{mixedCurrencies ? "—" : formatPrice(total, currency)}</span>
                </div>
                {hasUnavailable ? (
                  <p className="bag__note">
                    Remove pieces that are no longer available to continue.
                  </p>
                ) : missingSize ? (
                  <p className="bag__note">Choose a size for each piece to continue.</p>
                ) : mixedCurrencies ? (
                  <p className="bag__note">
                    Your cart mixes currencies. Check out one currency at a time.
                  </p>
                ) : paymentsOff ? (
                  <p className="bag__note">
                    Checkout is unavailable: payments are not configured yet.
                  </p>
                ) : null}
                <button
                  type="button"
                  className="bag__primary"
                  disabled={checkoutBlocked}
                  onClick={goToCheckout}
                >
                  CHECKOUT <span aria-hidden="true">→</span>
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <form className="bag__form" onSubmit={onSubmit} noValidate>
            <button type="button" className="bag__back" onClick={() => setStep("bag")}>
              ← BACK TO CART
            </button>
            <div className="bag__field">
              <label htmlFor="checkout-name">Full name</label>
              <input id="checkout-name" name="name" autoComplete="name" required maxLength={120} />
            </div>
            <div className="bag__field">
              <label htmlFor="checkout-email">Email address</label>
              <input
                id="checkout-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
              />
            </div>
            <div className="bag__field">
              <label htmlFor="checkout-phone">Phone number</label>
              <input
                id="checkout-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                minLength={7}
                maxLength={30}
                pattern="[+0-9][0-9 ()\-]*"
              />
            </div>
            <div className="bag__foot">
              <div className="bag__total">
                <span>TOTAL</span>
                <span>{formatPrice(total, currency)}</span>
              </div>
              {config.data?.provider === "mock" ? (
                <p className="bag__note bag__note--test">
                  TEST MODE — no real payment will be taken.
                </p>
              ) : (
                <p className="bag__note">You'll be taken to Paystack to pay securely.</p>
              )}
              <button
                type="submit"
                className="bag__primary"
                disabled={start.isPending || !canCheckout}
              >
                {start.isPending ? "STARTING PAYMENT…" : `PAY ${formatPrice(total, currency)}`}{" "}
                <span aria-hidden="true">→</span>
              </button>
              <p className="bag__error" role="alert">
                {error}
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
