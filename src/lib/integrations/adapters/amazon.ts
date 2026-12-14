import { cachedToken, dropToken, endpoint, get, httpsUrl, requestJson, toNumber } from "../http";
import { INTEGRATIONS } from "../info";
import { IntegrationError, statusFromEnv, type Env, type MarketplaceAdapter, type RawOffer, type SearchContext } from "../types";

const info = INTEGRATIONS.find((i) => i.id === "amazon-br")!;
const OFFICIAL_API = "https://creatorsapi.amazon/catalog/v1";
const MARKETPLACE = "www.amazon.com.br";
/** Endpoints de token por versão de credencial (região NA atende o Brasil). */
const TOKEN_ENDPOINTS: Record<string, string> = {
  "2.1": "https://creatorsapi.auth.us-east-1.amazoncognito.com/oauth2/token",
  "3.1": "https://api.amazon.com/auth/o2/token",
};

/**
 * Amazon Brasil — Creators API (substituta da PA-API 5, aposentada em maio de 2026).
 * Credencial v3.x: token pelo Login with Amazon (JSON, escopo creatorsapi::default).
 * Credencial v2.x: token pelo Cognito (formulário, escopo creatorsapi/default) e
 * cabeçalho "Bearer <token>, Version <versão>".
 */
async function accessToken(env: Env, ctx: SearchContext, version: string): Promise<string> {
  const id = env.AMAZON_CREATORS_CREDENTIAL_ID ?? "";
  const secret = env.AMAZON_CREATORS_CREDENTIAL_SECRET ?? "";
  const tokenUrl = endpoint(env, "PCF_AMAZON_TOKEN_URL", TOKEN_ENDPOINTS[version] ?? TOKEN_ENDPOINTS["3.1"]);
  return cachedToken(`amazon:${id}`, ctx.now, async () => {
    const v2 = version.startsWith("2.");
    const { body } = await requestJson<{ access_token?: string; expires_in?: number }>(
      info.id,
      ctx,
      tokenUrl,
      v2
        ? {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
            },
            body: new URLSearchParams({ grant_type: "client_credentials", scope: "creatorsapi/default" }).toString(),
          }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ grant_type: "client_credentials", client_id: id, client_secret: secret, scope: "creatorsapi::default" }),
          },
    );
    if (!body?.access_token) throw new IntegrationError(info.id, "credenciais_invalidas", "A Amazon não devolveu um token de acesso.");
    return { token: body.access_token, expiresIn: body.expires_in ?? 3600 };
  });
}

/** Converte um item da Creators API (aceita camelCase ou PascalCase) em ofertas. */
export function mapAmazonItem(item: unknown, fetchedAt: string): RawOffer[] {
  const asin = get(item, "asin");
  const title = get(item, "itemInfo", "title", "displayValue");
  const url = httpsUrl(get(item, "detailPageURL") ?? get(item, "detailPageUrl"));
  if (typeof asin !== "string" || typeof title !== "string" || !url) return [];
  const brand = get(item, "itemInfo", "byLineInfo", "brand", "displayValue");
  const image = httpsUrl(get(item, "images", "primary", "medium", "url") ?? get(item, "images", "primary", "small", "url"));
  const listings = get(item, "offersV2", "listings");
  if (!Array.isArray(listings)) return [];
  return listings
    .map((l, i): RawOffer | null => {
      const amount = toNumber(get(l, "price", "money", "amount"));
      const currency = get(l, "price", "money", "currency");
      if (!amount || amount <= 0 || (typeof currency === "string" && currency !== "BRL")) return null;
      const conditionValue = String(get(l, "condition", "value") ?? "").toLowerCase();
      const availabilityType = String(get(l, "availability", "type") ?? "").toUpperCase();
      return {
        source: info.id,
        externalId: `${asin}-${i}`,
        title,
        price: amount,
        currency: "BRL",
        condition: conditionValue === "new" ? "novo" : conditionValue ? "usado" : "nao_informado",
        url,
        seller: (get(l, "merchantInfo", "name") as string | undefined) ?? null,
        marketplace: "Amazon Brasil",
        brand: typeof brand === "string" ? brand : null,
        availability: availabilityType ? (/IN_STOCK|AVAILABLE/.test(availabilityType) && !/OUT/.test(availabilityType) ? "disponivel" : "indisponivel") : "nao_informada",
        freeShipping: null,
        shippingCost: null,
        imageUrl: image,
        fetchedAt,
        sourceUpdatedAt: null,
      };
    })
    .filter((o): o is RawOffer => o !== null);
}

export const adapter: MarketplaceAdapter = {
  info,
  status: (env) => statusFromEnv(info, env),
  async searchOffers(query, env, ctx) {
    if (statusFromEnv(info, env) !== "ativa") throw new IntegrationError(info.id, "nao_configurada", "Credenciais da Amazon não configuradas.");
    const version = env.AMAZON_CREATORS_VERSION || "3.1";
    const api = endpoint(env, "PCF_AMAZON_API_BASE", OFFICIAL_API);
    const body = JSON.stringify({
      keywords: query.slice(0, 120),
      partnerTag: env.AMAZON_PARTNER_TAG,
      marketplace: MARKETPLACE,
      itemCount: Math.min(10, ctx.limit),
      resources: [
        "itemInfo.title",
        "itemInfo.byLineInfo",
        "images.primary.medium",
        "offersV2.listings.price",
        "offersV2.listings.availability",
        "offersV2.listings.condition",
        "offersV2.listings.merchantInfo",
      ],
    });
    const call = async () => {
      const token = await accessToken(env, ctx, version);
      return requestJson<unknown>(info.id, ctx, `${api}/searchItems`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-marketplace": MARKETPLACE,
          Authorization: version.startsWith("2.") ? `Bearer ${token}, Version ${version}` : `Bearer ${token}`,
        },
        body,
      });
    };
    let res;
    try {
      res = await call();
    } catch (e) {
      if (!(e instanceof IntegrationError) || e.kind !== "credenciais_invalidas") throw e;
      dropToken(`amazon:${env.AMAZON_CREATORS_CREDENTIAL_ID}`);
      res = await call();
    }
    const items = get(res.body, "searchResult", "items");
    if (items === undefined) {
      const errors = get(res.body, "errors");
      if (Array.isArray(errors) && errors.length) {
        if (/NoResults/i.test(String(get(errors[0], "code")))) return [];
        const msg = String(get(errors[0], "message") ?? "erro desconhecido");
        throw new IntegrationError(info.id, "resposta_invalida", `A Amazon recusou a consulta: ${msg}`);
      }
      return [];
    }
    if (!Array.isArray(items)) throw new IntegrationError(info.id, "resposta_invalida", "Resposta da Amazon sem lista de itens.");
    const fetchedAt = ctx.now().toISOString();
    return items.flatMap((i) => mapAmazonItem(i, fetchedAt));
  },
};
