import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { formatPrice } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

// The price offer running now (see packages/api/src/offer.ts), or null. The server decides; the
// page only counts down, from the time left the server reported.
export function useOffer() {
  const offer = useQuery({
    ...trpc.products.offer.queryOptions(),
    // Check again now and then, so a page left open picks up an offer that starts.
    refetchInterval: 5 * 60_000,
  });
  const [endsAt, setEndsAt] = useState<number | null>(null);
  useEffect(() => {
    setEndsAt(offer.data ? Date.now() + offer.data.msLeft : null);
  }, [offer.data, offer.dataUpdatedAt]);
  return { offer: offer.data ?? null, endsAt };
}

function useCountdown(endsAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt === null ? 0 : Math.max(0, endsAt - now);
}

const pad = (n: number) => String(n).padStart(2, "0");

function formatLeft(ms: number) {
  const total = Math.floor(ms / 1000);
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

// A scrolling bar above the header while an offer runs, with a countdown to its end. When the
// countdown reaches zero it disappears and prices go back to normal.
export function OfferBanner() {
  const queryClient = useQueryClient();
  const { offer, endsAt } = useOffer();
  const left = useCountdown(endsAt);
  const over = offer !== null && endsAt !== null && left === 0;

  useEffect(() => {
    if (!over) return;
    void queryClient.invalidateQueries({ queryKey: trpc.products.offer.queryKey() });
    void queryClient.invalidateQueries({ queryKey: trpc.products.list.queryKey() });
  }, [over, queryClient]);

  // Pushes the header down by the bar's height (see .donne.has-offer in offer.css).
  const showing = offer !== null && endsAt !== null && !over;
  useEffect(() => {
    document.documentElement.classList.toggle("has-offer", showing);
    return () => document.documentElement.classList.remove("has-offer");
  }, [showing]);

  if (!showing) return null;

  const phrase = `${offer.title} · ${offer.percentOff}% OFF EVERYTHING · TODAY ONLY`;
  const group = (hidden: boolean) => (
    <div className="offer-bar__group" aria-hidden={hidden || undefined}>
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i}>
          {phrase}
          <i aria-hidden="true">✦</i>
        </span>
      ))}
    </div>
  );

  return (
    <div className="offer-bar" role="region" aria-label={`${offer.title}: ${offer.percentOff}% off today`}>
      <div className="offer-bar__marquee">
        <div className="offer-bar__track">
          {group(false)}
          {group(true)}
        </div>
      </div>
      <p className="offer-bar__countdown">
        <span>ENDS IN</span>
        <time aria-live="off">{formatLeft(left)}</time>
      </p>
    </div>
  );
}

// A product's price; during an offer, the regular price struck through beside the offer price.
export function PriceTag({
  priceMinor,
  regularPriceMinor,
  currency,
}: {
  priceMinor: number;
  regularPriceMinor?: number;
  currency: string;
}) {
  if (regularPriceMinor === undefined || regularPriceMinor <= priceMinor) {
    return <>{formatPrice(priceMinor, currency)}</>;
  }
  return (
    <span className="price-offer">
      <s aria-label={`Was ${formatPrice(regularPriceMinor, currency)}`}>
        {formatPrice(regularPriceMinor, currency)}
      </s>{" "}
      <strong>{formatPrice(priceMinor, currency)}</strong>
    </span>
  );
}
