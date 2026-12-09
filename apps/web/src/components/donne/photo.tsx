import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

import { responsiveImage } from "@/lib/shop";

// A product photo that downloads a copy sized for the screen and fades in only once it has fully
// loaded and decoded, so shoppers never see it painting in line by line while they scroll.
export function Photo({
  image,
  widths,
  sizes,
  className,
  ...rest
}: {
  image: string | null | undefined;
  widths: number[];
  sizes: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes">) {
  const ref = useRef<HTMLImageElement>(null);
  const props = responsiveImage(image, widths, sizes);
  const [loaded, setLoaded] = useState(false);

  // Already in the browser cache: show it straight away, without the fade.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth > 0) setLoaded(true);
  }, [props?.src]);

  if (!props) return null;
  return (
    <img
      ref={ref}
      {...props}
      {...rest}
      decoding="async"
      className={`donne-photo${loaded ? " is-loaded" : ""}${className ? ` ${className}` : ""}`}
      onLoad={(event) => {
        const img = event.currentTarget;
        // Wait for decoding too, so the first frame shown is the whole photo.
        (img.decode ? img.decode() : Promise.resolve())
          .catch(() => {})
          .finally(() => setLoaded(true));
      }}
      onError={() => setLoaded(true)}
    />
  );
}
