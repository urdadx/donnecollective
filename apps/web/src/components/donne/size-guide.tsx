import { ArrowLeft, Maximize2 } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";

import { formatMeasure, type SizeGuide, type Unit } from "@/lib/size-guides";

import "./size-guide.css";

type Tab = "chart" | "measure";

function ChartTable({
  guide,
  unit,
  transposed = false,
}: {
  guide: SizeGuide;
  unit: Unit;
  transposed?: boolean;
}) {
  const value = (size: SizeGuide["sizes"][number], key: string) =>
    size.values[key] === undefined ? "—" : formatMeasure(size.values[key]!, unit);

  if (transposed) {
    // Measurements down the side, sizes across the top: fits a phone without scrolling.
    return (
      <table className="size-guide__table size-guide__table--transposed">
        <thead>
          <tr>
            <th scope="col">MEASUREMENT</th>
            {guide.sizes.map((row) => (
              <th key={row.size} scope="col">
                {row.size}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {guide.measures.map((measure) => (
            <tr key={measure.key}>
              <th scope="row">{measure.label.toUpperCase()}</th>
              {guide.sizes.map((row) => (
                <td key={row.size}>{value(row, measure.key)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <table className="size-guide__table">
      <thead>
        <tr>
          <th scope="col">SIZE</th>
          {guide.measures.map((measure) => (
            <th key={measure.key} scope="col">
              {measure.label.toUpperCase()}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {guide.sizes.map((row) => (
          <tr key={row.size}>
            <th scope="row">{row.size}</th>
            {guide.measures.map((measure) => (
              <td key={measure.key}>{value(row, measure.key)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// A horizontal scroller whose scrollbar is always drawn (phones hide native ones until you scroll).
function ScrollTable({ children, label }: { children: ReactNode; label: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState({ size: 1, offset: 0 });
  const drag = useRef<{ id: number; x: number; scrollLeft: number } | null>(null);

  const measure = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    const size = Math.min(1, el.clientWidth / el.scrollWidth);
    const max = el.scrollWidth - el.clientWidth;
    setBar({ size, offset: max > 0 ? (el.scrollLeft / max) * (1 - size) : 0 });
  }, []);

  useEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    if (wrapRef.current) observer.observe(wrapRef.current);
    return () => observer.disconnect();
  }, [measure]);

  const scrollTo = (ratio: number) => {
    const el = wrapRef.current;
    if (el) el.scrollLeft = ratio * (el.scrollWidth - el.clientWidth);
  };

  const onThumbDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      scrollLeft: wrapRef.current?.scrollLeft ?? 0,
    };
  };

  const onThumbMove = (event: PointerEvent<HTMLDivElement>) => {
    const el = wrapRef.current;
    const d = drag.current;
    if (!el || !d || d.id !== event.pointerId) return;
    const track = el.clientWidth * (1 - bar.size);
    if (track <= 0) return;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollLeft = d.scrollLeft + ((event.clientX - d.x) / track) * max;
  };

  const scrollable = bar.size < 1;

  return (
    <>
      <div
        ref={wrapRef}
        className="size-guide__table-wrap"
        onScroll={measure}
        tabIndex={0}
        role="region"
        aria-label={label}
      >
        {children}
      </div>
      {scrollable ? (
        <div className="size-guide__scroll" data-no-swipe>
          <div
            className="size-guide__track"
            aria-hidden="true"
            onPointerDown={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              scrollTo((event.clientX - rect.left) / rect.width);
            }}
          >
            <div
              className="size-guide__thumb"
              style={{ width: `${bar.size * 100}%`, left: `${bar.offset * 100}%` }}
              onPointerDown={onThumbDown}
              onPointerMove={onThumbMove}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
            />
          </div>
          <span className="size-guide__scroll-hint" aria-hidden="true">
            SCROLL <span>→</span>
          </span>
        </div>
      ) : null}
    </>
  );
}

// Size guide panel (size chart + how to measure), shown over the product viewer.
export default function SizeGuidePanel({
  guide,
  onClose,
}: {
  guide: SizeGuide;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("chart");
  const [unit, setUnit] = useState<Unit>("cm");
  const [expanded, setExpanded] = useState(false);
  const expandCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (expanded) expandCloseRef.current?.focus();
  }, [expanded]);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  return (
    <div
      className="size-guide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="size-guide-title"
      onKeyDown={(event) => {
        // Handle Escape here so it closes only the guide, not the product viewer around it.
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (expanded) setExpanded(false);
          else onClose();
        }
      }}
    >
      <div className="size-guide__head" data-swipe-handle>
        <button ref={closeRef} type="button" className="size-guide__back" onClick={onClose}>
          <ArrowLeft className="donne-icon" aria-hidden="true" />
          <span className="back-label">BACK</span>
          <span className="sr-only"> to product</span>
        </button>
        <h2 id="size-guide-title">SIZE GUIDE</h2>
      </div>

      <div className="size-guide__tabs" role="tablist" aria-label="Size guide">
        <button
          type="button"
          role="tab"
          id="size-guide-tab-chart"
          aria-selected={tab === "chart"}
          aria-controls="size-guide-panel"
          onClick={() => setTab("chart")}
        >
          SIZE CHART
        </button>
        <button
          type="button"
          role="tab"
          id="size-guide-tab-measure"
          aria-selected={tab === "measure"}
          aria-controls="size-guide-panel"
          onClick={() => setTab("measure")}
        >
          HOW TO MEASURE
        </button>
      </div>

      <div
        className="size-guide__body"
        id="size-guide-panel"
        role="tabpanel"
        aria-labelledby={tab === "chart" ? "size-guide-tab-chart" : "size-guide-tab-measure"}
      >
        <div className="size-guide__bar">
          <span>{guide.name.toUpperCase()}</span>
          {tab === "chart" ? (
            <div className="size-guide__units" role="group" aria-label="Units">
              {(["cm", "in"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={unit === option}
                  onClick={() => setUnit(option)}
                >
                  {option.toUpperCase()}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {tab === "chart" ? (
          <>
            <ScrollTable label={`${guide.name} size chart`}>
              <ChartTable guide={guide} unit={unit} />
            </ScrollTable>
            <button
              type="button"
              className="size-guide__expand"
              aria-haspopup="dialog"
              onClick={() => setExpanded(true)}
            >
              <Maximize2 className="donne-icon" aria-hidden="true" /> VIEW FULL CHART
            </button>
            <p className="size-guide__note">
              Garment measurements in {unit === "cm" ? "centimetres" : "inches"}, taken laid flat.
              Compare with a piece you already own.
            </p>
          </>
        ) : (
          <dl className="size-guide__howto">
            {guide.measures.map((measure) => (
              <div key={measure.key}>
                <dt>{measure.label.toUpperCase()}</dt>
                <dd>{measure.howTo}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {expanded ? (
        <div
          className="size-guide__full"
          role="dialog"
          aria-modal="true"
          aria-labelledby="size-guide-full-title"
        >
          <div className="size-guide__head" data-swipe-handle>
            <button
              ref={expandCloseRef}
              type="button"
              className="size-guide__back"
              onClick={() => setExpanded(false)}
            >
              <ArrowLeft className="donne-icon" aria-hidden="true" />
              <span className="back-label">BACK</span>
            </button>
            <h2 id="size-guide-full-title">FULL SIZE CHART</h2>
          </div>
          <div className="size-guide__body">
            <div className="size-guide__bar">
              <span>{guide.name.toUpperCase()}</span>
              <div className="size-guide__units" role="group" aria-label="Units">
                {(["cm", "in"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={unit === option}
                    onClick={() => setUnit(option)}
                  >
                    {option.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            {/* Wide screens get the usual layout; phones get it turned on its side to fit. */}
            <div className="size-guide__full-wide">
              <ChartTable guide={guide} unit={unit} />
            </div>
            <div className="size-guide__full-narrow">
              <ChartTable guide={guide} unit={unit} transposed />
            </div>
            <p className="size-guide__note">
              Garment measurements in {unit === "cm" ? "centimetres" : "inches"}, taken laid flat.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
