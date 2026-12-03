import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";

import { parseSizes, type StoreProduct } from "@/lib/cart";
import { DEFAULT_CARE, DEFAULT_FIT, formatPrice, imageUrl } from "@/lib/shop";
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
// A sideways swipe on the photo this long moves to the next / previous photo.
const SWIPE_PHOTO_DISTANCE = 50;

// Product image viewer: wheel / pinch / double-click / buttons to zoom, drag to move around.
export default function ProductViewer({
  product,
  onClose,
  onAddToCart,
}: {
  product: StoreProduct | null;
  onClose: () => void;
  onAddToCart: (product: StoreProduct, color: string | null, size: string | null) => void;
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
  const [size, setSize] = useState<string | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  // Where a one-finger drag on the photo started, to tell a swipe between photos.
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const innerRef = useRef<HTMLDivElement>(null);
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
      const sizes = parseSizes(product.sizes);
      setSize(sizes.length === 1 ? sizes[0]! : null);
      setPhotoIndex(0);
      dialog.showModal();
      innerRef.current?.scrollTo({ top: 0 });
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
    // Photo arrows are buttons inside the stage; let them take their own clicks.
    if ((event.target as Element).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    swipeStart.current =
      pointers.current.size === 0 ? { x: event.clientX, y: event.clientY } : null;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { distance: Math.hypot(a!.x - b!.x, a!.y - b!.y), view };
      swipeStart.current = null;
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
    if (!pointers.current.has(event.pointerId)) return;
    const start = swipeStart.current;
    if (start && pointers.current.size === 1 && view.scale <= 1 && event.type === "pointerup") {
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) > SWIPE_PHOTO_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) {
        showPhoto(photoIndex + (dx < 0 ? 1 : -1));
      }
    }
    swipeStart.current = null;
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

  // The same swipe-down-to-close works from the top bar and from the size guide's header.
  const sheetSwipe = {
    onPointerDown: onBarPointerDown,
    onPointerMove: onBarPointerMove,
    onPointerUp: onBarPointerEnd,
    onPointerCancel: onBarPointerEnd,
  };

  const colors = product?.colors ?? [];
  const color = colors.find((c) => c.name === colorName) ?? colors[0] ?? null;
  // The colour's own photo (or the main photo) first, then the product's extra photos.
  const photos = [
    ...new Set([color?.image ?? product?.image, ...(product?.images ?? [])].filter(Boolean)),
  ].map((image) => imageUrl(image)!);
  const current = Math.min(photoIndex, Math.max(0, photos.length - 1));
  const src = photos[current] ?? null;
  const sizes = product ? parseSizes(product.sizes) : [];
  const needsSize = sizes.length > 0 && (!size || !sizes.includes(size));
  const guide = product ? sizeGuideFor(product) : null;
  const zoomed = view.scale > 1;
  const fit = product?.fit?.trim() || DEFAULT_FIT;
  const care = (product?.care?.trim() || DEFAULT_CARE)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  function showPhoto(index: number) {
    if (photos.length < 2) return;
    setPhotoIndex((index + photos.length) % photos.length);
    setView(RESET);
  }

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
        <div className="viewer__inner" ref={innerRef}>
          <div className="viewer__bar" {...sheetSwipe}>
            <button
              className="viewer__close"
              type="button"
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <div className="viewer__gallery">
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
                  key={src}
                  ref={imageRef}
                  src={src}
                  alt={`${product.name}, photo ${current + 1} of ${photos.length}`}
                  draggable={false}
                  style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
                />
              ) : (
                <div className="product__placeholder" />
              )}
              {photos.length > 1 ? (
                <>
                  <button
                    type="button"
                    className="viewer__arrow viewer__arrow--prev"
                    aria-label="Previous photo"
                    onClick={() => showPhoto(current - 1)}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className="viewer__arrow viewer__arrow--next"
                    aria-label="Next photo"
                    onClick={() => showPhoto(current + 1)}
                  >
                    →
                  </button>
                  <span className="viewer__count" aria-hidden="true">
                    {current + 1} / {photos.length}
                  </span>
                </>
              ) : null}
              <span className="viewer__hint" aria-hidden="true">
                {zoomed ? "DRAG TO MOVE · DOUBLE-CLICK TO RESET" : "SCROLL OR DOUBLE-CLICK TO ZOOM"}
              </span>
            </div>
            {photos.length > 1 ? (
              <div className="viewer__thumbs" role="group" aria-label="Photos">
                {photos.map((photo, index) => (
                  <button
                    key={photo}
                    type="button"
                    aria-label={`Show photo ${index + 1}`}
                    aria-pressed={index === current}
                    onClick={() => showPhoto(index)}
                  >
                    <img src={photo} alt="" loading="lazy" draggable={false} />
                  </button>
                ))}
              </div>
            ) : null}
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
                          setPhotoIndex(0);
                          setView(RESET);
                        }}
                      >
                        <span style={{ background: option.hex }} />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {sizes.length > 0 ? (
                <div className="viewer__sizes">
                  <span className="viewer__label" id="viewer-size-label">
                    SIZE{" "}
                    <span className="viewer__color-name">{size ?? "SELECT A SIZE"}</span>
                  </span>
                  <div role="radiogroup" aria-labelledby="viewer-size-label">
                    {sizes.map((option) => (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={size === option}
                        className={size === option ? "is-selected" : undefined}
                        onClick={() => setSize(option)}
                      >
                        {option}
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

              <div className="viewer__details">
                {product.fabric || product.weight ? (
                <details open>
                  <summary>FABRIC</summary>
                  <dl>
                    {product.fabric ? (
                      <div>
                        <dt>Composition</dt>
                        <dd>{product.fabric}</dd>
                      </div>
                    ) : null}
                    {product.weight ? (
                      <div>
                        <dt>Weight</dt>
                        <dd>{product.weight}</dd>
                      </div>
                    ) : null}
                  </dl>
                </details>
                ) : null}
                <details>
                  <summary>FIT</summary>
                  <p>{fit}</p>
                </details>
                <details>
                  <summary>WASHING &amp; CARE</summary>
                  <ul>
                    {care.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </details>
              </div>
            </div>
            <div className="viewer__cta">
              <button
                type="button"
                className="bag__primary viewer__add"
                disabled={needsSize}
                onClick={() => onAddToCart(product, color?.name ?? null, size)}
              >
                {needsSize ? "SELECT A SIZE" : "ADD TO CART"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
          {guideOpen && guide ? (
            <SizeGuidePanel guide={guide} onClose={closeGuide} swipeHandlers={sheetSwipe} />
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
