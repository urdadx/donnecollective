import { Button } from "@robert-collection/ui/components/button";
import { Input } from "@robert-collection/ui/components/input";
import { ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { imageUrl, uploadProductImage } from "@/lib/shop";

export type ColorValue = { name: string; hex: string; image: string | null };

export const MAX_COLORS = 12;

// Colour options for a product: name, swatch colour and an optional photo per colour.
export function ProductColors({
  colors,
  onChange,
  onUploadingChange,
}: {
  colors: ColorValue[];
  onChange: (colors: ColorValue[]) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const update = (index: number, patch: Partial<ColorValue>) =>
    onChange(colors.map((color, i) => (i === index ? { ...color, ...patch } : color)));

  return (
    <div className="flex flex-col gap-3">
      {colors.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No colours. Add some if shoppers should pick one, each with its own photo.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {colors.map((color, index) => (
            <ColorRow
              // Rows are only appended or removed, so the index is a stable enough key here.
              key={index}
              index={index}
              color={color}
              onChange={(patch) => update(index, patch)}
              onRemove={() => onChange(colors.filter((_, i) => i !== index))}
              onUploadingChange={onUploadingChange}
            />
          ))}
        </ul>
      )}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={colors.length >= MAX_COLORS}
          onClick={() => onChange([...colors, { name: "", hex: "#741542", image: null }])}
        >
          <Plus className="size-4" /> Add colour
        </Button>
      </div>
    </div>
  );
}

function ColorRow({
  index,
  color,
  onChange,
  onRemove,
  onUploadingChange,
}: {
  index: number;
  color: ColorValue;
  onChange: (patch: Partial<ColorValue>) => void;
  onRemove: () => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const preview = imageUrl(color.image);
  const label = color.name.trim() || `colour ${index + 1}`;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    onUploadingChange(true);
    try {
      onChange({ image: await uploadProductImage(file) });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
      onUploadingChange(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border p-2">
      <div className="relative size-14 shrink-0 overflow-hidden rounded-md border bg-muted">
        {preview ? (
          <img src={preview} alt="" className="size-full object-cover object-top" />
        ) : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="grid size-full place-items-center text-muted-foreground hover:text-foreground"
            aria-label={`Upload a photo for ${label}`}
          >
            <ImagePlus className="size-4" />
          </button>
        )}
        {uploading ? (
          <div className="absolute inset-0 grid place-items-center bg-background/70">
            <Loader2 className="size-4 animate-spin" />
          </div>
        ) : null}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(event) => onFile(event.target.files?.[0])}
      />

      <input
        type="color"
        value={color.hex}
        onChange={(event) => onChange({ hex: event.target.value })}
        aria-label={`Swatch colour for ${label}`}
        className="size-9 shrink-0 cursor-pointer rounded-full border bg-transparent p-0.5"
      />
      <Input
        value={color.name}
        onChange={(event) => onChange({ name: event.target.value })}
        placeholder="Colour name, e.g. Maroon"
        aria-label={`Name for colour ${index + 1}`}
        maxLength={40}
        className="min-w-40 flex-1"
      />

      <div className="flex gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={uploading}
          onClick={() => fileInput.current?.click()}
        >
          <ImagePlus className="size-4" /> {preview ? "Replace" : "Photo"}
        </Button>
        {preview ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Remove the photo for ${label}`}
            onClick={() => onChange({ image: null })}
          >
            <X className="size-4" />
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Remove ${label}`}
          onClick={onRemove}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );
}
