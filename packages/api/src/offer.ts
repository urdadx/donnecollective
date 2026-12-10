// Store-wide price offers. One at a time; to run another, change LAUNCH_OFFER (or add to OFFERS).
//
// Prices in the admin stay the regular prices: while an offer runs, the shop shows and charges
// the offer price automatically, and goes back to the regular price when it ends. So don't also
// lower prices by hand in the admin for an offer day, or the discount is applied twice.

export type Offer = {
  title: string;
  percentOff: number;
  // Milliseconds since the epoch; the offer runs from startsAt up to (not including) endsAt.
  startsAt: number;
  endsAt: number;
};

// 15 December, all day in Ghana (GMT, no daylight saving), ending at midnight.
export const LAUNCH_OFFER: Offer = {
  title: "DONNÉ LAUNCH OFFER",
  percentOff: 5,
  startsAt: Date.UTC(2026, 11, 15),
  endsAt: Date.UTC(2026, 11, 16),
};

const OFFERS: Offer[] = [LAUNCH_OFFER];

export function activeOffer(now: number): Offer | null {
  return OFFERS.find((offer) => now >= offer.startsAt && now < offer.endsAt) ?? null;
}

// Offer prices are rounded down to a whole GHS 5, so 5% off GHS 380 is GHS 360 (not 361).
const ROUND_TO_MINOR = 500;

export function offerPriceMinor(priceMinor: number, offer: Offer | null): number {
  if (!offer) return priceMinor;
  const discounted = (priceMinor * (100 - offer.percentOff)) / 100;
  const rounded = Math.floor(discounted / ROUND_TO_MINOR) * ROUND_TO_MINOR;
  // Never round a cheap item down to nothing.
  return rounded > 0 ? rounded : Math.floor(discounted);
}
