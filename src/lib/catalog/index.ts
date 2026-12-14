import { DEMO_MARKETPLACES, DEMO_OFFERS, DEMO_PRODUCTS } from "@/data/demo-catalog";
import type { Catalog, CategoryId, Condition, Marketplace, Offer, Product } from "@/lib/types";

/**
 * Repositório do catálogo. Na v1 os dados vêm da base demonstrativa local.
 * Quando houver Supabase/integrações, troque a origem aqui sem alterar a interface.
 */
export const catalog: Catalog = {
  products: DEMO_PRODUCTS,
  offers: DEMO_OFFERS,
  marketplaces: DEMO_MARKETPLACES,
};

const productById = new Map(catalog.products.map((p) => [p.id, p]));
const offersByProduct = new Map<string, Offer[]>();
for (const offer of catalog.offers) {
  const list = offersByProduct.get(offer.productId) ?? [];
  list.push(offer);
  offersByProduct.set(offer.productId, list);
}
for (const list of offersByProduct.values()) list.sort((a, b) => a.price - b.price);
const marketplaceById = new Map(catalog.marketplaces.map((m) => [m.id, m]));

export function getProduct(id: string | null | undefined): Product | undefined {
  return id ? productById.get(id) : undefined;
}

/** Ofertas do produto em ordem crescente de preço (apenas disponíveis por padrão). */
export function getOffers(productId: string, includeUnavailable = false): Offer[] {
  const list = offersByProduct.get(productId) ?? [];
  return includeUnavailable ? list : list.filter((o) => o.availability === "disponivel");
}

export function getMarketplace(id: string): Marketplace | undefined {
  return marketplaceById.get(id);
}

export function marketplaceName(id: string): string {
  return getMarketplace(id)?.name ?? id;
}

export function bestOffer(productId: string, condition?: Condition): Offer | undefined {
  return getOffers(productId).find((o) => !condition || o.condition === condition);
}

export function mean(values: number[]): number | null {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
}

/** Preço médio das ofertas novas do produto: referência de mercado dentro da base. */
export function newPriceReference(productId: string): number | null {
  return mean(getOffers(productId).filter((o) => o.condition === "novo").map((o) => o.price));
}

/** Quanto a oferta está abaixo (positivo) ou acima (negativo) da média das ofertas novas. */
export function savingsVsNew(offer: Offer): number {
  const ref = newPriceReference(offer.productId);
  return ref ? (ref - offer.price) / ref : 0;
}

/** Economia da melhor oferta nova em relação às demais ofertas novas do mesmo produto. */
export function newOfferSavings(productId: string): number {
  const news = getOffers(productId).filter((o) => o.condition === "novo");
  if (news.length < 2) return 0;
  const others = mean(news.slice(1).map((o) => o.price));
  return others ? (others - news[0].price) / others : 0;
}

export function productsByCategory(category: CategoryId): Product[] {
  return catalog.products.filter((p) => p.category === category);
}

export function countByCategory(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of catalog.products) counts[p.category] = (counts[p.category] ?? 0) + 1;
  return counts;
}

export const BRANDS: string[] = [...new Set(catalog.products.map((p) => p.brand))].sort((a, b) =>
  a.localeCompare(b, "pt-BR"),
);
