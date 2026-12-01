-- Placeholder products (Unsplash photos) so the storefront has something to show.
-- Safe to re-run; edit or delete them from /admin.
INSERT OR IGNORE INTO product (id, name, description, price_minor, currency, image, sizes, status, sort_order) VALUES
  ('seed-layered-set', 'The Layered Set', 'Relaxed layers in breathable cotton.', 85000, 'GHS', 'https://images.unsplash.com/photo-1790455964599-965493fa6fa6?auto=format&fit=crop&w=900&q=80', 'S, M, L', 'published', 1),
  ('seed-sculpted-column', 'Sculpted Column', 'A high-waisted column trouser with a sculpted line.', 64000, 'GHS', 'https://images.unsplash.com/photo-1652184513381-9755426e7fd2?auto=format&fit=crop&w=900&q=80', 'XS, S, M, L', 'published', 2),
  ('seed-wrapped-look', 'The Wrapped Look', 'Soft tailoring that wraps and ties at the waist.', 92000, 'GHS', 'https://images.unsplash.com/photo-1776273920158-510b171e936f?auto=format&fit=crop&w=900&q=80', 'S, M, L, XL', 'published', 3),
  ('seed-statement-form', 'Statement Form', 'An oversized shirt over a fluid dress.', 78000, 'GHS', 'https://images.unsplash.com/photo-1651828855150-ba40f6870a53?auto=format&fit=crop&w=900&q=80', 'S, M, L', 'published', 4),
  ('seed-soft-tailoring', 'Soft Tailoring', 'A long camel coat over a knit column.', 120000, 'GHS', 'https://images.unsplash.com/photo-1618244972963-dbee1a7edc95?auto=format&fit=crop&w=900&q=80', 'S, M, L', 'published', 5),
  ('seed-day-dress', 'The Day Dress', 'A printed mesh dress with flared sleeves.', 70000, 'GHS', 'https://images.unsplash.com/photo-1785698549435-af3c955536c0?auto=format&fit=crop&w=900&q=80', 'XS, S, M', 'published', 6);
