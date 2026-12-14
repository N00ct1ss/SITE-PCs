import { cachedToken, dropToken, endpoint, httpsUrl, requestJson, toNumber } from "../http";
import { INTEGRATIONS } from "../info";
import { IntegrationError, statusFromEnv, type Env, type MarketplaceAdapter, type RawOffer, type SearchContext } from "../types";

const info = INTEGRATIONS.find((i) => i.id === "mercado-livre")!;
const OFFICIAL_API = "https://api.mercadolibre.com";

interface MlItem {
  id: string;
  title: string;
  price: number | null;
  currency_id?: string;
  condition?: string;
  permalink: string;
  thumbnail?: string;
  available_quantity?: number;
  official_store_name?: string | null;
  seller?: { id?: number; nickname?: string };
  shipping?: { free_shipping?: boolean };
  attributes?: { id: string; value_name?: string | null }[];
}

/**
 * Mercado Livre — API oficial.
 * Token: MERCADOLIVRE_ACCESS_TOKEN pronto, ou gerado via client_credentials com
 * MERCADOLIVRE_CLIENT_ID + MERCADOLIVRE_CLIENT_SECRET (renovado automaticamente).
 * Busca: GET /sites/MLB/search. Desde 2025 o ML responde 403 a esse endpoint para
 * apps não certificados; o adaptador informa isso claramente em vez de falhar em silêncio.
 */
async function token(env: Env, ctx: SearchContext, api: string): Promise<string> {
  if (env.MERCADOLIVRE_ACCESS_TOKEN) return env.MERCADOLIVRE_ACCESS_TOKEN;
  return cachedToken(`ml:${env.MERCADOLIVRE_CLIENT_ID}`, ctx.now, async () => {
    const { body } = await requestJson<{ access_token?: string; expires_in?: number }>(info.id, ctx, `${api}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: env.MERCADOLIVRE_CLIENT_ID ?? "",
        client_secret: env.MERCADOLIVRE_CLIENT_SECRET ?? "",
      }).toString(),
    });
    if (!body?.access_token) throw new IntegrationError(info.id, "credenciais_invalidas", "O Mercado Livre não devolveu um token de acesso.");
    return { token: body.access_token, expiresIn: body.expires_in ?? 21600 };
  });
}

export function mapMlItem(item: MlItem, fetchedAt: string): RawOffer | null {
  const price = toNumber(item.price);
  const url = httpsUrl(item.permalink);
  if (!price || price <= 0 || !url || (item.currency_id && item.currency_id !== "BRL")) return null;
  const qty = item.available_quantity;
  return {
    source: info.id,
    externalId: item.id,
    title: item.title,
    price,
    currency: "BRL",
    condition: item.condition === "new" ? "novo" : item.condition === "used" ? "usado" : "nao_informado",
    url,
    seller: item.official_store_name ?? item.seller?.nickname ?? null,
    marketplace: "Mercado Livre",
    brand: item.attributes?.find((a) => a.id === "BRAND")?.value_name ?? null,
    availability: typeof qty === "number" ? (qty > 0 ? "disponivel" : "indisponivel") : "nao_informada",
    freeShipping: typeof item.shipping?.free_shipping === "boolean" ? item.shipping.free_shipping : null,
    shippingCost: item.shipping?.free_shipping ? 0 : null,
    imageUrl: httpsUrl(item.thumbnail?.replace(/^http:/, "https:")),
    fetchedAt,
    sourceUpdatedAt: null,
  };
}

export const adapter: MarketplaceAdapter = {
  info,
  status: (env) => statusFromEnv(info, env),
  async searchOffers(query, env, ctx) {
    const status = statusFromEnv(info, env);
    if (status !== "ativa") throw new IntegrationError(info.id, "nao_configurada", "Credenciais do Mercado Livre não configuradas.");
    const api = endpoint(env, "PCF_ML_API_BASE", OFFICIAL_API);
    const url = `${api}/sites/MLB/search?q=${encodeURIComponent(query.slice(0, 120))}&limit=${Math.min(50, ctx.limit)}`;
    const call = async () => {
      const access = await token(env, ctx, api);
      return requestJson<{ results?: MlItem[] }>(info.id, ctx, url, { headers: { Authorization: `Bearer ${access}`, Accept: "application/json" } });
    };
    let res;
    try {
      res = await call();
    } catch (e) {
      if (e instanceof IntegrationError && e.kind === "credenciais_invalidas" && !env.MERCADOLIVRE_ACCESS_TOKEN) {
        dropToken(`ml:${env.MERCADOLIVRE_CLIENT_ID}`);
        res = await call();
      } else if (e instanceof IntegrationError && e.kind === "acesso_negado") {
        throw new IntegrationError(
          info.id,
          "acesso_negado",
          "O Mercado Livre recusou a busca de anúncios (HTTP 403). Desde 2025 o endpoint /sites/MLB/search só responde para apps certificados pelo Mercado Livre.",
          403,
        );
      } else {
        throw e;
      }
    }
    if (!Array.isArray(res.body?.results)) throw new IntegrationError(info.id, "resposta_invalida", "Resposta do Mercado Livre sem lista de resultados.");
    const fetchedAt = ctx.now().toISOString();
    return res.body.results.map((i) => mapMlItem(i, fetchedAt)).filter((o): o is RawOffer => o !== null);
  },
};
