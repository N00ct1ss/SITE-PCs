import { gunzipSync } from "node:zlib";
import { normalizeText } from "@/lib/text";
import { httpsUrl, toNumber } from "../http";
import { INTEGRATIONS } from "../info";
import { IntegrationError, statusFromEnv, type Env, type LiveAvailability, type LiveCondition, type MarketplaceAdapter, type RawOffer, type SearchContext } from "../types";

const info = INTEGRATIONS.find((i) => i.id === "awin")!;

/**
 * Feeds de produtos da Awin (KaBuM! e outras lojas da rede).
 * AWIN_FEED_URLS: uma ou mais URLs de feed CSV (gzip opcional) geradas no painel da Awin.
 * O feed é baixado no servidor, indexado em memória e renovado a cada AWIN_FEED_TTL_HOURS (padrão 6 h).
 */

interface FeedRow {
  id: string;
  title: string;
  norm: string;
  price: number;
  url: string;
  merchant: string;
  brand: string | null;
  condition: LiveCondition;
  availability: LiveAvailability;
  shippingCost: number | null;
  imageUrl: string | null;
  updatedAt: string | null;
}

interface FeedState {
  rows: FeedRow[];
  loadedAt: number;
  fetchedAt: string;
  loading?: Promise<void>;
  error?: IntegrationError;
}

const feeds = new Map<string, FeedState>();
const MAX_ROWS_PER_FEED = 250_000;

/** Parser CSV (RFC 4180): aspas, aspas escapadas, vírgulas e quebras de linha dentro de campos. */
export function parseCsv(text: string, delimiter = ","): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const COLUMNS: Record<string, string[]> = {
  id: ["aw_product_id", "merchant_product_id", "product_id", "id"],
  title: ["product_name", "title", "name"],
  price: ["search_price", "store_price", "price", "display_price"],
  url: ["aw_deep_link", "deep_link", "merchant_deep_link", "link"],
  merchant: ["merchant_name", "advertiser_name", "store"],
  brand: ["brand_name", "brand"],
  condition: ["condition", "product_condition"],
  inStock: ["in_stock", "availability", "is_in_stock"],
  delivery: ["delivery_cost", "shipping_cost"],
  image: ["aw_image_url", "merchant_image_url", "image_link", "large_image"],
  updated: ["last_updated", "updated_at"],
  currency: ["currency"],
};

export function rowsFromCsv(text: string): FeedRow[] {
  const table = parseCsv(text.replace(/^﻿/, ""));
  if (table.length < 2) return [];
  const header = table[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => COLUMNS[name].map((c) => header.indexOf(c)).find((i) => i >= 0) ?? -1;
  const idx = Object.fromEntries(Object.keys(COLUMNS).map((k) => [k, col(k)])) as Record<string, number>;
  if (idx.title < 0 || idx.price < 0 || idx.url < 0) throw new Error("Feed sem colunas obrigatórias (nome, preço, link).");
  const out: FeedRow[] = [];
  for (const r of table.slice(1, MAX_ROWS_PER_FEED + 1)) {
    const v = (k: string) => (idx[k] >= 0 ? (r[idx[k]] ?? "").trim() : "");
    const price = toNumber(v("price"));
    const url = httpsUrl(v("url"));
    const title = v("title");
    if (!price || price <= 0 || !url || !title) continue;
    if (v("currency") && v("currency").toUpperCase() !== "BRL") continue;
    const cond = v("condition").toLowerCase();
    const stock = v("inStock").toLowerCase();
    const delivery = toNumber(v("delivery"));
    out.push({
      id: v("id") || url,
      title,
      norm: ` ${normalizeText(title)} `,
      price,
      url,
      merchant: v("merchant") || "Loja Awin",
      brand: v("brand") || null,
      condition: cond === "new" || cond === "novo" ? "novo" : cond === "used" || cond === "usado" || cond === "refurbished" ? "usado" : "nao_informado",
      availability: !stock ? "nao_informada" : ["1", "yes", "true", "in stock", "in_stock", "sim"].includes(stock) ? "disponivel" : "indisponivel",
      shippingCost: delivery,
      imageUrl: httpsUrl(v("image")),
      updatedAt: v("updated") || null,
    });
  }
  return out;
}

function feedUrls(env: Env): string[] {
  return (env.AWIN_FEED_URLS ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
}

async function loadFeed(url: string, ctx: SearchContext, state: FeedState) {
  let res: Response;
  try {
    res = await ctx.fetch(url, { signal: AbortSignal.timeout(45_000), cache: "no-store" });
  } catch {
    throw new IntegrationError(info.id, "indisponivel", "Falha ao baixar o feed da Awin.");
  }
  if (res.status === 401 || res.status === 403) throw new IntegrationError(info.id, "credenciais_invalidas", `A Awin recusou o feed (HTTP ${res.status}). Confira a URL/chave do feed.`, res.status);
  if (!res.ok) throw new IntegrationError(info.id, "indisponivel", `A Awin respondeu HTTP ${res.status} ao baixar o feed.`, res.status);
  const buf = Buffer.from(await res.arrayBuffer());
  const raw = buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf;
  try {
    state.rows = rowsFromCsv(raw.toString("utf8"));
  } catch (e) {
    throw new IntegrationError(info.id, "resposta_invalida", e instanceof Error ? e.message : "Feed em formato inesperado.");
  }
  state.loadedAt = ctx.now().getTime();
  state.fetchedAt = ctx.now().toISOString();
}

async function ensureFeed(url: string, env: Env, ctx: SearchContext): Promise<FeedState> {
  const ttl = Math.max(0.1, Number(env.AWIN_FEED_TTL_HOURS ?? 6)) * 3_600_000;
  let state = feeds.get(url);
  if (!state) {
    state = { rows: [], loadedAt: 0, fetchedAt: "" };
    feeds.set(url, state);
  }
  const stale = ctx.now().getTime() - state.loadedAt > ttl;
  if (stale && !state.loading) {
    const s = state;
    s.loading = loadFeed(url, ctx, s)
      .then(() => {
        s.error = undefined;
      })
      .catch((e: unknown) => {
        s.error = e instanceof IntegrationError ? e : new IntegrationError(info.id, "indisponivel", "Falha ao processar o feed.");
      })
      .finally(() => {
        s.loading = undefined;
      });
  }
  if (state.loading && !state.rows.length) await state.loading;
  if (state.error && !state.rows.length) throw state.error;
  return state;
}

/** Busca no índice do feed: todos os números do modelo e a maioria das palavras precisam aparecer no título. */
export function searchRows(rows: FeedRow[], query: string, limit: number): FeedRow[] {
  const tokens = normalizeText(query).split(" ").filter((t) => t.length > 1 && !["de", "da", "do", "com", "para"].includes(t));
  if (!tokens.length) return [];
  const numeric = tokens.filter((t) => /\d/.test(t));
  const words = tokens.filter((t) => !/\d/.test(t));
  const need = Math.ceil(words.length / 2);
  const matches = rows.filter((r) => {
    if (!numeric.every((t) => r.norm.includes(` ${t} `) || r.norm.includes(` ${t}`))) return false;
    return words.filter((w) => r.norm.includes(` ${w}`)).length >= need;
  });
  return matches.sort((a, b) => a.price - b.price).slice(0, limit);
}

export const adapter: MarketplaceAdapter = {
  info,
  status: (env) => statusFromEnv(info, env),
  async searchOffers(query, env, ctx) {
    const urls = feedUrls(env);
    if (!urls.length) throw new IntegrationError(info.id, "nao_configurada", "Nenhum feed da Awin configurado.");
    for (const u of urls) {
      const parsed = new URL(u);
      const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
      if (parsed.protocol !== "https:" && !local) throw new IntegrationError(info.id, "nao_configurada", "As URLs de feed da Awin precisam usar https.");
    }
    const states = await Promise.all(urls.map((u) => ensureFeed(u, env, ctx)));
    const offers: RawOffer[] = [];
    for (const state of states) {
      for (const r of searchRows(state.rows, query, ctx.limit)) {
        offers.push({
          source: info.id,
          externalId: r.id,
          title: r.title,
          price: r.price,
          currency: "BRL",
          condition: r.condition,
          url: r.url,
          seller: r.merchant,
          marketplace: r.merchant,
          brand: r.brand,
          availability: r.availability,
          freeShipping: r.shippingCost === 0 ? true : r.shippingCost != null ? false : null,
          shippingCost: r.shippingCost,
          imageUrl: r.imageUrl,
          fetchedAt: state.fetchedAt,
          sourceUpdatedAt: r.updatedAt,
        });
      }
    }
    return offers;
  },
};
