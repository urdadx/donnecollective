"use client";

import { cn } from "@donnecollective/ui/lib/utils";
import { AnimatePresence, LazyMotion, domMax, m, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

interface CourselProps {
  images: string[];
  className?: string;
  cardWidth?: string | number;
  cardHeight?: string | number;
  duration?: number;
  rotationAngle?: number;
}

const Coursel = ({
  images,
  className,
  cardWidth = "clamp(260px, 32vw, 520px)",
  cardHeight = "clamp(190px, 22vw, 350px)",
  duration = 0.65,
  rotationAngle = 16,
}: CourselProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const reduceMotion = useReducedMotion();
  const totalItems = images.length;

  const handleNext = () => {
    setCurrentIndex((index) => (index + 1) % totalItems);
  };

  useEffect(() => {
    if (isPaused || reduceMotion || totalItems < 2) return;

    const interval = setInterval(() => {
      setCurrentIndex((index) => (index + 1) % totalItems);
    }, 4200);

    return () => clearInterval(interval);
  }, [isPaused, reduceMotion, totalItems]);

  if (totalItems === 0) return null;

  const items = [-1, 0, 1].map((position) => {
    const index = (currentIndex + position + totalItems) % totalItems;
    return { item: images[index], index, position };
  });

  return (
    <LazyMotion features={domMax}>
      <div
        className={cn("relative w-full", className)}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
      >
        <div
          className="relative w-full overflow-hidden"
          style={{ height: cardHeight, perspective: "1400px" }}
        >
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const isCenter = item.position === 0;

              return (
                <m.button
                  key={item.item}
                  type="button"
                  aria-label={
                    isCenter
                      ? `Current product view ${item.index + 1}`
                      : `Show product view ${item.index + 1}`
                  }
                  onClick={() => {
                    if (item.position < 0) {
                      setCurrentIndex((index) => (index - 1 + totalItems) % totalItems);
                    } else if (item.position > 0) {
                      handleNext();
                    }
                  }}
                  initial={{ opacity: 0, scale: 0.72 }}
                  animate={{
                    x: item.position < 0 ? "-112%" : item.position > 0 ? "12%" : "-50%",
                    scale: isCenter ? 1 : 0.82,
                    opacity: isCenter ? 1 : 0.38,
                    rotateY: item.position * -rotationAngle,
                    zIndex: isCenter ? 10 : 1,
                  }}
                  exit={{ opacity: 0, scale: 0.72 }}
                  whileHover={isCenter ? { scale: 1.012 } : { opacity: 0.62, scale: 0.84 }}
                  whileTap={{ scale: isCenter ? 0.985 : 0.8 }}
                  transition={{ duration, ease: [0.22, 1, 0.36, 1] }}
                  style={{ width: cardWidth, height: cardHeight, left: "50%" }}
                  className="absolute top-0 overflow-hidden rounded-[1.4rem] border border-white/12 bg-black shadow-[0_30px_100px_rgba(0,0,0,0.65)]"
                >
                  <img
                    src={item.item}
                    alt={`Donne After Dark garment view ${item.index + 1}`}
                    draggable={false}
                    loading={isCenter ? "eager" : "lazy"}
                    className="h-full w-full object-cover select-none"
                  />
                  <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(145deg,rgba(255,255,255,0.08),transparent_25%,transparent_70%,rgba(109,84,255,0.08))]" />
                </m.button>
              );
            })}
          </AnimatePresence>
        </div>

        <div className="mt-4 flex justify-center gap-2" aria-label="Product views">
          {images.map((image, index) => (
            <button
              key={image}
              type="button"
              aria-label={`Show product view ${index + 1}`}
              aria-current={index === currentIndex}
              onClick={() => setCurrentIndex(index)}
              className={cn(
                "h-1 rounded-full transition-all duration-500",
                index === currentIndex ? "w-8 bg-white" : "w-3 bg-white/25 hover:bg-white/50",
              )}
            />
          ))}
        </div>
      </div>
    </LazyMotion>
  );
};

export default Coursel;
