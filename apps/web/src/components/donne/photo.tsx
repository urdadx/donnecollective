import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

import { responsiveImage } from "@/lib/shop";

// A product photo that downloads a copy sized for the screen and fades in once it has fully
// loaded, so shoppers never see it painting in line by line while they scroll.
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
      // Reveal as soon as it has loaded. Waiting on img.decode() as well held photos back in
      // Safari, which can be slow to settle (or never settle) that promise.
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(true)}
    />
  );
}
