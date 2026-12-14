// Gera supabase/seed.sql a partir da base demonstrativa (src/data/demo-catalog.ts).
// Requer Node 22.18+ (lê TypeScript nativamente). Uso: npm run seed:generate
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DEMO_MARKETPLACES, DEMO_OFFERS, DEMO_PRODUCTS } from "../src/data/demo-catalog.ts";
import { CATEGORIES } from "../src/lib/categories.ts";

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const lines = [
  "-- PC FINDER — base demonstrativa (PREÇOS ILUSTRATIVOS). Gerado por scripts/generate-seed.mjs.",
  "-- Execute depois de schema.sql. Ofertas sem URL e marcadas como source = 'demo'.",
  "begin;",
  "insert into public.categories (id, label) values",
  CATEGORIES.map((c) => `  (${q(c.id)}, ${q(c.label)})`).join(",\n") + "\non conflict (id) do update set label = excluded.label;",
  "insert into public.marketplaces (id, name, is_demo) values",
  DEMO_MARKETPLACES.map((m) => `  (${q(m.id)}, ${q(m.name)}, true)`).join(",\n") + "\non conflict (id) do nothing;",
  "insert into public.products (slug, name, brand, model, category_id, specs, attrs, keywords, source, fingerprint) values",
  DEMO_PRODUCTS.map(
    (p) =>
      `  (${q(p.slug)}, ${q(p.name)}, ${q(p.brand)}, ${q(p.model)}, ${q(p.category)}, ${q(JSON.stringify(p.specs))}::jsonb, ${q(
        JSON.stringify(p.attrs),
      )}::jsonb, array[${p.keywords.map(q).join(", ")}]::text[], 'demo', ${q(`${norm(p.brand)}|${norm(p.model)}`)})`,
  ).join(",\n") + "\non conflict (slug) do nothing;",
  "insert into public.offers (product_id, marketplace_id, external_id, price, condition, seller, url, availability, source, updated_at) values",
  DEMO_OFFERS.map(
    (o) =>
      `  ((select id from public.products where slug = ${q(o.productId)}), ${q(o.marketplaceId)}, ${q(o.id)}, ${o.price}, ${q(o.condition)}, ${q(
        o.seller,
      )}, null, ${q(o.availability)}, 'demo', ${q(o.updatedAt)})`,
  ).join(",\n") + "\non conflict (marketplace_id, external_id) do nothing;",
  "commit;",
  "",
];

const out = fileURLToPath(new URL("../supabase/seed.sql", import.meta.url));
writeFileSync(out, lines.join("\n"));
console.log(`seed.sql gerado: ${DEMO_PRODUCTS.length} produtos, ${DEMO_OFFERS.length} ofertas.`);
