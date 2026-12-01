import { useEffect, useRef } from "react";

// DONNE palette: maroon accent, ink, cream, plus warm accents from the collection.
const COLORS = ["#741542", "#050505", "#f1f0ec", "#c9a227", "#d9785b", "#9b3d63"];

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
  shape: "rect" | "circle";
};

// One-off confetti burst drawn on a full-screen canvas. Skipped for people who prefer reduced motion.
export default function Confetti({
  pieces = 160,
  duration = 4500,
}: {
  pieces?: number;
  duration?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Two bursts from the lower corners, angled up toward the middle.
    const confetti: Piece[] = Array.from({ length: pieces }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const angle = ((fromLeft ? -62 : -118) * Math.PI) / 180 + (Math.random() - 0.5) * 0.7;
      // Scaled to the screen height so the burst reaches the upper part of any screen.
      const speed = height * 0.04 * (0.8 + Math.random() * 0.35);
      return {
        x: fromLeft ? width * 0.06 : width * 0.94,
        y: height * 0.98,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 6 + Math.random() * 7,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3,
        color: COLORS[i % COLORS.length]!,
        shape: Math.random() < 0.75 ? "rect" : "circle",
      };
    });

    const start = performance.now();
    let last = start;
    let frame = 0;
    // Physics runs in fixed 60 fps steps, so the motion is the same on slow or throttled screens.
    const step = () => {
      for (const p of confetti) {
        p.vy += 0.16; // gravity
        p.vx *= 0.975; // air drag, so pieces float down
        p.vy *= 0.975;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
      }
    };
    const draw = (now: number) => {
      const elapsed = now - start;
      const steps = Math.min(Math.round((now - last) / (1000 / 60)), 120);
      last += steps * (1000 / 60);
      for (let i = 0; i < steps; i++) step();
      ctx.clearRect(0, 0, width, height);
      // Fade out over the last second.
      ctx.globalAlpha = Math.max(0, Math.min(1, (duration - elapsed) / 1000));
      for (const p of confetti) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === "rect") {
          // Squash with rotation so the pieces look like they flutter.
          const h = (p.size / 2) * Math.abs(Math.cos(p.rotation * 2)) + 1;
          ctx.fillRect(-p.size / 2, -h / 2, p.size, h);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (elapsed < duration) frame = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [pieces, duration]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 100,
      }}
    />
  );
}
