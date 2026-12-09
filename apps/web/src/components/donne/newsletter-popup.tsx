import { ArrowRight, X } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { BRAND_SHORT, HERO_IMAGE, responsiveImage } from "@/lib/shop";
import { useSwipeToClose } from "@/lib/use-swipe-to-close";
import { trpc } from "@/utils/trpc";

const STORAGE_KEY = "donne.newsletter.v1";
// After closing it, a visitor doesn't see the pop-up again for this long. Joining hides it for good.
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
const SHOW_AFTER_MS = 8000;
const SHOW_AFTER_SCROLL = 0.4;

type Stored = { state: "joined" } | { state: "dismissed"; at: number };

function readStored(): Stored | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

function writeStored(value: Stored) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage blocked: the pop-up may show again next visit, which is acceptable.
  }
}

function shouldOffer() {
  const stored = readStored();
  if (!stored) return true;
  if (stored.state === "joined") return false;
  return Date.now() - stored.at > SNOOZE_MS;
}

// "BE THE FIRST TO KNOW" mailing-list pop-up. Appears once per visit, a few seconds in (or after
// some scrolling), never over the cart, menu or product viewer.
export default function NewsletterPopup({ paused }: { paused: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [due, setDue] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");
  const shown = useRef(false);
  const [open, setOpen] = useState(false);
  // On phones the pop-up is a bottom card: swipe it down to close.
  useSwipeToClose(dialogRef, {
    direction: "down",
    enabled: open,
    media: "(max-width: 700px)",
    onClose: () => dialogRef.current?.close(),
  });
  const subscribe = useMutation(trpc.newsletter.subscribe.mutationOptions());

  useEffect(() => {
    if (!shouldOffer()) return;
    const timer = window.setTimeout(() => setDue(true), SHOW_AFTER_MS);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max > SHOW_AFTER_SCROLL) setDue(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!due || paused || shown.current || !dialog) return;
    // Give the cart or viewer a moment to finish closing.
    const timer = window.setTimeout(() => {
      shown.current = true;
      dialog.showModal();
      setOpen(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [due, paused]);

  const onClose = () => {
    setOpen(false);
    if (!joined) writeStored({ state: "dismissed", at: Date.now() });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    setError("");
    subscribe.mutate(
      { email: String(data.get("email") ?? "").trim(), website: String(data.get("website") ?? "") },
      {
        onSuccess: () => {
          setJoined(true);
          writeStored({ state: "joined" });
        },
        onError: () => setError("That didn't go through. Please check your email and try again."),
      },
    );
  };

  return (
    <dialog
      ref={dialogRef}
      className="newsletter"
      aria-labelledby="newsletter-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
    >
      <div className="newsletter__inner">
        <div className="newsletter__media" aria-hidden="true">
          <img
            {...responsiveImage(HERO_IMAGE, [600, 900, 1200], "(max-width: 700px) 100vw, 420px")}
            alt=""
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="newsletter__body">
          <button
            type="button"
            className="newsletter__close"
            aria-label="Close"
            onClick={() => dialogRef.current?.close()}
          >
            <X className="donne-icon" aria-hidden="true" />
          </button>
          {joined ? (
            <div className="newsletter__done" role="status">
              <h2 id="newsletter-title">YOU'RE ON THE LIST.</h2>
              <p>Welcome in. Keep an eye on your inbox — you'll hear about the next drop first.</p>
              <button
                type="button"
                className="newsletter__submit"
                onClick={() => dialogRef.current?.close()}
              >
                KEEP SHOPPING <ArrowRight className="donne-icon" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <h2 id="newsletter-title">BE THE FIRST TO KNOW.</h2>
              <p>
                Get early access to new collections, exclusive updates and everything happening at{" "}
                {BRAND_SHORT}.
              </p>
              <form onSubmit={onSubmit} noValidate>
                <label className="sr-only" htmlFor="newsletter-email">
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="YOUR EMAIL ADDRESS"
                  required
                  maxLength={254}
                />
                <input
                  className="contact__trap"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                />
                <button type="submit" className="newsletter__submit" disabled={subscribe.isPending}>
                  {subscribe.isPending ? "JOINING…" : "JOIN THE LIST"} <ArrowRight className="donne-icon" aria-hidden="true" />
                </button>
                <p className="newsletter__error" role="alert">
                  {error}
                </p>
              </form>
              <button
                type="button"
                className="newsletter__later"
                onClick={() => dialogRef.current?.close()}
              >
                No thanks
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
