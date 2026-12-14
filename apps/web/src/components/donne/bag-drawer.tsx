import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Minus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";

import { MAX_LINE_QUANTITY, cart, cartLineKey, parseSizes, useCart } from "@/lib/cart";
import { formatPrice, responsiveImage } from "@/lib/shop";
import { isColorSoldOut, unitsLeft } from "@/lib/stock";
import { useSwipeToClose } from "@/lib/use-swipe-to-close";
import { lockScroll } from "@/lib/scroll-lock";
import { trpc } from "@/utils/trpc";
import { useOffer } from "./offer-banner";

type Step = "bag" | "details";

export default function BagDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lines = useCart();
  const [step, setStep] = useState<Step>("bag");
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  const queryClient = useQueryClient();
  const products = useQuery(trpc.products.list.queryOptions());
  const { offer } = useOffer();
  const config = useQuery(trpc.checkout.config.queryOptions());
  const start = useMutation(trpc.checkout.start.mutationOptions());

  // Show current prices; flag pieces that have been unpublished since they were added.
  const view = useMemo(() => {
    const live = new Map(products.data?.map((p) => [p.id, p]));
    return lines.map((line) => {
      const current = live.get(line.productId);
      const sizes = current ? parseSizes(current.sizes) : [];
      const colors = current?.colors ?? [];
      const color = colors.find((c) => c.name === line.color) ?? null;
      // No colour chosen yet (added before the product had colours), or the chosen one was removed:
      // the shopper picks one here, like a size.
      const needsColor = !!current && colors.length > 0 && !color;
      const needsSize = sizes.length > 0 && (!line.size || !sizes.includes(line.size));
      // Units left for this exact colour / size; null when unlimited or not chosen yet.
      const left = current && !needsSize && !needsColor ? unitsLeft(current, line.color, line.size) : null;
      return {
        product: current,
        left,
        soldOut: left === 0,
        overStock: left !== null && left > 0 && line.quantity > left,
        sizes,
        needsSize,
        ...line,
        name: current?.name ?? line.name,
        priceMinor: current?.priceMinor ?? line.priceMinor,
        currency: current?.currency ?? line.currency,
        image: current ? (color?.image ?? current.image) : line.image,
        colors,
        needsColor,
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
  const missingColor = view.some((line) => !line.unavailable && line.needsColor);
  const soldOutLines = view.some((line) => !line.unavailable && line.soldOut);
  const overStockLines = view.some((line) => !line.unavailable && line.overStock);
  const mixedCurrencies = currencies.size > 1;
  const paymentsOff = config.data && config.data.provider === null;
  const canCheckout =
    available.length > 0 && !hasUnavailable && !missingSize &&
    !missingColor &&
    !soldOutLines &&
    !overStockLines &&
    !mixedCurrencies &&
    !paymentsOff;

  // Swipe right to close, as the drawer slid in from the right.
  useSwipeToClose(panelRef, { direction: "right", enabled: open, onClose });

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    const unlockScroll = lockScroll();
    document.addEventListener("keydown", onKey);
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      unlockScroll();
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
          color: line.color,
          quantity: line.quantity,
        })),
        customer: { name: field("name"), email: field("email"), phone: field("phone") },
        delivery: {
          addressLine1: field("addressLine1"),
          country: field("country"),
        },
      },
      {
        onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
        onError: (err) => {
          setError(err.message || "Checkout couldn't start. Please try again.");
          // Stock may have changed (someone bought the last one): refresh what the cart shows.
          void queryClient.invalidateQueries({ queryKey: trpc.products.list.queryKey() });
        },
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
            CLOSE <X className="donne-icon" aria-hidden="true" />
          </button>
        </div>

        {step === "bag" ? (
          <>
            {lines.length === 0 ? (
              <p className="bag__empty">Your cart is empty.</p>
            ) : (
              <ul className="bag__lines">
                {view.map((line) => {
                  const thumb = responsiveImage(line.image, [160, 320], "84px");
                  return (
                    <li
                      key={cartLineKey(line)}
                      className={line.unavailable ? "is-unavailable" : undefined}
                    >
                      <div className="bag__thumb">
                        {thumb ? <img {...thumb} alt="" decoding="async" /> : null}
                      </div>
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
                            {line.sizes.map((option) => {
                              const optionSoldOut =
                                !!line.product &&
                                line.size !== option &&
                                unitsLeft(line.product, line.color, option) === 0;
                              return (
                                <button
                                  key={option}
                                  type="button"
                                  role="radio"
                                  aria-checked={line.size === option}
                                  disabled={optionSoldOut}
                                  aria-label={optionSoldOut ? `${option}, sold out` : undefined}
                                  className={
                                    optionSoldOut
                                      ? "is-sold-out"
                                      : line.size === option
                                        ? "is-selected"
                                        : undefined
                                  }
                                  onClick={() => cart.setSize(line, option)}
                                >
                                  {option}
                                </button>
                              );
                            })}
                          </div>
                        ) : line.size ? (
                          <p>SIZE {line.size}</p>
                        ) : null}
                        {line.needsSize ? <p className="bag__prompt">SELECT A SIZE</p> : null}
                        {line.colors.length > 1 || line.needsColor ? (
                          <div
                            className="bag__colors"
                            role="radiogroup"
                            aria-label={`Colour for ${line.name}`}
                          >
                            {line.colors.map((option) => {
                              const optionSoldOut =
                                !!line.product &&
                                line.color !== option.name &&
                                isColorSoldOut(line.product, option.name);
                              return (
                                <button
                                  key={option.name}
                                  type="button"
                                  role="radio"
                                  aria-checked={line.color === option.name}
                                  aria-label={optionSoldOut ? `${option.name}, sold out` : option.name}
                                  title={optionSoldOut ? `${option.name} (sold out)` : option.name}
                                  disabled={optionSoldOut}
                                  className={
                                    optionSoldOut
                                      ? "is-sold-out"
                                      : line.color === option.name
                                        ? "is-selected"
                                        : undefined
                                  }
                                  onClick={() => cart.setColor(line, option.name, option.image)}
                                >
                                  <span style={{ background: option.hex }} />
                                </button>
                              );
                            })}
                            {line.color && !line.needsColor ? (
                              <span className="bag__color-name">{line.color.toUpperCase()}</span>
                            ) : null}
                          </div>
                        ) : line.color ? (
                          <p>COLOUR {line.color.toUpperCase()}</p>
                        ) : null}
                        {line.needsColor ? <p className="bag__prompt">SELECT A COLOUR</p> : null}
                        {line.unavailable ? <p>NO LONGER AVAILABLE</p> : null}
                        {!line.unavailable && line.soldOut ? (
                          <p className="bag__prompt">SOLD OUT — REMOVE TO CONTINUE</p>
                        ) : null}
                        {!line.unavailable && line.overStock ? (
                          <p className="bag__prompt">ONLY {line.left} LEFT — LOWER THE QUANTITY</p>
                        ) : null}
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
                              <Minus className="donne-icon" aria-hidden="true" />
                            </button>
                            <span aria-live="polite">{line.quantity}</span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              disabled={
                                line.quantity >= MAX_LINE_QUANTITY ||
                                line.unavailable ||
                                (line.left !== null && line.quantity >= line.left)
                              }
                              onClick={() => cart.setQuantity(line, line.quantity + 1)}
                            >
                              <Plus className="donne-icon" aria-hidden="true" />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="bag__remove"
                            aria-label={`Remove ${line.name} from cart`}
                            title="Remove"
                            onClick={() => cart.remove(line)}
                          >
                            <X aria-hidden="true" />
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
                {offer ? (
                  <p className="bag__offer-note">
                    {offer.title}: {offer.percentOff}% off is applied to your bag.
                  </p>
                ) : null}
                <div className="bag__total">
                  <span>SUBTOTAL</span>
                  <span>{mixedCurrencies ? "—" : formatPrice(total, currency)}</span>
                </div>
                {hasUnavailable ? (
                  <p className="bag__note">
                    Remove pieces that are no longer available to continue.
                  </p>
                ) : soldOutLines ? (
                  <p className="bag__note">Remove sold-out pieces to continue.</p>
                ) : overStockLines ? (
                  <p className="bag__note">Some pieces have fewer left than in your cart.</p>
                ) : missingColor ? (
                  <p className="bag__note">Choose a colour for each piece to continue.</p>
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
                  disabled={!canCheckout}
                  onClick={() => setStep("details")}
                >
                  CHECKOUT <ArrowRight className="donne-icon" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <form className="bag__form" onSubmit={onSubmit} noValidate>
            <button type="button" className="bag__back" onClick={() => setStep("bag")}>
              <ArrowLeft className="donne-icon" aria-hidden="true" />
              <span className="back-label">BACK TO CART</span>
            </button>
            <p className="bag__section">CONTACT</p>
            <div className="bag__field">
              <label htmlFor="checkout-name">Full name</label>
              <input id="checkout-name" name="name" autoComplete="name" required maxLength={120} />
            </div>
            <div className="bag__field">
              <label htmlFor="checkout-email">
                Email address <span>(optional, for your receipt)</span>
              </label>
              <input
                id="checkout-email"
                name="email"
                type="email"
                autoComplete="email"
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
                pattern="[+0-9][0-9 \(\)\-]*"
              />
            </div>
            <p className="bag__section">DELIVERY</p>
            <div className="bag__field">
              <label htmlFor="checkout-address1">Street address</label>
              <input
                id="checkout-address1"
                name="addressLine1"
                autoComplete="address-line1"
                required
                maxLength={200}
              />
            </div>
            <div className="bag__field">
              <label htmlFor="checkout-country">Country</label>
              <input
                id="checkout-country"
                name="country"
                autoComplete="country-name"
                defaultValue="Ghana"
                required
                maxLength={80}
              />
            </div>
            <p className="bag__delivery-note">
              Delivery fees are not included in your order total and are payable separately upon
              delivery. Orders are delivered within 24–48 hours.
            </p>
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
                <ArrowRight className="donne-icon" aria-hidden="true" />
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
