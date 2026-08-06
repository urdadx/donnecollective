import { cn } from "@donnecollective/ui/lib/utils";
import type { ComponentProps } from "react";

interface SocialLinksProps {
  variant?: "cards" | "icons";
  className?: string;
}

function TikTokIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <path d="M15 3v11.2a4.6 4.6 0 1 1-3.8-4.52" />
      <path d="M15 3c.45 2.7 2.05 4.2 4.5 4.5" />
    </svg>
  );
}

function InstagramIcon(props: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

const socials = [
  { label: "TikTok", href: "https://www.tiktok.com/@shopdonne.co", icon: TikTokIcon },
  {
    label: "Instagram",
    href: "https://www.instagram.com/shopdonne.co?igsh=Z3lxMHZ6Nnc0cThp&utm_source=qr",
    icon: InstagramIcon,
  },
];

export default function SocialLinks({ variant = "cards", className }: SocialLinksProps) {
  return (
    <div className={cn(variant === "cards" ? "grid grid-cols-2 gap-2" : "flex gap-2", className)}>
      {socials.map(({ label, href, icon: Icon }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={`Follow us on ${label}`}
          className={cn(
            "group border border-white/12 bg-white/6 text-white/60 transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-[0.97]",
            variant === "cards"
              ? "flex flex-col items-center justify-center gap-2 rounded-2xl px-2 py-3.5"
              : "grid size-8 place-items-center rounded-full",
          )}
        >
          <Icon
            className={cn(
              "transition group-hover:scale-110",
              variant === "cards" ? "size-5" : "size-3.5",
            )}
          />
          {variant === "cards" && (
            <span className="text-[8px] tracking-[0.14em] uppercase">{label}</span>
          )}
        </a>
      ))}
    </div>
  );
}
