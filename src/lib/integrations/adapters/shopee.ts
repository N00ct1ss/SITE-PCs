import { createHash } from "node:crypto";
import { endpoint, httpsUrl, requestJson, toNumber } from "../http";
import { INTEGRATIONS } from "../info";
import { IntegrationError, statusFromEnv, type MarketplaceAdapter, type RawOffer } from "../types";

const info = INTEGRATIONS.find((i) => i.id === "shopee")!;
const OFFICIAL_API = "https://open-api.affiliate.shopee.com.br/graphql";

interface ShopeeNode {
  itemId?: number | string;
  productName?: string;
  price?: string | number;
  priceMin?: string | number;
  priceMax?: string | number;
  shopName?: string;
  shopId?: number | string;
  offerLink?: string;
  productLink?: string;
  imageUrl?: string;
}

interface ShopeeResponse {
  data?: { productOfferV2?: { nodes?: ShopeeNode[] } };
  errors?: { message?: string; extensions?: { code?: number; message?: string } }[];
}

/** Assinatura da Shopee Affiliate Open API: SHA256(appId + timestamp + payload + secret), em hexadecimal. */
export function shopeeAuthorization(appId: string, secret: string, timestamp: number, payload: string): string {
  const signature = createHash("sha256").update(`${appId}${timestamp}${payload}${secret}`).digest("hex");
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`;
}

export function shopeeQuery(keyword: string, limit: number): string {
  // JSON.stringify gera uma string GraphQL válida e escapada para a palavra-chave.
  return JSON.stringify({
    query: `query { productOfferV2(keyword: ${JSON.stringify(keyword)}, sortType: 1, page: 1, limit: ${limit}) { nodes { itemId productName price priceMin priceMax shopName shopId offerLink productLink imageUrl } } }`,
  });
}

export function mapShopeeNode(node: ShopeeNode, fetchedAt: string): RawOffer | null {
  const price = toNumber(node.price) ?? toNumber(node.priceMin);
  const url = httpsUrl(node.offerLink) ?? httpsUrl(node.productLink);
  if (!price || price <= 0 || !url || !node.productName || node.itemId == null) return null;
  return {
    source: info.id,
    externalId: String(node.itemId),
    title: node.productName,
    price,
    currency: "BRL",
    condition: "nao_informado",
    url,
    seller: node.shopName ?? null,
    marketplace: "Shopee",
    brand: null,
    availability: "nao_informada",
    freeShipping: null,
    shippingCost: null,
    imageUrl: httpsUrl(node.imageUrl),
    fetchedAt,
    sourceUpdatedAt: null,
  };
}

/**
 * Shopee — Affiliate Open API (GraphQL), consulta productOfferV2 por palavra-chave.
 * Credenciais: SHOPEE_AFFILIATE_APP_ID e SHOPEE_AFFILIATE_SECRET (somente servidor).
 */
export const adapter: MarketplaceAdapter = {
  info,
  status: (env) => statusFromEnv(info, env),
  async searchOffers(query, env, ctx) {
    if (statusFromEnv(info, env) !== "ativa") throw new IntegrationError(info.id, "nao_configurada", "Credenciais da Shopee não configuradas.");
    const url = endpoint(env, "PCF_SHOPEE_API_URL", OFFICIAL_API);
    const payload = shopeeQuery(query.slice(0, 120), Math.min(50, ctx.limit));
    const timestamp = Math.floor(ctx.now().getTime() / 1000);
    const { body } = await requestJson<ShopeeResponse>(info.id, ctx, url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: shopeeAuthorization(env.SHOPEE_AFFILIATE_APP_ID ?? "", env.SHOPEE_AFFILIATE_SECRET ?? "", timestamp, payload),
      },
      body: payload,
    });
    if (body?.errors?.length) {
      const err = body.errors[0];
      const code = err.extensions?.code;
      const message = err.extensions?.message ?? err.message ?? "erro desconhecido";
      if (code === 10030) throw new IntegrationError(info.id, "limite_de_requisicoes", "Limite de requisições da Shopee atingido (10030).");
      if (code === 10020 || code === 10035 || /sign|auth|credential|permission/i.test(message)) {
        throw new IntegrationError(info.id, "credenciais_invalidas", `A Shopee recusou as credenciais (${code ?? "?"}: ${message}).`);
      }
      throw new IntegrationError(info.id, "resposta_invalida", `A Shopee recusou a consulta (${code ?? "?"}: ${message}).`);
    }
    const nodes = body?.data?.productOfferV2?.nodes;
    if (!Array.isArray(nodes)) throw new IntegrationError(info.id, "resposta_invalida", "Resposta da Shopee sem lista de ofertas.");
    const fetchedAt = ctx.now().toISOString();
    return nodes.map((n) => mapShopeeNode(n, fetchedAt)).filter((o): o is RawOffer => o !== null);
  },
};
