import { CATEGORY_LABEL } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import { fuzzyEquals, normalizeText } from "@/lib/text";
import type { Catalog, CategoryId, ConditionFilter, Offer, Product, Resolution, SortKey } from "@/lib/types";
import { parseQuery, type ParsedQuery } from "./parser";

export interface SearchFilters {
  q: string;
  min?: number | null;
  max?: number | null;
  cond?: ConditionFilter | null;
  cat?: CategoryId | null;
  brand?: string | null;
  market?: string | null;
  sort?: SortKey;
  /** Filtros de especificação da interface (sobrepõem o que foi interpretado do texto). */
  specs?: { resolution?: Resolution; refreshHz?: number; sizeIn?: number };
}

export interface SearchResult {
  product: Product;
  /** Ofertas que atendem aos filtros, em ordem crescente de preço. */
  offers: Offer[];
  best: Offer;
  score: number;
  /** Economia da melhor oferta em relação à média das ofertas novas do produto (0–1). */
  value: number;
  matched: string[];
  missing: string[];
}

export interface AlertSuggestion {
  productId: string;
  targetPrice: number;
  condition: ConditionFilter;
}

export interface SearchResponse {
  parsed: ParsedQuery;
  results: SearchResult[];
  notes: string[];
  alertSuggestion: AlertSuggestion | null;
}

interface IndexedProduct {
  product: Product;
  tokens: Set<string>;
  tokenList: string[];
  name: string;
  offers: Offer[];
  newRef: number | null;
}

const RES_LABEL: Record<Resolution, string> = { hd: "HD", fhd: "Full HD", qhd: "QHD", "4k": "4K" };
const indexCache = new WeakMap<Catalog, IndexedProduct[]>();

function buildIndex(catalog: Catalog): IndexedProduct[] {
  const cached = indexCache.get(catalog);
  if (cached) return cached;
  const byProduct = new Map<string, Offer[]>();
  for (const o of catalog.offers) {
    if (o.availability !== "disponivel") continue;
    byProduct.set(o.productId, [...(byProduct.get(o.productId) ?? []), o]);
  }
  const index = catalog.products.map((product): IndexedProduct => {
    const text = [
      product.name,
      product.brand,
      product.model,
      CATEGORY_LABEL[product.category],
      ...product.specs.map(([, v]) => v),
      ...product.keywords,
    ].join(" ");
    const base = normalizeText(text).split(" ");
    const extra: string[] = [];
    for (const t of base) {
      const unit = t.match(/^(\d+(?:\.\d+)?)(gb|tb|hz|mhz|pol|mah)$/);
      if (unit) extra.push(unit[1]);
    }
    const tokenList = [...new Set([...base, ...extra])].filter(Boolean);
    const offers = (byProduct.get(product.id) ?? []).sort((a, b) => a.price - b.price);
    const news = offers.filter((o) => o.condition === "novo");
    return {
      product,
      tokens: new Set(tokenList),
      tokenList,
      name: normalizeText(product.name),
      offers,
      newRef: news.length ? news.reduce((s, o) => s + o.price, 0) / news.length : null,
    };
  });
  indexCache.set(catalog, index);
  return index;
}

interface Relax {
  specs: boolean;
  price: boolean;
  condition: boolean;
}

function brandMatches(product: Product, brand: string): boolean {
  const b = normalizeText(brand);
  return normalizeText(product.brand) === b || product.keywords.some((k) => normalizeText(k) === b);
}

function matchModelToken(entry: IndexedProduct, token: string): boolean {
  if (entry.tokens.has(token)) return true;
  return token.length >= 4 && entry.tokenList.some((t) => t.startsWith(token) && /^\d+[a-z]{1,3}$/.test(t));
}

function matchTextToken(entry: IndexedProduct, token: string): number {
  if (entry.tokens.has(token)) return 3;
  if (token.length >= 3 && entry.tokenList.some((t) => t.startsWith(token))) return 2;
  if (entry.tokenList.some((t) => fuzzyEquals(token, t))) return 2;
  return 0;
}

const QUALIFIERS = new Set(["ti", "super", "xt", "xtx", "pro", "max", "plus", "ultra", "fe"]);

function evaluate(
  entry: IndexedProduct,
  parsed: ParsedQuery,
  filters: SearchFilters,
  relax: Relax,
): SearchResult | null {
  const { product } = entry;
  if (filters.cat && product.category !== filters.cat) return null;
  if (filters.brand && product.brand !== filters.brand) return null;
  if (parsed.categories.length && !parsed.categories.includes(product.category)) return null;
  if (parsed.brands.length && !parsed.brands.some((b) => brandMatches(product, b))) return null;
  if (!parsed.modelTokens.every((t) => matchModelToken(entry, t))) return null;

  let score = 0;
  let textHits = 0;
  for (const t of parsed.textTokens) {
    const s = matchTextToken(entry, t);
    if (s) {
      textHits++;
      score += s * 3;
    }
  }
  if (parsed.textTokens.length && textHits < Math.ceil(parsed.textTokens.length / 2)) return null;

  const matched: string[] = [];
  const missing: string[] = [];
  const { specs } = parsed;
  const { attrs } = product;
  if (specs.resolution && attrs.resolution) {
    (attrs.resolution === specs.resolution ? matched : missing).push(RES_LABEL[specs.resolution]);
  }
  if (specs.refreshHz && attrs.refreshHz) {
    (attrs.refreshHz >= specs.refreshHz ? matched : missing).push(`${specs.refreshHz}Hz+`);
  }
  if (specs.sizeIn && attrs.sizeIn) {
    (Math.abs(attrs.sizeIn - specs.sizeIn) <= 0.5 ? matched : missing).push(
      `${String(specs.sizeIn).replace(".", ",")} pol`,
    );
  }
  if (!relax.specs && missing.length && !matched.length) return null;

  const cond = filters.cond && filters.cond !== "qualquer" ? filters.cond : relax.condition ? null : parsed.condition;
  const min = filters.min ?? (relax.price ? null : parsed.priceMin);
  const max = filters.max ?? (relax.price ? null : parsed.priceMax);
  const offers = entry.offers.filter(
    (o) =>
      (!cond || cond === "qualquer" || o.condition === cond) &&
      (min == null || o.price >= min) &&
      (max == null || o.price <= max) &&
      (!filters.market || o.marketplaceId === filters.market),
  );
  if (!offers.length) return null;

  if (parsed.categories.includes(product.category)) score += 30;
  if (parsed.impliedCategories.includes(product.category)) score += 20;
  if (parsed.brands.length) score += 20;
  score += parsed.modelTokens.length * 15;
  score += matched.length * 10 - missing.length * 6;
  if (parsed.usage === "jogos" && product.keywords.includes("gamer")) score += 6;
  if (parsed.usage === "trabalho" && product.keywords.some((k) => k === "trabalho" || k === "estudo" || k === "escritorio")) score += 6;
  if (parsed.modelTokens.length || parsed.textTokens.length) {
    const queryTokens = new Set([...parsed.modelTokens, ...parsed.textTokens]);
    const extraQualifiers = normalizeText(product.model)
      .split(" ")
      .filter((t) => QUALIFIERS.has(t) && !queryTokens.has(t)).length;
    score -= extraQualifiers * 5;
    const phrase = normalizeText(parsed.raw);
    if (phrase && entry.name.includes(phrase)) score += 12;
  }

  const best = offers[0];
  const value = entry.newRef ? (entry.newRef - best.price) / entry.newRef : 0;
  return { product, offers, best, score, value, matched, missing };
}

const SORTERS: Record<SortKey, (a: SearchResult, b: SearchResult) => number> = {
  relevancia: (a, b) => b.score - a.score || a.best.price - b.best.price,
  "menor-preco": (a, b) => a.best.price - b.best.price,
  "maior-preco": (a, b) => b.best.price - a.best.price,
  "custo-beneficio": (a, b) => b.value - a.value || a.best.price - b.best.price,
};

export function search(catalog: Catalog, filters: SearchFilters): SearchResponse {
  const parsed = parseQuery(filters.q ?? "");
  if (filters.specs) parsed.specs = { ...parsed.specs, ...filters.specs };
  const index = buildIndex(catalog);
  const run = (relax: Relax) =>
    index.map((e) => evaluate(e, parsed, filters, relax)).filter((r): r is SearchResult => r !== null);

  const relax: Relax = { specs: false, price: false, condition: false };
  const notes: string[] = [];
  let results = run(relax);

  const hasSpecs = Object.keys(parsed.specs).length > 0;
  if (!results.length && hasSpecs) {
    relax.specs = true;
    results = run(relax);
    if (results.length) notes.push("Nenhum produto atende a todas as especificações. Mostrando os mais próximos.");
  }
  const priceLimit = filters.max ?? parsed.priceMax;
  const priceSet = filters.min != null || filters.max != null || parsed.priceMin != null || parsed.priceMax != null;
  let alertSuggestion: AlertSuggestion | null = null;
  if (!results.length && priceSet && filters.min == null && filters.max == null) {
    relax.price = true;
    results = run(relax);
    if (results.length) {
      notes.push(
        priceLimit != null
          ? `Nenhuma oferta até ${formatPrice(priceLimit)}. Mostrando as opções mais próximas, acima do orçamento.`
          : "Nenhuma oferta na faixa de preço pedida. Mostrando as opções mais próximas.",
      );
      results.sort(SORTERS["menor-preco"]);
      if (priceLimit != null) {
        const cond = filters.cond ?? parsed.condition ?? "qualquer";
        alertSuggestion = { productId: results[0].product.id, targetPrice: priceLimit, condition: cond };
      }
      return { parsed, results, notes, alertSuggestion };
    }
  }
  if (!results.length && parsed.condition && parsed.condition !== "qualquer" && !filters.cond) {
    relax.condition = true;
    results = run(relax);
    if (results.length) {
      notes.push(
        `Nenhuma oferta ${parsed.condition === "novo" ? "nova" : "usada"} encontrada. Mostrando outras condições.`,
      );
    }
  }

  const sort = filters.sort && filters.sort !== "relevancia" ? filters.sort : (parsed.sortHint ?? "relevancia");
  results.sort(SORTERS[sort]);
  return { parsed, results, notes, alertSuggestion };
}
