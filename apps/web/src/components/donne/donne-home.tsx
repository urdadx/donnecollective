import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { addProductToCart, needsColorChoice, useCart, type StoreProduct } from "@/lib/cart";
import { HERO_IMAGE, formatPrice, imageUrl } from "@/lib/shop";
import { trpc } from "@/utils/trpc";

import BagDrawer from "./bag-drawer";
import ProductViewer from "./product-viewer";
import "./donne.css";


const NAV_LINKS = [
  { label: "SHOP", href: "#collection" },
  { label: "ABOUT", href: "#contact" },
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
    const update = () => setScrolled(window.scrollY > window.innerHeight * 0.72);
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
      <a className="wordmark" href="#top" aria-label="Donne home">
        DONNE
      </a>
      <nav className="desktop-nav" aria-label="Primary navigation">
        {NAV_LINKS.map((link) => (
          <a key={link.label} href={link.href}>
            {link.label}
          </a>
        ))}
      </nav>
      <div className="header-utility">
        <a className="icon-button" href="#contact" aria-label="Contact Donne">
          <HeartIcon />
        </a>
        <button className="bag-toggle" type="button" aria-haspopup="dialog" onClick={onOpenBag}>
          CART ({bagCount})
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
    <div className={`mobile-menu${open ? " is-open" : ""}`} id="mobile-menu" aria-hidden={!open}>
      <button className="mobile-menu__close" type="button" aria-label="Close menu" onClick={onClose}>
        CLOSE <span>×</span>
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
        <span>DONNE</span>
        <span>SHIPPING: WORLDWIDE</span>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="hero" id="top" aria-label="Donne new collection">
      <img src={HERO_IMAGE} alt="Donne editorial look in red against a blue sky" fetchPriority="high" />
      <div className="hero__wash" />
      <div className="hero__copy">
        <span>THE NEW COLLECTION</span>
        <h1>DONNE</h1>
        <a className="hero__button" href="#collection">
          SHOP NOW
        </a>
      </div>
    </section>
  );
}

function ProductCard({
  product,
  onOpen,
  onAddedToCart,
}: {
  product: StoreProduct;
  onOpen: () => void;
  onAddedToCart: () => void;
}) {
  const src = imageUrl(product.image);

  return (
    <article className="product">
      {/* Sibling buttons: the photo opens the viewer, the bar over it adds to the cart. */}
      <div className="product__frame">
        <button
          type="button"
          className="product__media"
          aria-label={`View ${product.name}`}
          aria-haspopup="dialog"
          onClick={onOpen}
        >
          {src ? (
            <img src={src} alt={product.name} loading="lazy" />
          ) : (
            <div className="product__placeholder" />
          )}
        </button>
        {needsColorChoice(product) ? (
          // Pieces with colours open the viewer so the shopper picks one first.
          <button
            type="button"
            className="product__add"
            aria-label={`Choose a colour for ${product.name}`}
            aria-haspopup="dialog"
            onClick={onOpen}
          >
            CHOOSE COLOUR
          </button>
        ) : (
          <button
            type="button"
            className="product__add"
            aria-label={`Add ${product.name} to cart`}
            onClick={() => {
              addProductToCart(product);
              onAddedToCart();
            }}
          >
            ADD TO CART
          </button>
        )}
      </div>
      <div className="product__meta">
        <h3>{product.name.toUpperCase()}</h3>
        <span>{formatPrice(product.priceMinor, product.currency)}</span>
      </div>
      {product.colors && product.colors.length > 0 ? (
        <ul
          className="product__swatches"
          aria-label={`Colours: ${product.colors.map((c) => c.name).join(", ")}`}
        >
          {product.colors.map((color) => (
            <li key={color.name} style={{ background: color.hex }} title={color.name} />
          ))}
        </ul>
      ) : null}
    </article>
  );
}

function Collection({
  onAdded,
  onOpen,
}: {
  onAdded: () => void;
  onOpen: (product: StoreProduct) => void;
}) {
  const products = useQuery(trpc.products.list.queryOptions());

  return (
    <section className="collection" id="collection">
      <div className="section-heading">
        <h2>NEW ARRIVALS</h2>
        <a className="text-link" href="#collection">
          VIEW ALL PIECES
        </a>
      </div>
      {products.data && products.data.length === 0 ? (
        <p className="collection__empty">New pieces are on their way.</p>
      ) : (
        <div className="product-grid" aria-busy={products.isPending}>
          {products.data
            ? products.data.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpen={() => onOpen(product)}
                  onAddedToCart={onAdded}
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
          setStatus("Thank you. Your message has been received — the Donne studio will be in touch.");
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
            {submit.isPending ? "SENDING…" : "SEND"} <span aria-hidden="true">→</span>
          </button>
          <p className="contact__status" role="status">
            {status}
          </p>
        </div>
      </form>
    </section>
  );
}

export default function DonneHome() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const openBag = useCallback(() => setBagOpen(true), []);
  const closeBag = useCallback(() => setBagOpen(false), []);
  const [viewing, setViewing] = useState<StoreProduct | null>(null);
  const closeViewer = useCallback(() => setViewing(null), []);

  return (
    <div className="donne">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader onOpenMenu={() => setMenuOpen(true)} onOpenBag={openBag} />
      <BagDrawer open={bagOpen} onClose={closeBag} />
      <ProductViewer
        product={viewing}
        onClose={closeViewer}
        onAddToCart={(product, color) => {
          addProductToCart(product, color);
          setViewing(null);
          openBag();
        }}
      />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} onOpenBag={openBag} />
      <main id="main">
        <Hero />
        <Collection onAdded={openBag} onOpen={setViewing} />
        <Contact />
      </main>
    </div>
  );
}
