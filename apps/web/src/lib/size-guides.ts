// Garment size guides. Measurements are in centimetres, taken with the garment laid flat.

export type SizeGuideMeasure = {
  key: string;
  label: string;
  howTo: string;
};

export type SizeGuide = {
  name: string;
  measures: SizeGuideMeasure[];
  // Size label → measurement key → centimetres.
  sizes: { size: string; values: Record<string, number> }[];
};

export const RINGER_TEE_GUIDE: SizeGuide = {
  name: "Ringer T-Shirt",
  measures: [
    {
      key: "chest",
      label: "Chest width",
      howTo: "Straight across the chest, underarm to underarm.",
    },
    {
      key: "shoulder",
      label: "Shoulder width",
      howTo: "Straight across, shoulder point to shoulder point.",
    },
    { key: "hem", label: "Hem width", howTo: "Straight across the bottom hem." },
    {
      key: "length",
      label: "Body length",
      howTo: "From the high shoulder point to the bottom hem.",
    },
    {
      key: "sleeve",
      label: "Sleeve length",
      howTo: "From the shoulder seam to the finished sleeve edge, ribbing included.",
    },
    {
      key: "opening",
      label: "Sleeve opening",
      howTo: "Straight across the finished sleeve opening.",
    },
  ],
  sizes: [
    {
      size: "M",
      values: { chest: 52, shoulder: 45, hem: 52.2, length: 61.5, sleeve: 19, opening: 16 },
    },
    {
      size: "L",
      values: { chest: 54.5, shoulder: 47, hem: 55, length: 63, sleeve: 19.5, opening: 17 },
    },
    {
      size: "XL",
      values: { chest: 57, shoulder: 49, hem: 57.5, length: 65, sleeve: 20, opening: 18 },
    },
  ],
};

// Every sized piece uses the ringer tee guide for now; per-product guides can replace this later.
export function sizeGuideFor(product: { sizes: string }): SizeGuide | null {
  return product.sizes.trim() ? RINGER_TEE_GUIDE : null;
}

export type Unit = "cm" | "in";

export function formatMeasure(cm: number, unit: Unit): string {
  if (unit === "cm") return String(cm);
  // Nearest quarter inch, the usual precision on garment charts.
  const inches = Math.round((cm / 2.54) * 4) / 4;
  return `${inches}"`;
}
