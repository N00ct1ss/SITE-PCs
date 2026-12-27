import { endpoint, get, httpsUrl, requestJson, toNumber } from "@/lib/integrations/http";
import { INTEGRATIONS, type IntegrationStatus } from "@/lib/integrations/info";
import { IntegrationError, statusFromEnv, type Env, type SearchContext } from "@/lib/integrations/types";

/**
 * Descoberta de produtos na web pela Brave Search API (oficial).
 * Retorna páginas de produto de lojas brasileiras. Um preço, quando vem, é o que o
 * buscador indexou — pode estar desatualizado — e por isso nunca entra na comparação
 * como preço atual: aparece à parte, com a data de indexação.
 */

const info = INTEGRATIONS.find((i) => i.id === "brave-search")!;
const OFFICIAL_API = "https://api.search.brave.com/res/v1/web/search";

export const DEFAULT_DOMAINS = [
  "kabum.com.br", "terabyteshop.com.br", "pichau.com.br", "mercadolivre.com.br", "amazon.com.br", "magazineluiza.com.br",
  "americanas.com.br", "casasbahia.com.br", "fastshop.com.br", "girafa.com.br", "shopee.com.br", "patoloco.com.br", "gkinfostore.com.br",
];

const STORE_NAMES: Record<string, string> = {
  "kabum.com.br": "KaBuM!", "terabyteshop.com.br": "TerabyteShop", "pichau.com.br": "Pichau", "mercadolivre.com.br": "Mercado Livre",
  "amazon.com.br": "Amazon Brasil", "magazineluiza.com.br": "Magalu", "americanas.com.br": "Americanas", "casasbahia.com.br": "Casas Bahia",
  "fastshop.com.br": "Fast Shop", "girafa.com.br": "Girafa", "shopee.com.br": "Shopee", "patoloco.com.br": "Patoloco", "gkinfostore.com.br": "GKInfoStore",
};

export interface WebResult {
  id: string;
  title: string;
  url: string;
  store: string;
  domain: string;
  description: string | null;
  imageUrl: string | null;
  /** Preço indexado pelo buscador (não é preço atual confirmado). */
  indexedPrice: number | null;
  /** Idade/data informada pelo buscador para a página. */
  pageAge: string | null;
  fetchedAt: string;
}

export function webStatus(env: Env): IntegrationStatus {
  return statusFromEnv(info, env);
}

function domains(env: Env): string[] {
  const list = (env.BRAVE_SEARCH_DOMAINS ?? "").split(",").map((d) => d.trim().toLowerCase()).filter(Boolean);
  return list.length ? list : DEFAULT_DOMAINS;
}

function domainOf(url: string, allowed: string[]): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    return allowed.find((d) => host === d || host.endsWith(`.${d}`)) ?? null;
  } catch {
    return null;
  }
}

/** Preço de produto estruturado (schema.org) que o Brave pode anexar ao resultado. */
function indexedPrice(r: unknown): number | null {
  const offers = get(r, "product", "offers") ?? get(r, "product_cluster", "0", "offers");
  const first = Array.isArray(offers) ? offers[0] : offers;
  const currency = get(first, "priceCurrency");
  if (currency && currency !== "BRL") return null;
  const n = toNumber(get(first, "price"));
  return n && n > 0 ? n : null;
}

export function mapBraveResults(body: unknown, env: Env, fetchedAt: string): WebResult[] {
  const results = get(body, "web", "results");
  if (!Array.isArray(results)) return [];
  const allowed = domains(env);
  const out: WebResult[] = [];
  for (const r of results) {
    const url = httpsUrl(get(r, "url"));
    const title = get(r, "title");
    if (!url || typeof title !== "string") continue;
    const domain = domainOf(url, allowed);
    if (!domain) continue;
    const desc = get(r, "description");
    out.push({
      id: url,
      title: title.replace(/<[^>]+>/g, "").trim(),
      url,
      store: STORE_NAMES[domain] ?? domain,
      domain,
      description: typeof desc === "string" ? desc.replace(/<[^>]+>/g, "").slice(0, 220) : null,
      imageUrl: httpsUrl(get(r, "thumbnail", "src")),
      indexedPrice: indexedPrice(r),
      pageAge: (get(r, "page_age") as string | undefined) ?? (get(r, "age") as string | undefined) ?? null,
      fetchedAt,
    });
  }
  return out;
}

export async function searchWeb(query: string, env: Env, ctx: SearchContext): Promise<WebResult[]> {
  if (webStatus(env) !== "ativa") throw new IntegrationError(info.id, "nao_configurada", "Chave do Brave Search não configurada.");
  const api = endpoint(env, "PCF_BRAVE_API_URL", OFFICIAL_API);
  // Restringe às lojas: o buscador recebe "consulta (site:a OR site:b …)".
  const sites = domains(env).slice(0, 12).map((d) => `site:${d}`).join(" OR ");
  const params = new URLSearchParams({ q: `${query.slice(0, 120)} (${sites})`, country: "BR", search_lang: "pt-br", count: "20", safesearch: "moderate" });
  const { body } = await requestJson<unknown>(info.id, ctx, `${api}?${params}`, {
    headers: { Accept: "application/json", "X-Subscription-Token": env.BRAVE_SEARCH_API_KEY ?? "" },
  });
  return mapBraveResults(body, env, ctx.now().toISOString());
}
