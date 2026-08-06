import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@donnecollective/ui/components/dialog";
import { CircleCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import SocialLinks from "@/components/social-links";

interface WaitlistConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const benefits = [
  "Early access before the public launch",
  "Behind-the-scenes updates",
  "Exclusive launch announcements",
];

const confetti = Array.from({ length: 30 }, (_, index) => ({
  id: index,
  left: `${4 + ((index * 37) % 92)}%`,
  delay: (index % 10) * 0.045,
  drift: ((index % 7) - 3) * 15,
  color: ["#f6c4aa", "#ffffff", "#9d91ff", "#db815f"][index % 4],
}));

export default function WaitlistConfirmationDialog({
  open,
  onOpenChange,
}: WaitlistConfirmationDialogProps) {
  const reduceMotion = useReducedMotion();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="overflow-hidden border border-white/15 bg-[#0a0808]/95 p-0 text-white shadow-[0_30px_120px_rgba(0,0,0,0.75)] ring-0 backdrop-blur-2xl sm:max-w-lg"
      >
        {!reduceMotion && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {confetti.map((piece) => (
              <motion.span
                key={piece.id}
                initial={{ y: -24, x: 0, rotate: 0, opacity: 0 }}
                animate={{
                  y: 560,
                  x: piece.drift,
                  rotate: 480 + piece.id * 17,
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: 2.2 + (piece.id % 4) * 0.16,
                  delay: piece.delay,
                  ease: "easeIn",
                }}
                className="absolute top-0 h-2.5 w-1.5 rounded-[2px]"
                style={{
                  left: piece.left,
                  backgroundColor: piece.color,
                }}
              />
            ))}
          </div>
        )}

        <div className="relative z-10 p-7 sm:p-9">
          <p className="mb-5 text-[9px] tracking-[0.3em] text-[#ffc6aa]/70 uppercase">Confirmed</p>
          <DialogTitle className="font-display text-2xl leading-tight tracking-[0.03em] uppercase sm:text-3xl">
            You’re on the list.
          </DialogTitle>
          <DialogDescription className="mt-3 text-sm leading-6 text-white/55 sm:text-base">
            Be the first to know when the collection launches.
          </DialogDescription>

          <div className="my-7 h-px bg-white/10" />

          <p className="mb-4 text-xs tracking-[0.18em] text-white/45 uppercase">You’ll receive:</p>
          <ul className="space-y-4">
            {benefits.map((benefit, index) => (
              <motion.li
                key={benefit}
                initial={reduceMotion ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  delay: 0.25 + index * 0.1,
                  duration: 0.45,
                }}
                className="flex items-center gap-3 text-sm text-white/80"
              >
                <CircleCheck className="size-5 shrink-0 text-[#ffc3a3]" strokeWidth={1.6} />
                <span>{benefit}</span>
              </motion.li>
            ))}
          </ul>

          <div className="mt-8  border-white/10 pt-6">
            <p className="mb-3 text-center text-sm font-semibold tracking-[0.24em] text-white/35 uppercase">
              Follow me on
            </p>
            <SocialLinks />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
