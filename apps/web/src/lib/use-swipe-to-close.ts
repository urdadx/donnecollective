import { useEffect, useRef, type RefObject } from "react";

export type SwipeDirection = "down" | "up" | "right";

type Options = {
  // The direction the sheet leaves the screen in.
  direction: SwipeDirection;
  onClose: () => void;
  // Only while the sheet is showing.
  enabled: boolean;
  // Only at these screen sizes (the sheet layouts are phone-only for some panels).
  media?: string;
};

const CLOSE_DISTANCE = 0.25; // of the sheet's size
const CLOSE_MAX_DISTANCE = 120; // px
const CLOSE_VELOCITY = 0.5; // px per ms
const SLOP = 6; // px of movement before a gesture is read as a swipe or a scroll

// Swipe-to-close for phone sheets, on touch. The sheet follows the finger and closes past a
// distance or on a quick flick; otherwise it springs back. It never fights scrolling: a swipe
// only takes over when whatever scrolls under the finger is already at its edge, so pulling a
// sheet down starts only from the top of its content. Elements marked data-swipe-handle (a grab
// bar, a header) always start the swipe; data-no-swipe (a zoomed photo, a slider) never do.
export function useSwipeToClose<T extends HTMLElement>(
  ref: RefObject<T | null>,
  { direction, onClose, enabled, media }: Options,
) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const sheet = ref.current;
    if (!sheet || !enabled) return;
    if (media && !window.matchMedia(media).matches) return;

    const vertical = direction !== "right";
    const sign = direction === "up" ? -1 : 1;

    let start: { x: number; y: number; t: number } | null = null;
    let state: "idle" | "deciding" | "dragging" | "ignored" = "idle";
    let offset = 0;
    let last = { pos: 0, t: 0, velocity: 0 };

    const size = () => (vertical ? sheet.offsetHeight : sheet.offsetWidth);
    const place = (px: number, animate: boolean) => {
      sheet.style.transition = animate ? "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)" : "none";
      sheet.style.transform =
        px === 0 ? "" : vertical ? `translateY(${px * sign}px)` : `translateX(${px}px)`;
    };
    const reset = () => {
      sheet.style.transition = "";
      sheet.style.transform = "";
    };

    // Can a swipe start here? Not on form fields, and not while something under the finger can
    // still scroll the other way first.
    const canStart = (target: Element) => {
      if (target.closest("[data-swipe-handle]")) return true;
      if (target.closest("input, textarea, select, [data-no-swipe], .is-zoomed")) return false;
      for (let el: Element | null = target; el && el !== sheet.parentElement; el = el.parentElement) {
        const style = getComputedStyle(el);
        if (vertical && /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
          if (direction === "down" && el.scrollTop > 0) return false;
          if (direction === "up" && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return false;
        }
        if (!vertical && /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1) {
          if (el.scrollLeft > 0) return false;
        }
        if (el === sheet) break;
      }
      return true;
    };

    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        state = "ignored";
        return;
      }
      const touch = event.touches[0]!;
      start = { x: touch.clientX, y: touch.clientY, t: event.timeStamp };
      state = canStart(event.target as Element) ? "deciding" : "ignored";
      offset = 0;
      last = { pos: 0, t: event.timeStamp, velocity: 0 };
    };

    const onMove = (event: TouchEvent) => {
      if (!start || state === "idle" || state === "ignored") return;
      if (event.touches.length !== 1) {
        if (state === "dragging") place(0, true);
        state = "ignored";
        return;
      }
      const touch = event.touches[0]!;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const along = vertical ? dy * sign : dx;
      const across = vertical ? dx : dy;

      if (state === "deciding") {
        if (Math.abs(along) < SLOP && Math.abs(across) < SLOP) {
          // Too early to tell; hold the page still if this already leans toward closing.
          if (along > 0 && Math.abs(along) >= Math.abs(across) && event.cancelable) {
            event.preventDefault();
          }
          return;
        }
        if (along > 0 && Math.abs(along) > Math.abs(across)) {
          state = "dragging";
        } else {
          state = "ignored";
          return;
        }
      }

      if (event.cancelable) event.preventDefault();
      offset = Math.max(0, along);
      const dt = Math.max(1, event.timeStamp - last.t);
      last = { pos: offset, t: event.timeStamp, velocity: (offset - last.pos) / dt };
      place(offset, false);
    };

    const onEnd = () => {
      if (state === "dragging") {
        const threshold = Math.min(CLOSE_MAX_DISTANCE, size() * CLOSE_DISTANCE);
        if (offset > threshold || last.velocity > CLOSE_VELOCITY) {
          place(size() + 40, true);
          window.setTimeout(() => {
            closeRef.current();
            // Let the sheet's own closed styles take over once it is gone.
            window.setTimeout(reset, 60);
          }, 220);
        } else {
          place(0, true);
        }
      }
      start = null;
      state = "idle";
    };

    sheet.addEventListener("touchstart", onStart, { passive: true });
    sheet.addEventListener("touchmove", onMove, { passive: false });
    sheet.addEventListener("touchend", onEnd);
    sheet.addEventListener("touchcancel", onEnd);
    return () => {
      sheet.removeEventListener("touchstart", onStart);
      sheet.removeEventListener("touchmove", onMove);
      sheet.removeEventListener("touchend", onEnd);
      sheet.removeEventListener("touchcancel", onEnd);
      reset();
    };
  }, [ref, direction, enabled, media]);
}
