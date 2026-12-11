import type { ImgHTMLAttributes } from "react";

import { responsiveImage } from "@/lib/shop";

// A product photo that downloads a copy sized for the screen.
//
// It is visible from the start, over the grey frame behind it. It used to stay hidden until the
// browser reported it had loaded, and the in-app browsers of Snapchat and Instagram didn't
// always report it, so shoppers following a shared link saw only grey frames.
export function Photo({
  image,
  widths,
  sizes,
  ...rest
}: {
  image: string | null | undefined;
  widths: number[];
  sizes: string;
} & Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes">) {
  const props = responsiveImage(image, widths, sizes);
  if (!props) return null;
  return <img {...props} decoding="async" {...rest} />;
}
