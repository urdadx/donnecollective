import { useEffect, useRef, useState } from "react";

import { formatMeasure, type SizeGuide, type Unit } from "@/lib/size-guides";

import "./size-guide.css";

type Tab = "chart" | "measure";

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
          onClose();
        }
      }}
    >
      <div className="size-guide__head">
        <button ref={closeRef} type="button" className="size-guide__back" onClick={onClose}>
          <span aria-hidden="true">←</span> BACK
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
            <div className="size-guide__table-wrap">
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
                        <td key={measure.key}>
                          {row.values[measure.key] === undefined
                            ? "—"
                            : formatMeasure(row.values[measure.key]!, unit)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
    </div>
  );
}
