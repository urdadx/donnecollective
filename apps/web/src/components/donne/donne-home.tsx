import { ArrowRight, ArrowUp, X } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { addProductToCart, useCart, type StoreProduct } from "@/lib/cart";
import { isColorSoldOut, isProductSoldOut } from "@/lib/stock";
import { useSwipeToClose } from "@/lib/use-swipe-to-close";
import {
  BRAND,
  BRAND_SHORT,
  HERO_IMAGE,
  SOCIAL_LINKS,
  formatPrice,
  imageUrl,
  responsiveImage,
} from "@/lib/shop";
import { trpc } from "@/utils/trpc";

import BagDrawer from "./bag-drawer";
import { Photo } from "./photo";
import NewsletterPopup from "./newsletter-popup";
import { OfferBanner, PriceTag } from "./offer-banner";
import ProductViewer from "./product-viewer";
import { SocialIcon } from "./social-icons";
import aboutImage from "@/assets/about.webp";
import "./donne.css";
import "./stock.css";
import "./donne-extras.css";
import "./offer.css";


const NAV_LINKS = [
  { label: "SHOP", href: "#collection" },
  { label: "ABOUT", href: "#about" },
  { label: "CONTACT", href: "#contact" },
];

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.8 4.7a5.7 5.7 0 0 0-8.1 0L12 5.4l-.7-.7a5.7 5.7 0 0 0-8.1 8.1l.7.7L12 21l8.1-7.5.7-.7a5.7 5.7 0 0 0 0-8.1Z" />
    </svg>
  );
}

function SiteHeader({ onOpenMenu, onOpenBag }: { onOpenMenu: () => void; onOpenBag: () => void }) {
  const bagCount = useCart().reduce((sum, line) => sum + line.quantity, 0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => {
      // While an overlay pins the page (lib/scroll-lock), scrollY reads 0; keep the header as it was.
      if (document.body.style.position === "fixed") return;
      setScrolled(window.scrollY > window.innerHeight * 0.72);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
      <button className="menu-toggle" type="button" aria-controls="mobile-menu" onClick={onOpenMenu}>
        <span />
        <span />
        <span className="sr-only">Open menu</span>
      </button>
      <a className="wordmark" href="#top" aria-label={`${BRAND} home`}>
        {BRAND_SHORT}
      </a>
      <nav className="desktop-nav" aria-label="Primary navigation">
        {NAV_LINKS.map((link) => (
          <a key={link.label} href={link.href}>
            {link.label}
          </a>
        ))}
      </nav>
      <div className="header-utility">
        <a className="icon-button" href="#contact" aria-label={`Contact ${BRAND}`}>
          <HeartIcon />
        </a>
        <button className="bag-toggle" type="button" aria-haspopup="dialog" onClick={onOpenBag}>
          CART (<span key={bagCount} className="bag-toggle__count">{bagCount}</span>)
        </button>
      </div>
    </header>
  );
}

function MobileMenu({
  open,
  onClose,
  onOpenBag,
}: {
  open: boolean;
  onClose: () => void;
  onOpenBag: () => void;
}) {
  const bagCount = useCart().reduce((sum, line) => sum + line.quantity, 0);
  const menuRef = useRef<HTMLDivElement>(null);
  // The menu drops down from the top, so a swipe up puts it away.
  useSwipeToClose(menuRef, { direction: "up", enabled: open, onClose });
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div
      ref={menuRef}
      className={`mobile-menu${open ? " is-open" : ""}`}
      id="mobile-menu"
      aria-hidden={!open}
    >
      <button className="mobile-menu__close" type="button" aria-label="Close menu" onClick={onClose}>
        CLOSE <X className="donne-icon" aria-hidden="true" />
      </button>
      <nav aria-label="Mobile navigation">
        {NAV_LINKS.map((link) => (
          <a key={link.label} href={link.href} onClick={onClose}>
            {link.label}
          </a>
        ))}
        {/* On phones the cart lives here instead of in the header. */}
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => {
            onClose();
            onOpenBag();
          }}
        >
          CART ({bagCount})
        </button>
      </nav>
      <div className="mobile-menu__meta">
        <span>{BRAND}</span>
        <span className="mobile-menu__social">
          {SOCIAL_LINKS.map((link) => (
            <a
              key={link.network}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${BRAND} on ${link.label} (${link.handle})`}
            >
              <SocialIcon network={link.network} />
            </a>
          ))}
        </span>
      </div>
    </div>
  );
}

const HERO_LINES = [
  "For those who like their everyday a little less ordinary.",
  "Discover clothing that brings something different to the wardrobe.",
];

function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <img
        {...responsiveImage(HERO_IMAGE, [800, 1200, 1600, 2000], "100vw")}
        alt={`${BRAND} campaign look`}
        fetchPriority="high"
      />
      <div className="hero__wash" />
      <div className="hero__copy">
        <h1 id="hero-title" className="hero__eyebrow">
          THE NEW COLLECTION
        </h1>
        <p className="hero__description">
          {HERO_LINES[0]}
          <br />
          {HERO_LINES[1]}
        </p>
        <a className="hero__button" href="#collection">
          SHOP NOW
        </a>
      </div>
    </section>
  );
}

// Cards are one per row on phones, two on tablets and three on wider screens.
// Capped at 900px: sharper than that is invisible on a card, even on 3x phone screens.
const CARD_WIDTHS = [400, 600, 900];
const CARD_SIZES = "(max-width: 700px) 100vw, (max-width: 1000px) 50vw, 33vw";

// The first cards load straight away rather than lazily: Safari only starts a lazy photo when it is
// almost on screen, and the in-app browsers of Snapchat and Instagram may never start one at all,
// leaving grey frames. Card photos are small (~50 KB), so a dozen up front is cheap.
const EAGER_CARDS = 12;

function ProductCard({
  product,
  onOpen,
  eager = false,
}: {
  product: StoreProduct;
  onOpen: () => void;
  eager?: boolean;
}) {
  const src = imageUrl(product.image);
  // A second photo, when there is one, slides in on hover.
  const altImage = product.images?.[0] ?? product.colors?.[1]?.image;
  const alt = responsiveImage(altImage, CARD_WIDTHS, CARD_SIZES);
  const soldOut = isProductSoldOut(product);

  return (
    <article className={`product${soldOut ? " is-sold-out" : ""}`}>
      <button
        type="button"
        className={`product__media${alt ? " has-alt" : ""}`}
        aria-label={`View ${product.name}`}
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        {src ? (
          <Photo
            image={product.image}
            widths={CARD_WIDTHS}
            sizes={CARD_SIZES}
            alt={product.name}
            loading={eager ? "eager" : "lazy"}
          />
        ) : (
          <div className="product__placeholder" />
        )}
        {alt ? (
          <img className="product__alt" {...alt} alt="" loading="lazy" decoding="async" />
        ) : null}
        {soldOut ? <span className="product__sold-out">SOLD OUT</span> : null}
        <span className="product__peek" aria-hidden="true">
          VIEW <ArrowRight className="donne-icon" aria-hidden="true" />
        </span>
      </button>
      <div className="product__meta">
        <h3>{product.name.toUpperCase()}</h3>
        <span>
          {soldOut ? (
            "SOLD OUT"
          ) : (
            <PriceTag
              priceMinor={product.priceMinor}
              regularPriceMinor={product.regularPriceMinor}
              currency={product.currency}
            />
          )}
        </span>
      </div>
      {product.colors && product.colors.length > 0 ? (
        <ul
          className="product__swatches"
          aria-label={`Colours: ${product.colors.map((c) => (isColorSoldOut(product, c.name) ? `${c.name} (sold out)` : c.name)).join(", ")}`}
        >
          {product.colors.map((color) => {
            const colorSoldOut = isColorSoldOut(product, color.name);
            return (
              <li
                key={color.name}
                style={{ background: color.hex }}
                title={colorSoldOut ? `${color.name} (sold out)` : color.name}
                className={colorSoldOut ? "is-sold-out" : undefined}
              />
            );
          })}
        </ul>
      ) : null}
    </article>
  );
}

function Collection({ onOpen }: { onOpen: (product: StoreProduct) => void }) {
  const products = useQuery(trpc.products.list.queryOptions());

  return (
    <section className="collection" id="collection">
      {/* Endless marquee: two identical halves, the track slides by one half and repeats. */}
      <div className="section-heading section-heading--marquee">
        <h2 className="sr-only">New arrivals</h2>
        <div className="marquee" aria-hidden="true">
          <div className="marquee__track">
            {[0, 1].map((half) => (
              <div className="marquee__group" key={half}>
                {Array.from({ length: 4 }, (_, i) => (
                  <span key={i}>
                    NEW ARRIVALS <span className="marquee__star">✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {products.data && products.data.length === 0 ? (
        <p className="collection__empty">New pieces are on their way.</p>
      ) : (
        <div className="product-grid" aria-busy={products.isPending}>
          {products.data
            ? products.data.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  eager={index < EAGER_CARDS}
                  onOpen={() => onOpen(product)}
                />
              ))
            : Array.from({ length: 6 }, (_, i) => (
                <article key={i} className="product" aria-hidden="true">
                  <a tabIndex={-1}>
                    <div className="product__placeholder" />
                  </a>
                </article>
              ))}
        </div>
      )}
    </section>
  );
}

function Contact() {
  const [status, setStatus] = useState("");
  const submit = useMutation(trpc.contact.submit.mutationOptions());

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    const field = (name: string) => String(data.get(name) ?? "");
    setStatus("");
    submit.mutate(
      {
        name: field("name"),
        email: field("email"),
        message: field("message"),
        website: field("website"),
      },
      {
        onSuccess: () => {
          setStatus(`Thank you. Your message has been received — the ${BRAND} team will be in touch.`);
          form.reset();
        },
        onError: () => {
          setStatus("Sorry, your message couldn't be sent. Please try again in a moment.");
        },
      },
    );
  };

  return (
    <section className="contact" id="contact">
      <div>
        <h2>Get in touch.</h2>
        <p className="contact__intro">
          Questions about sizing, orders or private appointments.
        </p>
      </div>
      <form className="contact__form" onSubmit={onSubmit} noValidate>
        <div className="contact__row">
          <div className="contact__field">
            <label htmlFor="contact-name">Name</label>
            <input id="contact-name" name="name" autoComplete="name" placeholder="YOUR NAME" required />
          </div>
          <div className="contact__field">
            <label htmlFor="contact-email">Email address</label>
            <input
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="YOUR EMAIL ADDRESS"
              required
            />
          </div>
        </div>
        <div className="contact__field">
          <label htmlFor="contact-message">Message</label>
          <textarea id="contact-message" name="message" placeholder="YOUR MESSAGE" rows={3} required />
        </div>
        {/* Honeypot for spam bots; hidden from people and screen readers. */}
        <input className="contact__trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <div className="contact__submit">
          <button type="submit" disabled={submit.isPending}>
            {submit.isPending ? "SENDING…" : "SEND"} <ArrowRight className="donne-icon" aria-hidden="true" />
          </button>
          <p className="contact__status" role="status">
            {status}
          </p>
        </div>
      </form>
    </section>
  );
}

const ABOUT_PARAGRAPHS = [
  "DONNÉ was born out of an appreciation for good clothes, personal style and the little details that make getting dressed interesting.",
  "We believe everyday clothing doesn’t have to be ordinary. Sometimes it’s the fit, a particular colour, an unexpected detail or the way a familiar piece is put together that makes all the difference.",
  "Our approach is simple: take everyday essentials and give them a little more character. We’re drawn to thoughtful design, interesting colour combinations, considered fits and pieces that feel just as good to wear as they look.",
  "DONNÉ is also inspired by the way people have dressed across generations. There’s something about the confidence and individuality in the way people once approached everyday style that we find interesting. We like bringing elements of that sensibility into a more contemporary wardrobe.",
  "We’re still growing, experimenting and finding our voice. Every collection is an opportunity to explore something new while staying true to what we believe clothing can be.",
];

// Photo beside the brand story: free Pexels stock (pexels.com/photo/40834167, bougainvillea), a stand-in until
// there's brand photography for it.
const ABOUT_IMAGE = aboutImage;

function About() {
  const [lead, ...rest] = ABOUT_PARAGRAPHS;
  return (
    <section className="about" id="about" aria-labelledby="about-title">
      <div className="about__media">
        <Photo
          image={ABOUT_IMAGE}
          widths={[1200]}
          sizes="(max-width: 800px) 100vw, 50vw"
          alt="Bougainvillea climbing a sunlit white wall"
        />
      </div>
      <div className="about__copy">
        <h2 id="about-title" className="about__title">
          ABOUT DONNÉ
        </h2>
        <p className="about__lead">{lead}</p>
        <div className="about__body">
          {rest.map((text) => (
            <p key={text.slice(0, 24)}>{text}</p>
          ))}
        </div>
        <p className="about__signoff">
          <span>This is DONNÉ.</span>
          <em>Everyday, differently.</em>
        </p>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__top">
        <div>
          <p className="site-footer__label">FOLLOW ALONG</p>
          <ul className="site-footer__social">
            {SOCIAL_LINKS.map((link) => (
              <li key={link.network}>
                <a href={link.href} target="_blank" rel="noopener noreferrer">
                  <SocialIcon network={link.network} />
                  <span>
                    {link.label.toUpperCase()} <small>{link.handle}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <nav aria-label="Footer">
          <p className="site-footer__label">SHOP</p>
          {NAV_LINKS.map((link) => (
            <a key={link.label} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
      </div>
      {/* Each letter hops on hover. */}
      <p className="site-footer__mark" aria-label={BRAND}>
        {[...BRAND].map((letter, i) =>
          letter === " " ? (
            <span key={i} className="site-footer__space" aria-hidden="true" />
          ) : (
            <span key={i} aria-hidden="true" style={{ animationDelay: `${i * 70}ms` }}>
              {letter}
            </span>
          ),
        )}
      </p>
      <div className="site-footer__legal">
        <span>
          © {new Date().getFullYear()} {BRAND}
        </span>
        <a href="#top">
          BACK TO TOP <ArrowUp className="donne-icon" aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}

// In-page links (SHOP, ABOUT, CONTACT, the wordmark, SHOP NOW) glide to their section instead
// of jumping. Sections stop below the fixed header (see scroll-margin-top in donne.css). The
// skip link keeps the browser's own jump, which also moves keyboard focus.
function useSmoothSectionLinks() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      const id = link?.getAttribute("href")?.slice(1);
      if (!link || !id || link.classList.contains("skip-link")) return;
      const section = document.getElementById(id);
      if (!section) return;
      event.preventDefault();
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      if (window.location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
}

export default function DonneHome() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const openBag = useCallback(() => setBagOpen(true), []);
  const closeBag = useCallback(() => setBagOpen(false), []);
  const [viewing, setViewing] = useState<StoreProduct | null>(null);
  const closeViewer = useCallback(() => setViewing(null), []);
  useSmoothSectionLinks();

  return (
    <div className="donne">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <OfferBanner />
      <SiteHeader onOpenMenu={() => setMenuOpen(true)} onOpenBag={openBag} />
      <BagDrawer open={bagOpen} onClose={closeBag} />
      <ProductViewer
        product={viewing}
        onClose={closeViewer}
        onAddToCart={(product, color, size) => {
          addProductToCart(product, color, size);
          setViewing(null);
          openBag();
        }}
      />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} onOpenBag={openBag} />
      <main id="main">
        <Hero />
        <Collection onOpen={setViewing} />
        <Contact />
        <About />
      </main>
      <SiteFooter />
      <NewsletterPopup paused={bagOpen || menuOpen || viewing !== null} />
    </div>
  );
}
