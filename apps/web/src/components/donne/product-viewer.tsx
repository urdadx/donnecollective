import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";

import type { StoreProduct } from "@/lib/cart";
import { formatPrice, imageUrl } from "@/lib/shop";
import { sizeGuideFor } from "@/lib/size-guides";

import SizeGuidePanel from "./size-guide";
import "./product-viewer.css";

function RulerIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="viewer__guide-icon">
      <path d="M3 15.5 15.5 3 21 8.5 8.5 21z" />
      <path d="m7 12 1.6 1.6M9.5 9.5l2.4 2.4M12 7l1.6 1.6M14.5 4.5l2.4 2.4" />
    </svg>
  );
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;

type View = { scale: number; x: number; y: number };
const RESET: View = { scale: 1, x: 0, y: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// On phones the viewer is a bottom sheet that can be swiped down from its top bar to close.
const SHEET_QUERY = "(max-width: 700px)";
const SWIPE_CLOSE_DISTANCE = 110;
const SWIPE_CLOSE_VELOCITY = 0.6; // px per ms

// Product image viewer: wheel / pinch / double-click / buttons to zoom, drag to move around.
export default function ProductViewer({
  product,
  onClose,
  onAddToCart,
}: {
  product: StoreProduct | null;
  onClose: () => void;
  onAddToCart: (product: StoreProduct, color: string | null) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [view, setView] = useState<View>(RESET);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ distance: number; view: View } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [colorName, setColorName] = useState<string | null>(null);
  // How far the sheet is dragged down, and whether a finger is on it right now.
  const [sheetOffset, setSheetOffset] = useState(0);
  const [sheetDragging, setSheetDragging] = useState(false);
  const sheetDrag = useRef<{
    id: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocity: number;
  } | null>(null);
  const guideButtonRef = useRef<HTMLButtonElement>(null);
  const closeGuide = () => {
    setGuideOpen(false);
    // Return focus to the button that opened the guide.
    requestAnimationFrame(() => guideButtonRef.current?.focus());
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (product && !dialog.open) {
      setView(RESET);
      setSheetOffset(0);
      setSheetDragging(false);
      setGuideOpen(false);
      // Start on the first colour, like a product page.
      setColorName(product.colors?.[0]?.name ?? null);
      dialog.showModal();
    } else if (!product && dialog.open) {
      dialog.close();
    }
  }, [product]);

  // Keeps the image covering the stage edges: it can't be dragged out of view.
  const bound = useCallback((next: View): View => {
    const stage = stageRef.current;
    if (!stage || next.scale <= 1) return RESET;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    // Size of the photo as drawn (object-fit: contain), so panning stops at its edges.
    const img = imageRef.current;
    const fit =
      img && img.naturalWidth && img.naturalHeight
        ? Math.min(width / img.naturalWidth, height / img.naturalHeight)
        : 0;
    const drawnWidth = fit ? img!.naturalWidth * fit : width;
    const drawnHeight = fit ? img!.naturalHeight * fit : height;
    const maxX = Math.max(0, (drawnWidth * next.scale - width) / 2);
    const maxY = Math.max(0, (drawnHeight * next.scale - height) / 2);
    return { scale: next.scale, x: clamp(next.x, -maxX, maxX), y: clamp(next.y, -maxY, maxY) };
  }, []);

  // Zoom so the point under (clientX, clientY) stays put.
  const zoomAt = useCallback(
    (from: View, scale: number, clientX?: number, clientY?: number): View => {
      const stage = stageRef.current;
      const next = clamp(scale, MIN_SCALE, MAX_SCALE);
      if (!stage) return { ...from, scale: next };
      const rect = stage.getBoundingClientRect();
      const px = clientX === undefined ? 0 : clientX - rect.left - rect.width / 2;
      const py = clientY === undefined ? 0 : clientY - rect.top - rect.height / 2;
      const ratio = next / from.scale;
      return bound({ scale: next, x: px - (px - from.x) * ratio, y: py - (py - from.y) * ratio });
    },
    [bound],
  );

  const onWheel = (event: WheelEvent<HTMLDivElement>) => {
    const factor = Math.exp(-event.deltaY * 0.0015);
    setView((v) => zoomAt(v, v.scale * factor, event.clientX, event.clientY));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { distance: Math.hypot(a!.x - b!.x, a!.y - b!.y), view };
    }
    setDragging(true);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const last = pointers.current.get(event.pointerId);
    if (!last) return;
    const current = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, current);

    if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const start = gesture.current;
      setView(
        zoomAt(
          start.view,
          start.view.scale * (distance / start.distance),
          (a!.x + b!.x) / 2,
          (a!.y + b!.y) / 2,
        ),
      );
      return;
    }
    setView((v) => bound({ ...v, x: v.x + current.x - last.x, y: v.y + current.y - last.y }));
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    if (pointers.current.size === 0) setDragging(false);
  };

  const onDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    setView((v) => (v.scale > 1 ? RESET : zoomAt(v, 2.5, event.clientX, event.clientY)));
  };

  // The browser's own wheel scrolling must be blocked; React's wheel listener is passive.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const prevent = (event: globalThis.WheelEvent) => event.preventDefault();
    stage.addEventListener("wheel", prevent, { passive: false });
    return () => stage.removeEventListener("wheel", prevent);
  }, [product]);

  const onBarPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Swiping applies to the phone sheet only, and never starts on a button (Close).
    if (!window.matchMedia(SHEET_QUERY).matches) return;
    if ((event.target as Element).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const now = performance.now();
    sheetDrag.current = {
      id: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: now,
      velocity: 0,
    };
    setSheetDragging(true);
  };

  const onBarPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = sheetDrag.current;
    if (!drag || drag.id !== event.pointerId) return;
    const now = performance.now();
    drag.velocity = (event.clientY - drag.lastY) / Math.max(1, now - drag.lastTime);
    drag.lastY = event.clientY;
    drag.lastTime = now;
    // Only downward; pulling up stays put.
    setSheetOffset(Math.max(0, event.clientY - drag.startY));
  };

  const onBarPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const drag = sheetDrag.current;
    if (!drag || drag.id !== event.pointerId) return;
    sheetDrag.current = null;
    setSheetDragging(false);
    const distance = Math.max(0, event.clientY - drag.startY);
    if (distance > SWIPE_CLOSE_DISTANCE || drag.velocity > SWIPE_CLOSE_VELOCITY) {
      // Slide the rest of the way down, then close.
      setSheetOffset(window.innerHeight);
      window.setTimeout(() => dialogRef.current?.close(), 200);
    } else {
      setSheetOffset(0);
    }
  };

  const colors = product?.colors ?? [];
  const color = colors.find((c) => c.name === colorName) ?? colors[0] ?? null;
  // A colour's own photo, falling back to the main product photo.
  const src = imageUrl(color?.image ?? product?.image);
  const guide = product ? sizeGuideFor(product) : null;
  const zoomed = view.scale > 1;

  return (
    <dialog
      ref={dialogRef}
      className={`viewer${sheetDragging ? " is-sheet-dragging" : ""}`}
      style={sheetOffset ? { transform: `translateY(${sheetOffset}px)` } : undefined}
      aria-labelledby="viewer-title"
      onClose={onClose}
      onCancel={(event) => {
        // Escape closes the size guide first, then the viewer.
        if (guideOpen) {
          event.preventDefault();
          closeGuide();
        }
      }}
      onClick={(event) => {
        // A click on the backdrop (the dialog element itself) closes it.
        if (event.target === event.currentTarget) dialogRef.current?.close();
      }}
    >
      {product ? (
        <div className="viewer__inner">
          <div
            className="viewer__bar"
            onPointerDown={onBarPointerDown}
            onPointerMove={onBarPointerMove}
            onPointerUp={onBarPointerEnd}
            onPointerCancel={onBarPointerEnd}
          >
            <button
              className="viewer__close"
              type="button"
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
            >
              <span className="viewer__close-label">CLOSE</span>
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <div
            ref={stageRef}
            className={`viewer__stage${zoomed ? " is-zoomed" : ""}${dragging ? " is-dragging" : ""}`}
            onWheel={onWheel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onDoubleClick={onDoubleClick}
          >
            {src ? (
              <img
                ref={imageRef}
                src={src}
                alt={product.name}
                draggable={false}
                style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
              />
            ) : (
              <div className="product__placeholder" />
            )}
            <span className="viewer__hint" aria-hidden="true">
              {zoomed ? "DRAG TO MOVE · DOUBLE-CLICK TO RESET" : "SCROLL OR DOUBLE-CLICK TO ZOOM"}
            </span>
          </div>

          <div className="viewer__info">
            <div className="viewer__text">
              <h2 id="viewer-title">{product.name.toUpperCase()}</h2>
              <span className="viewer__price">
                {formatPrice(product.priceMinor, product.currency)}
              </span>
              {product.description ? <p>{product.description}</p> : null}
              {colors.length > 0 && color ? (
                <div className="viewer__colors">
                  <span className="viewer__label" id="viewer-colour-label">
                    COLOUR <span className="viewer__color-name">{color.name.toUpperCase()}</span>
                  </span>
                  <div role="radiogroup" aria-labelledby="viewer-colour-label">
                    {colors.map((option) => (
                      <button
                        key={option.name}
                        type="button"
                        role="radio"
                        aria-checked={option.name === color.name}
                        aria-label={option.name}
                        title={option.name}
                        className={option.name === color.name ? "is-selected" : undefined}
                        onClick={() => {
                          setColorName(option.name);
                          setView(RESET);
                        }}
                      >
                        <span style={{ background: option.hex }} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {guide ? (
                <button
                  ref={guideButtonRef}
                  type="button"
                  className="viewer__guide"
                  aria-haspopup="dialog"
                  onClick={() => setGuideOpen(true)}
                >
                  <RulerIcon />
                  <span>
                    <strong>SIZE GUIDE</strong>
                    <small>Measurements and how to measure</small>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ) : null}
            </div>
            <button
              type="button"
              className="bag__primary viewer__add"
              onClick={() => onAddToCart(product, color?.name ?? null)}
            >
              ADD TO CART <span aria-hidden="true">→</span>
            </button>
          </div>
          {guideOpen && guide ? <SizeGuidePanel guide={guide} onClose={closeGuide} /> : null}
        </div>
      ) : null}
    </dialog>
  );
}
