import { CATEGORY_LABEL } from "@/lib/categories";
import { INTEGRATION_NAME, type IntegrationStatus } from "@/lib/integrations/info";
import { ADAPTERS } from "@/lib/integrations/registry";
import { IntegrationError, type Env, type IntegrationErrorKind, type MarketplaceAdapter, type RawOffer } from "@/lib/integrations/types";
import { parseQuery } from "@/lib/search/parser";
import { normalizeText } from "@/lib/text";
import { aggregate, type AggregateResult, type LiveFilters } from "./aggregate";
import { buildSourceQuery } from "./normalize";

/**
 * Busca ao vivo: consulta todas as fontes ativas em paralelo, com cache curto
 * por consulta, e agrega os anúncios (normalização, deduplicação, agrupamento).
 * Executa somente no servidor.
 */

export type SourceState = "ok" | "sem_resultados" | IntegrationStatus | IntegrationErrorKind;

export interface SourceReport {
  id: string;
  name: string;
  state: SourceState;
  message: string;
  count: number;
  ms: number | null;
  cached: boolean;
  fetchedAt: string | null;
}

export interface LiveSearchResponse extends AggregateResult {
  query: string;
  sourceQuery: string;
  sources: SourceReport[];
  activeSources: number;
  searchedAt: string;
}

export interface LiveDeps {
  fetch: typeof fetch;
  now: () => Date;
}

const STATE_MESSAGE: Record<string, string> = {
  nao_configurada: "Credenciais não configuradas no servidor.",
  aguardando_parceria: "Sem API ou feed autorizado disponível ainda.",
};

interface CacheEntry {
  at: number;
  offers: RawOffer[];
  fetchedAt: string;
}
const cache = new Map<string, CacheEntry>();
const MAX_CACHE = 300;

function cacheTtlMs(env: Env): number {
  const s = Number(env.PCF_LIVE_CACHE_SECONDS ?? 600);
  return Number.isFinite(s) && s >= 0 ? s * 1000 : 600_000;
}

export function clearLiveCache() {
  cache.clear();
}

async function runSource(adapter: MarketplaceAdapter, query: string, env: Env, deps: LiveDeps, limit: number) {
  const key = `${adapter.info.id}:${limit}:${normalizeText(query)}`;
  const ttl = cacheTtlMs(env);
  const hit = cache.get(key);
  const nowMs = deps.now().getTime();
  if (hit && nowMs - hit.at < ttl) return { offers: hit.offers, cached: true, ms: 0, fetchedAt: hit.fetchedAt };
  const started = Date.now();
  const offers = await adapter.searchOffers(query, env, { fetch: deps.fetch, now: deps.now, limit });
  const fetchedAt = deps.now().toISOString();
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: nowMs, offers, fetchedAt });
  return { offers, cached: false, ms: Date.now() - started, fetchedAt };
}

export function sourceQueryFor(q: string, cat: string | null | undefined): string {
  const parsed = parseQuery(q);
  const query = buildSourceQuery(parsed);
  if (query) return query;
  return cat && cat in CATEGORY_LABEL ? normalizeText(CATEGORY_LABEL[cat as keyof typeof CATEGORY_LABEL]) : "";
}

export async function liveSearch(
  q: string,
  filters: LiveFilters & { cat?: string | null },
  env: Env,
  deps: LiveDeps = { fetch: globalThis.fetch.bind(globalThis), now: () => new Date() },
  adapters: MarketplaceAdapter[] = ADAPTERS,
): Promise<LiveSearchResponse> {
  const parsed = parseQuery(q);
  const sourceQuery = sourceQueryFor(q, filters.cat);
  const searchedAt = deps.now().toISOString();
  const empty: AggregateResult = {
    groups: [],
    total: 0,
    hidden: { duplicates: 0, irrelevant: 0, accessories: 0, defects: 0, specs: 0, unknownCondition: 0, outOfRange: 0 },
    notes: [],
  };

  const reports: SourceReport[] = [];
  const active = adapters.filter((a) => a.status(env) === "ativa");
  for (const a of adapters) {
    const status = a.status(env);
    if (status !== "ativa") {
      reports.push({ id: a.info.id, name: a.info.name, state: status, message: STATE_MESSAGE[status] ?? "", count: 0, ms: null, cached: false, fetchedAt: null });
    }
  }
  if (!sourceQuery || !active.length) {
    return {
      ...empty,
      notes: sourceQuery ? [] : ["Digite um produto para buscar anúncios reais."],
      query: q,
      sourceQuery,
      sources: reports,
      activeSources: active.length,
      searchedAt,
    };
  }

  const all: RawOffer[] = [];
  const results = await Promise.all(
    active.map(async (a) => {
      try {
        const r = await runSource(a, sourceQuery, env, deps, 40);
        all.push(...r.offers);
        return {
          id: a.info.id,
          name: a.info.name,
          state: (r.offers.length ? "ok" : "sem_resultados") as SourceState,
          message: r.offers.length ? `${r.offers.length} anúncio(s) recebidos.` : "A fonte não retornou anúncios para esta busca.",
          count: r.offers.length,
          ms: r.ms,
          cached: r.cached,
          fetchedAt: r.fetchedAt,
        };
      } catch (e) {
        const err = e instanceof IntegrationError ? e : new IntegrationError(a.info.id, "indisponivel", "Erro inesperado ao consultar a fonte.");
        return { id: a.info.id, name: INTEGRATION_NAME[a.info.id] ?? a.info.name, state: err.kind, message: err.message, count: 0, ms: null, cached: false, fetchedAt: null };
      }
    }),
  );
  reports.unshift(...results);
  const agg = aggregate(all, parsed, filters);
  return { ...agg, query: q, sourceQuery, sources: reports, activeSources: active.length, searchedAt };
}
