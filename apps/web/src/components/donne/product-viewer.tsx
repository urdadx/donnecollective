import { ArrowLeft, ArrowRight, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
} from "react";

import { parseSizes, useCart, type StoreProduct } from "@/lib/cart";
import { LOW_STOCK, isColorSoldOut, isProductSoldOut, unitsLeft } from "@/lib/stock";
import { DEFAULT_CARE, formatPrice, responsiveImage } from "@/lib/shop";

import { PriceTag } from "./offer-banner";
import { sizeGuideFor } from "@/lib/size-guides";

import { useSwipeToClose } from "@/lib/use-swipe-to-close";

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

// On phones the viewer is a bottom sheet that can be swiped down to close.
const SHEET_QUERY = "(max-width: 700px)";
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
      setGuideOpen(false);
      // Start on the first colour that's in stock, like a product page.
      const firstColor =
        product.colors?.find((c) => !isColorSoldOut(product, c.name)) ?? product.colors?.[0];
      setColorName(firstColor?.name ?? null);
      const sizes = parseSizes(product.sizes);
      const onlySize = sizes.length === 1 ? sizes[0]! : null;
      setSize(onlySize && unitsLeft(product, firstColor?.name, onlySize) !== 0 ? onlySize : null);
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

  // On phones the sheet closes with a swipe down: from the grab bar or the size guide's header at
  // any time, or from anywhere once its content is scrolled to the top.
  useSwipeToClose(dialogRef, {
    direction: "down",
    enabled: product !== null,
    media: SHEET_QUERY,
    onClose: () => dialogRef.current?.close(),
  });

  const colors = product?.colors ?? [];
  const color = colors.find((c) => c.name === colorName) ?? colors[0] ?? null;
  // The colour's own photo (or the main photo) first, then the product's extra photos.
  const photos = [
    ...new Set([color?.image ?? product?.image, ...(product?.images ?? [])].filter(Boolean)),
  ] as string[];
  const current = Math.min(photoIndex, Math.max(0, photos.length - 1));
  // A copy sized for the stage (it can be zoomed, so err on the large side).
  const stagePhoto = responsiveImage(
    photos[current],
    [900, 1400, 1800, 2400],
    "(max-width: 700px) 100vw, 65vw",
  );
  const src = stagePhoto?.src ?? null;
  const sizes = product ? parseSizes(product.sizes) : [];
  const needsSize = sizes.length > 0 && (!size || !sizes.includes(size));
  const cartLines = useCart();
  // Stock for what's selected: null means unlimited (the product doesn't track stock).
  const productSoldOut = product ? isProductSoldOut(product) : false;
  const colorSoldOut = product ? isColorSoldOut(product, color?.name) : false;
  const left = product && !needsSize ? unitsLeft(product, color?.name, size) : null;
  const inCart = product
    ? cartLines
        .filter(
          (line) =>
            line.productId === product.id &&
            line.color === (color?.name ?? null) &&
            line.size === (sizes.length > 0 ? size : null),
        )
        .reduce((sum, line) => sum + line.quantity, 0)
    : 0;
  const allInCart = left !== null && left > 0 && inCart >= left;
  const guide = product ? sizeGuideFor(product) : null;
  const zoomed = view.scale > 1;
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
      className="viewer"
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
          <div className="viewer__bar" data-swipe-handle>
            <button
              className="viewer__close"
              type="button"
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
            >
              <X className="donne-icon" aria-hidden="true" />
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
                  {...stagePhoto}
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
                    <ArrowLeft className="donne-icon" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="viewer__arrow viewer__arrow--next"
                    aria-label="Next photo"
                    onClick={() => showPhoto(current + 1)}
                  >
                    <ArrowRight className="donne-icon" aria-hidden="true" />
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
                    <img
                      {...responsiveImage(photo, [160, 320], "80px")}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="viewer__info">
            <div className="viewer__text">
              <h2 id="viewer-title">{product.name.toUpperCase()}</h2>
              <span className="viewer__price">
                <PriceTag
                  priceMinor={product.priceMinor}
                  regularPriceMinor={product.regularPriceMinor}
                  currency={product.currency}
                />
                {productSoldOut ? <span className="viewer__sold-tag">SOLD OUT</span> : null}
              </span>
              {product.description ? <p>{product.description}</p> : null}
              {colors.length > 0 && color ? (
                <div className="viewer__colors">
                  <span className="viewer__label" id="viewer-colour-label">
                    COLOUR <span className="viewer__color-name">{color.name.toUpperCase()}</span>
                    {colorSoldOut && !productSoldOut ? (
                      <span className="viewer__sold-tag">SOLD OUT</span>
                    ) : null}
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
                        className={
                          [
                            option.name === color.name ? "is-selected" : "",
                            isColorSoldOut(product, option.name) ? "is-sold-out" : "",
                          ]
                            .filter(Boolean)
                            .join(" ") || undefined
                        }
                        onClick={() => {
                          setColorName(option.name);
                          setPhotoIndex(0);
                          setView(RESET);
                          // Keep the size only if it's still available in the new colour.
                          if (size && unitsLeft(product, option.name, size) === 0) setSize(null);
                        }}
                      >
                        <span style={{ background: option.hex }} />
                        {isColorSoldOut(product, option.name) ? (
                          <span className="sr-only">, sold out</span>
                        ) : null}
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
                    {sizes.map((option) => {
                      // Sold-out sizes are greyed and can't be picked, per colour.
                      const soldOut = unitsLeft(product, color?.name, option) === 0;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={size === option}
                          disabled={soldOut}
                          aria-label={soldOut ? `${option}, sold out` : undefined}
                          className={
                            soldOut ? "is-sold-out" : size === option ? "is-selected" : undefined
                          }
                          onClick={() => setSize(option)}
                        >
                          <span className="viewer__size-name">{option}</span>
                          {soldOut ? <small aria-hidden="true">SOLD OUT</small> : null}
                        </button>
                      );
                    })}
                  </div>
                  {left !== null && left > 0 && left <= LOW_STOCK ? (
                    <p className="viewer__stock-note">
                      Only {left} left{inCart > 0 ? ` · ${inCart} in your cart` : ""}
                    </p>
                  ) : null}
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
                  <ArrowRight className="donne-icon" aria-hidden="true" />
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
                disabled={productSoldOut || colorSoldOut || needsSize || left === 0 || allInCart}
                onClick={() => onAddToCart(product, color?.name ?? null, size)}
              >
                {productSoldOut || colorSoldOut || left === 0
                  ? "SOLD OUT"
                  : needsSize
                    ? "SELECT A SIZE"
                    : allInCart
                      ? "ALL AVAILABLE ARE IN YOUR CART"
                      : "ADD TO CART"}{" "}
                {productSoldOut || colorSoldOut || left === 0 || allInCart ? null : (
                  <ArrowRight className="donne-icon" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          {guideOpen && guide ? (
            <SizeGuidePanel guide={guide} onClose={closeGuide} />
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
