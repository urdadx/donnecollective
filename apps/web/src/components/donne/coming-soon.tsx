import { useEffect, useState } from "react";

import { BRAND, BRAND_SHORT, HERO_IMAGE, SOCIAL_LINKS } from "@/lib/shop";

import { SocialIcon } from "./social-icons";
import "./donne.css";
import "./coming-soon.css";

// The shop opens at midnight on 15 December, Ghana time (GMT), the first minute of the launch
// offer (packages/api/src/offer.ts). Until then the home page is a countdown. This page needs no
// data from the server, so it shows even where the server can't be reached.
export const LAUNCH_AT = Date.UTC(2026, 11, 15);

// "?preview" on the home page shows the shop early, to check it before launch.
export function isShopOpen(now = Date.now()) {
  if (now >= LAUNCH_AT) return true;
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has("preview");
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const pad = (n: number) => String(n).padStart(2, "0");

export default function ComingSoon({ onOpen }: { onOpen: () => void }) {
  const now = useNow();
  const left = Math.max(0, LAUNCH_AT - now);

  useEffect(() => {
    if (left === 0) onOpen();
  }, [left, onOpen]);

  const total = Math.floor(left / 1000);
  const units = [
    { label: "DAYS", value: Math.floor(total / 86400) },
    { label: "HOURS", value: Math.floor((total % 86400) / 3600) },
    { label: "MINUTES", value: Math.floor((total % 3600) / 60) },
    { label: "SECONDS", value: total % 60 },
  ];

  return (
    <main className="donne soon">
      <img className="soon__photo" src={HERO_IMAGE} alt={`${BRAND} campaign look`} fetchPriority="high" />
      <div className="soon__wash" />
      <div className="soon__body">
        <p className="wordmark soon__wordmark">{BRAND_SHORT}</p>
        <h1 className="soon__title">COMING SOON</h1>
        <p className="soon__date">THE SHOP OPENS 15 DECEMBER</p>

        <ol className="soon__countdown" aria-label="Time until the shop opens">
          {units.map((unit) => (
            <li key={unit.label}>
              <span className="soon__value">{pad(unit.value)}</span>
              <span className="soon__unit">{unit.label}</span>
            </li>
          ))}
        </ol>

        <p className="soon__offer">5% OFF EVERYTHING ON LAUNCH DAY</p>

        <ul className="soon__social">
          {SOCIAL_LINKS.map((link) => (
            <li key={link.network}>
              <a href={link.href} target="_blank" rel="noreferrer" aria-label={`${link.label} ${link.handle}`}>
                <SocialIcon network={link.network} />
                <span>{link.handle}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
