import { endpoint, httpsUrl, requestJson, toNumber } from "../http";
import { INTEGRATIONS } from "../info";
import { IntegrationError, statusFromEnv, type Env, type MarketplaceAdapter, type RawOffer, type SearchContext } from "../types";

const info = INTEGRATIONS.find((i) => i.id === "lomadee")!;
const OFFICIAL_API = "https://api.lomadee.com.br";
const DEEP_LINK = "https://lmdee.link/deep";

/**
 * Lomadee — API de afiliados (GET /affiliate/products, cabeçalho x-api-key).
 * Traz produtos das lojas parceiras às quais o afiliado está vinculado (KaBuM!, Magalu,
 * Americanas, Casas Bahia, TerabyteShop…). Limite oficial: 10 buscas de produtos por minuto.
 * O nome da loja vem de GET /affiliate/brands (cacheado por 24 h).
 *
 * Unidade do preço: a documentação fala em centavos, mas integrações em produção relatam
 * reais com decimais. Padrão "reais"; ajuste LOMADEE_PRICE_UNIT=centavos se necessário.
 */

interface LomadeePricing {
  price?: number | string | null;
  listPrice?: number | string | null;
}
interface LomadeeOption {
  available?: boolean;
  images?: { url?: string }[];
  pricing?: LomadeePricing[];
}
export interface LomadeeProduct {
  id?: string;
  organizationId?: string;
  available?: boolean;
  name?: string;
  url?: string;
  images?: { url?: string }[];
  options?: LomadeeOption[];
  pricing?: LomadeePricing[];
  updatedAt?: string;
}

/* Janela deslizante para não estourar o limite de 10/min (9 por segurança). */
const productCalls: number[] = [];
function takeProductSlot(now: number): boolean {
  while (productCalls.length && now - productCalls[0] > 60_000) productCalls.shift();
  if (productCalls.length >= 9) return false;
  productCalls.push(now);
  return true;
}

const brands: { at: number; names: Map<string, string>; loading?: Promise<void> } = { at: 0, names: new Map() };

async function loadBrands(api: string, env: Env, ctx: SearchContext) {
  const names = new Map<string, string>();
  for (let page = 1; page <= 10; page++) {
    const { body } = await requestJson<{ data?: { id?: string; name?: string }[]; pagination?: { totalPages?: number } }>(
      info.id,
      ctx,
      `${api}/affiliate/brands?page=${page}&limit=20`,
      { headers: { "x-api-key": env.LOMADEE_API_KEY ?? "", accept: "application/json" } },
    );
    for (const b of body?.data ?? []) if (b.id && b.name) names.set(String(b.id), b.name);
    if (!body?.data?.length || page >= (body.pagination?.totalPages ?? 1)) break;
  }
  brands.names = names;
  brands.at = ctx.now().getTime();
}

async function storeNames(api: string, env: Env, ctx: SearchContext): Promise<Map<string, string>> {
  if (ctx.now().getTime() - brands.at > 86_400_000 && !brands.loading) {
    brands.loading = loadBrands(api, env, ctx)
      .catch(() => {
        // Sem nomes de lojas: segue com o nome genérico; a busca de produtos não depende disso.
      })
      .finally(() => {
        brands.loading = undefined;
      });
  }
  if (brands.loading && !brands.names.size) await brands.loading;
  return brands.names;
}

export function lomadeePrice(value: unknown, unit: string | undefined): number | null {
  const n = toNumber(value);
  if (!n || n <= 0) return null;
  return unit === "centavos" ? n / 100 : n;
}

export function deepLink(url: string, channel: string | undefined): string {
  if (!channel) return url;
  const p = new URLSearchParams({ mdasc: "pcfinder", url });
  return `${DEEP_LINK}/${encodeURIComponent(channel)}?${p.toString()}`;
}

export function mapLomadeeProduct(p: LomadeeProduct, env: Env, stores: Map<string, string>, fetchedAt: string): RawOffer | null {
  const options = p.options ?? [];
  const option = options.find((o) => o.available !== false && o.pricing?.some((x) => x.price)) ?? options[0];
  const pricing = option?.pricing?.find((x) => x.price) ?? p.pricing?.find((x) => x.price);
  const price = lomadeePrice(pricing?.price, env.LOMADEE_PRICE_UNIT);
  const url = httpsUrl(p.url);
  if (!p.id || !p.name || !price || !url) return null;
  const image = [...(option?.images ?? []), ...(p.images ?? [])]
    .map((i) => (typeof i?.url === "string" ? i.url.replace(/^http:\/\//, "https://") : null))
    .find((u) => u && httpsUrl(u));
  const store = (p.organizationId && stores.get(String(p.organizationId))) || "Loja parceira Lomadee";
  const available = p.available !== false && option?.available !== false;
  return {
    source: info.id,
    externalId: String(p.id),
    title: p.name.trim(),
    price,
    currency: "BRL",
    condition: "nao_informado",
    url: deepLink(url, env.LOMADEE_CHANNEL_ID),
    seller: store,
    marketplace: store,
    brand: null,
    availability: p.available === undefined && option?.available === undefined ? "nao_informada" : available ? "disponivel" : "indisponivel",
    freeShipping: null,
    shippingCost: null,
    imageUrl: image ?? null,
    fetchedAt,
    sourceUpdatedAt: p.updatedAt ?? null,
  };
}

export const adapter: MarketplaceAdapter = {
  info,
  status: (env) => statusFromEnv(info, env),
  async searchOffers(query, env, ctx) {
    if (statusFromEnv(info, env) !== "ativa") throw new IntegrationError(info.id, "nao_configurada", "Chave da Lomadee não configurada.");
    if (!takeProductSlot(ctx.now().getTime())) {
      throw new IntegrationError(info.id, "limite_de_requisicoes", "Limite da Lomadee (10 buscas/min) atingido. Buscas repetidas usam o cache; tente de novo em instantes.");
    }
    const api = endpoint(env, "PCF_LOMADEE_API_BASE", OFFICIAL_API);
    const stores = await storeNames(api, env, ctx);
    const params = new URLSearchParams({ search: query.slice(0, 120), limit: String(Math.min(100, ctx.limit)), page: "1" });
    const { body } = await requestJson<{ data?: LomadeeProduct[] }>(info.id, ctx, `${api}/affiliate/products?${params}`, {
      headers: { "x-api-key": env.LOMADEE_API_KEY ?? "", accept: "application/json" },
    });
    if (!Array.isArray(body?.data)) throw new IntegrationError(info.id, "resposta_invalida", "Resposta da Lomadee sem lista de produtos.");
    const fetchedAt = ctx.now().toISOString();
    return body.data.map((p) => mapLomadeeProduct(p, env, stores, fetchedAt)).filter((o): o is RawOffer => o !== null);
  },
};
