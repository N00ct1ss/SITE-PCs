import { rateOffer, RATING_LABEL, type Rating } from "@/lib/analysis";
import { formatPrice } from "@/lib/format";
import type { LiveCondition, RawOffer } from "@/lib/integrations/types";
import { detectBrands, type ParsedQuery } from "@/lib/search/parser";
import { normalizeText } from "@/lib/text";
import type { CategoryId, ConditionFilter, Offer, Resolution, SortKey } from "@/lib/types";
import { analyzeTitle, conditionFromTitle, flagsFor, hasModelToken, matchesCategory, modelIdentity, textTokenScore } from "./normalize";

export interface SpecFilters {
  resolution?: Resolution;
  refreshHz?: number;
  sizeIn?: number;
}

export interface LiveFilters {
  min?: number | null;
  max?: number | null;
  cond?: ConditionFilter | null;
  brand?: string | null;
  source?: string | null;
  /** Categoria escolhida na interface (filtra também os anúncios reais). */
  cat?: CategoryId | null;
  sort?: SortKey;
  specs?: SpecFilters;
}

export interface LiveOffer extends RawOffer {
  id: string;
  condition: LiveCondition;
  rating: Rating;
  ratingLabel: string;
  missing: string[];
}

export interface LiveGroup {
  key: string;
  name: string;
  offers: LiveOffer[];
  best: LiveOffer;
  minPrice: number;
  maxPrice: number;
  /** Mediana das ofertas novas do grupo (referência para custo-benefício). */
  medianNew: number | null;
  sources: string[];
  score: number;
  value: number;
}

export interface HiddenCounts {
  duplicates: number;
  irrelevant: number;
  accessories: number;
  defects: number;
  specs: number;
  unknownCondition: number;
  outOfRange: number;
}

export interface AggregateResult {
  groups: LiveGroup[];
  total: number;
  hidden: HiddenCounts;
  notes: string[];
  /** Oferta disponível de menor preço entre todos os grupos ("Melhor oferta"). */
  bestOfferId: string | null;
}

const QUALIFIERS = new Set(["ti", "super", "xt", "xtx", "gre", "pro", "max", "plus", "ultra", "mini", "fe", "slim"]);
const RES_LABEL: Record<Resolution, string> = { hd: "HD", fhd: "Full HD", qhd: "QHD", "4k": "4K" };
const MAX_GROUPS = 40;
const MAX_OFFERS_PER_GROUP = 25;

function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const TRACKING = /^(utm_|mdasc$|tag$|matt_|ref$|clickid$|sub_?id)/i;

/** Chave do link sem parâmetros de rastreio; links de redirecionamento (deep links) usam o destino. */
export function urlKey(url: string): string {
  try {
    let u = new URL(url);
    const target = u.searchParams.get("url") ?? u.searchParams.get("ued");
    if (target && /^https?:/.test(target)) u = new URL(target);
    const params = [...u.searchParams.entries()].filter(([k]) => !TRACKING.test(k)).sort(([a], [b]) => a.localeCompare(b));
    const qs = params.map(([k, v]) => `${k}=${v}`).join("&");
    return `${u.hostname.replace(/^www\./, "")}${u.pathname}${qs ? `?${qs}` : ""}`.toLowerCase();
  } catch {
    return url;
  }
}

/** Remove anúncios repetidos: mesmo id na fonte, mesmo link ou mesmo vendedor/título/preço. */
export function dedupe(offers: RawOffer[]): { unique: RawOffer[]; duplicates: number } {
  const seen = new Set<string>();
  const unique: RawOffer[] = [];
  for (const o of offers) {
    const keys = [
      `${o.source}:${o.externalId}`,
      `url:${urlKey(o.url)}`,
      `sig:${o.marketplace}|${(o.seller ?? "").toLowerCase()}|${normalizeText(o.title)}|${o.price}`,
    ];
    if (keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    unique.push(o);
  }
  return { unique, duplicates: offers.length - unique.length };
}

function toOfferShape(o: LiveOffer): Offer | null {
  if (o.condition === "nao_informado") return null;
  return {
    id: o.id,
    productId: "",
    price: o.price,
    condition: o.condition,
    marketplaceId: o.source,
    seller: o.seller,
    url: o.url,
    updatedAt: o.fetchedAt,
    availability: o.availability === "indisponivel" ? "indisponivel" : "disponivel",
    source: "integracao",
  };
}

interface Candidate {
  offer: LiveOffer;
  relevance: number;
  inPrice: boolean;
}

export function aggregate(raw: RawOffer[], parsed: ParsedQuery, filters: LiveFilters): AggregateResult {
  const hidden: HiddenCounts = { duplicates: 0, irrelevant: 0, accessories: 0, defects: 0, specs: 0, unknownCondition: 0, outOfRange: 0 };
  const notes: string[] = [];
  const { unique, duplicates } = dedupe(raw);
  hidden.duplicates = duplicates;

  const queryTokens = new Set([...parsed.textTokens, ...parsed.modelTokens, ...normalizeText(parsed.cleaned).split(" ")]);
  const specs: SpecFilters = { ...parsed.specs, ...filters.specs };
  const cond = filters.cond && filters.cond !== "qualquer" ? filters.cond : parsed.condition !== "qualquer" ? parsed.condition : null;
  const min = filters.min ?? parsed.priceMin;
  const max = filters.max ?? parsed.priceMax;
  const brandFilter = filters.brand ? normalizeText(filters.brand) : null;

  const candidates: Candidate[] = [];
  for (const original of unique) {
    if (filters.source && original.source !== filters.source) continue;
    const o: RawOffer = original.brand ? original : { ...original, brand: detectBrands(original.title)[0] ?? null };
    const info = analyzeTitle(o.title);

    if (!parsed.modelTokens.every((t) => hasModelToken(info, t))) {
      hidden.irrelevant++;
      continue;
    }
    // Variantes (Ti, Super, XT…) pedidas precisam estar no título; variantes extras perdem relevância.
    const queryQualifiers = parsed.textTokens.filter((t) => QUALIFIERS.has(t));
    if (!queryQualifiers.every((q) => info.tokenSet.has(q))) {
      hidden.irrelevant++;
      continue;
    }
    const extraQualifiers = info.tokens.filter((t) => QUALIFIERS.has(t) && !queryQualifiers.includes(t)).length;
    let relevance = parsed.modelTokens.length * 15 - extraQualifiers * 8;
    let hits = 0;
    for (const t of parsed.textTokens) {
      const s = textTokenScore(info, t);
      if (s) {
        hits++;
        relevance += s * 3;
      }
    }
    const brandTokens = [...parsed.brands.map(normalizeText)];
    const titleNorm = ` ${normalizeText(o.title)} `;
    const brandOk = !brandTokens.length || brandTokens.some((b) => titleNorm.includes(` ${b} `) || normalizeText(o.brand ?? "") === b);
    if (
      (parsed.textTokens.length && hits < Math.ceil(parsed.textTokens.length / 2)) ||
      !matchesCategory(o.title, parsed.categories) ||
      (filters.cat != null && !matchesCategory(o.title, [filters.cat])) ||
      !brandOk
    ) {
      hidden.irrelevant++;
      continue;
    }
    if (brandFilter && !(normalizeText(o.brand ?? "") === brandFilter || titleNorm.includes(` ${brandFilter} `))) continue;

    const flags = flagsFor(o.title, queryTokens, parsed.modelTokens);
    if (flags.defect) {
      hidden.defects++;
      continue;
    }
    if (flags.accessory) {
      hidden.accessories++;
      continue;
    }

    const matched: string[] = [];
    const missing: string[] = [];
    if (specs.resolution) (info.resolution ? (info.resolution === specs.resolution ? matched : missing) : missing).push(RES_LABEL[specs.resolution]);
    if (specs.refreshHz) (info.refreshHz ? (info.refreshHz >= specs.refreshHz ? matched : missing) : missing).push(`${specs.refreshHz}Hz+`);
    if (specs.sizeIn) (info.sizeIn ? (Math.abs(info.sizeIn - specs.sizeIn) <= 0.5 ? matched : missing) : missing).push(`${String(specs.sizeIn).replace(".", ",")} pol`);
    // Especificação contrariada pelo título (ex.: 144Hz quando pediu 180Hz) exclui; ausente no título apenas avisa.
    const contradicted =
      (specs.resolution && info.resolution && info.resolution !== specs.resolution) ||
      (specs.refreshHz && info.refreshHz && info.refreshHz < specs.refreshHz) ||
      (specs.sizeIn && info.sizeIn && Math.abs(info.sizeIn - specs.sizeIn) > 0.5);
    if (contradicted) {
      hidden.specs++;
      continue;
    }
    relevance += matched.length * 10 - missing.length * 4;

    const condition: LiveCondition = o.condition === "nao_informado" ? conditionFromTitle(o.title) : o.condition;
    if (cond && condition === "nao_informado") {
      hidden.unknownCondition++;
      continue;
    }
    if (cond && condition !== cond) continue;

    const inPrice = (min == null || o.price >= min) && (max == null || o.price <= max);
    if (!inPrice) hidden.outOfRange++;
    candidates.push({
      offer: { ...o, id: `${o.source}:${o.externalId}`, condition, rating: "insuficiente", ratingLabel: RATING_LABEL.insuficiente, missing },
      relevance,
      inPrice,
    });
  }

  let pool = candidates.filter((c) => c.inPrice);
  if (!pool.length && candidates.length) {
    pool = candidates;
    const cheapest = Math.min(...candidates.map((c) => c.offer.price));
    notes.push(
      max != null
        ? `Nenhum anúncio encontrado até ${formatPrice(max)}. O mais barato encontrado custa ${formatPrice(cheapest)}; mostrando os mais próximos.`
        : "Nenhum anúncio na faixa de preço pedida. Mostrando os mais próximos.",
    );
  }

  const byKey = new Map<string, { label: string; items: Candidate[] }>();
  for (const c of pool) {
    const id = modelIdentity(c.offer.title, c.offer.brand);
    const key = id?.key ?? `anuncio:${c.offer.id}`;
    const entry = byKey.get(key) ?? { label: id?.label ?? c.offer.title, items: [] };
    entry.items.push(c);
    byKey.set(key, entry);
  }

  const groups: LiveGroup[] = [...byKey.entries()].map(([key, { label, items }]) => {
    const offers = items
      .map((i) => i.offer)
      .sort((a, b) => Number(a.availability === "indisponivel") - Number(b.availability === "indisponivel") || a.price - b.price);
    const shapes = offers.map(toOfferShape).filter((x): x is Offer => x !== null);
    for (const o of offers) {
      const shape = shapes.find((s) => s.id === o.id);
      const r = shape ? rateOffer(shape, shapes).rating : "insuficiente";
      o.rating = r;
      o.ratingLabel = RATING_LABEL[r];
    }
    const available = offers.filter((o) => o.availability !== "indisponivel");
    const best = available[0] ?? offers[0];
    const medianNew = median(offers.filter((o) => o.condition === "novo").map((o) => o.price));
    const relevance = Math.max(...items.map((i) => i.relevance));
    return {
      key,
      name: label,
      offers: offers.slice(0, MAX_OFFERS_PER_GROUP),
      best,
      minPrice: Math.min(...offers.map((o) => o.price)),
      maxPrice: Math.max(...offers.map((o) => o.price)),
      medianNew,
      sources: [...new Set(offers.map((o) => o.marketplace))],
      score: relevance + Math.min(offers.length, 6) * 2,
      value: medianNew ? (medianNew - best.price) / medianNew : 0,
    };
  });

  // Anúncios reais: por padrão, do menor para o maior preço.
  const sort = filters.sort && filters.sort !== "relevancia" ? filters.sort : (parsed.sortHint ?? "menor-preco");
  const sorters: Record<SortKey, (a: LiveGroup, b: LiveGroup) => number> = {
    relevancia: (a, b) => b.score - a.score || a.best.price - b.best.price,
    "menor-preco": (a, b) => a.best.price - b.best.price,
    "maior-preco": (a, b) => b.best.price - a.best.price,
    "custo-beneficio": (a, b) => b.value - a.value || a.best.price - b.best.price,
  };
  groups.sort(sorters[sort]);

  if (hidden.unknownCondition) notes.push(`${hidden.unknownCondition} anúncio(s) sem condição informada pela fonte foram ocultados pelo filtro de condição.`);
  const kept = groups.slice(0, MAX_GROUPS);
  const cheapest = kept
    .flatMap((g) => g.offers)
    .filter((o) => o.availability !== "indisponivel")
    .sort((a, b) => a.price - b.price)[0];
  return { groups: kept, total: pool.length, hidden, notes, bestOfferId: cheapest?.id ?? null };
}
