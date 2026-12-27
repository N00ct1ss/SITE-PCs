import { CATEGORY_LABEL } from "@/lib/categories";
import { INTEGRATION_NAME, type IntegrationStatus } from "@/lib/integrations/info";
import { ADAPTERS } from "@/lib/integrations/registry";
import { IntegrationError, type Env, type IntegrationErrorKind, type MarketplaceAdapter, type RawOffer } from "@/lib/integrations/types";
import { parseQuery } from "@/lib/search/parser";
import { normalizeText } from "@/lib/text";
import { aggregate, type AggregateResult, type LiveFilters } from "./aggregate";
import { buildSourceQuery, flagsFor } from "./normalize";
import { searchWeb, webStatus, type WebResult } from "./web-discovery";

/**
 * Busca ao vivo: consulta todas as fontes ativas em paralelo, com cache por consulta,
 * e agrega os anúncios (normalização, deduplicação, agrupamento). A cada fonte que
 * responde, um novo retrato do resultado é emitido (resultados progressivos).
 * Executa somente no servidor.
 */

export type SourceState = "ok" | "sem_resultados" | "consultando" | IntegrationStatus | IntegrationErrorKind;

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
  /** Fontes ainda sem resposta (enquanto o resultado é transmitido). */
  pending: string[];
  /** Páginas encontradas pelo buscador da web: fora da comparação de preços atuais. */
  web: WebResult[];
  done: boolean;
  searchedAt: string;
}

export interface LiveDeps {
  fetch: typeof fetch;
  now: () => Date;
}

/** Nome curto exibido nos indicadores de status. */
const SHORT_NAME: Record<string, string> = { lomadee: "Lomadee", "brave-search": "Brave Search" };
const shortName = (id: string, fallback: string) => SHORT_NAME[id] ?? fallback;

const STATE_MESSAGE: Record<string, string> = {
  nao_configurada: "Credenciais não configuradas no servidor.",
  aguardando_parceria: "Sem API ou feed autorizado disponível ainda.",
};

interface CacheEntry<T> {
  at: number;
  data: T;
  fetchedAt: string;
}
const cache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE = 400;

function cacheTtlMs(env: Env): number {
  const s = Number(env.PCF_LIVE_CACHE_SECONDS ?? 600);
  return Number.isFinite(s) && s >= 0 ? s * 1000 : 600_000;
}

export function clearLiveCache() {
  cache.clear();
}

async function cached<T>(key: string, env: Env, deps: LiveDeps, run: () => Promise<T>) {
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  const nowMs = deps.now().getTime();
  if (hit && nowMs - hit.at < cacheTtlMs(env)) return { data: hit.data, cached: true, ms: 0, fetchedAt: hit.fetchedAt };
  const started = Date.now();
  const data = await run();
  const fetchedAt = deps.now().toISOString();
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: nowMs, data, fetchedAt });
  return { data, cached: false, ms: Date.now() - started, fetchedAt };
}

export function sourceQueryFor(q: string, cat: string | null | undefined): string {
  const query = buildSourceQuery(parseQuery(q));
  if (query) return query;
  return cat && cat in CATEGORY_LABEL ? normalizeText(CATEGORY_LABEL[cat as keyof typeof CATEGORY_LABEL]) : "";
}

const defaultDeps = (): LiveDeps => ({ fetch: globalThis.fetch.bind(globalThis), now: () => new Date() });

/**
 * Executa a busca e chama onUpdate a cada fonte concluída. Retorna o resultado final.
 */
export async function liveSearchStream(
  q: string,
  filters: LiveFilters,
  env: Env,
  onUpdate: (snapshot: LiveSearchResponse) => void,
  deps: LiveDeps = defaultDeps(),
  adapters: MarketplaceAdapter[] = ADAPTERS,
): Promise<LiveSearchResponse> {
  const parsed = parseQuery(q);
  const sourceQuery = sourceQueryFor(q, filters.cat);
  const searchedAt = deps.now().toISOString();
  const active = adapters.filter((a) => a.status(env) === "ativa");
  const webActive = webStatus(env) === "ativa";

  const reports = new Map<string, SourceReport>();
  const report = (r: SourceReport) => reports.set(r.id, r);
  for (const a of adapters) {
    const status = a.status(env);
    report({
      id: a.info.id,
      name: shortName(a.info.id, a.info.name),
      state: status === "ativa" ? "consultando" : status,
      message: status === "ativa" ? "Consultando…" : (STATE_MESSAGE[status] ?? ""),
      count: 0,
      ms: null,
      cached: false,
      fetchedAt: null,
    });
  }
  const webState = webStatus(env);
  report({
    id: "brave-search",
    name: "Brave Search",
    state: webActive ? "consultando" : webState,
    message: webActive ? "Consultando…" : (STATE_MESSAGE[webState] ?? ""),
    count: 0,
    ms: null,
    cached: false,
    fetchedAt: null,
  });

  const offers: RawOffer[] = [];
  let web: WebResult[] = [];
  const pending = new Set<string>(sourceQuery ? [...active.map((a) => a.info.id), ...(webActive ? ["brave-search"] : [])] : []);

  const snapshot = (): LiveSearchResponse => {
    const agg = aggregate(offers, parsed, filters);
    const queryTokens = new Set([...parsed.textTokens, ...parsed.modelTokens]);
    const webFiltered = web.filter((w) => {
      const f = flagsFor(w.title, queryTokens, parsed.modelTokens);
      if (f.accessory || f.defect) return false;
      const t = ` ${normalizeText(w.title)} `;
      return parsed.modelTokens.every((m) => t.includes(` ${m}`));
    });
    return {
      ...agg,
      notes: sourceQuery ? agg.notes : ["Digite um produto para buscar anúncios reais."],
      query: q,
      sourceQuery,
      sources: [...reports.values()].sort((a, b) => order(a) - order(b)),
      activeSources: active.length + (webActive ? 1 : 0),
      pending: [...pending],
      web: webFiltered.slice(0, 12),
      done: pending.size === 0,
      searchedAt,
    };
  };
  const order = (r: SourceReport) => (["ok", "consultando", "sem_resultados"].includes(r.state) ? 0 : ["nao_configurada", "aguardando_parceria"].includes(r.state) ? 2 : 1);

  if (!pending.size) {
    const final = snapshot();
    onUpdate(final);
    return final;
  }
  onUpdate(snapshot());

  const fail = (id: string, name: string, e: unknown) => {
    const err = e instanceof IntegrationError ? e : new IntegrationError(id, "indisponivel", "Erro inesperado ao consultar a fonte.");
    report({ id, name, state: err.kind, message: err.message, count: 0, ms: null, cached: false, fetchedAt: null });
  };

  const tasks = active.map(async (a) => {
    try {
      const r = await cached(`${a.info.id}:${normalizeText(sourceQuery)}`, env, deps, () =>
        a.searchOffers(sourceQuery, env, { fetch: deps.fetch, now: deps.now, limit: 40 }),
      );
      offers.push(...r.data);
      report({
        id: a.info.id,
        name: shortName(a.info.id, a.info.name),
        state: r.data.length ? "ok" : "sem_resultados",
        message: r.data.length ? `${r.data.length} anúncio(s) recebidos.` : "A fonte não retornou anúncios para esta busca.",
        count: r.data.length,
        ms: r.ms,
        cached: r.cached,
        fetchedAt: r.fetchedAt,
      });
    } catch (e) {
      fail(a.info.id, a.info.name, e);
    } finally {
      pending.delete(a.info.id);
      onUpdate(snapshot());
    }
  });
  if (webActive) {
    tasks.push(
      (async () => {
        try {
          const r = await cached(`brave:${normalizeText(sourceQuery)}`, env, deps, () => searchWeb(sourceQuery, env, { fetch: deps.fetch, now: deps.now, limit: 20 }));
          web = r.data;
          report({
            id: "brave-search",
            name: "Brave Search",
            state: r.data.length ? "ok" : "sem_resultados",
            message: r.data.length ? `${r.data.length} página(s) de lojas encontradas.` : "Nenhuma página de loja encontrada.",
            count: r.data.length,
            ms: r.ms,
            cached: r.cached,
            fetchedAt: r.fetchedAt,
          });
        } catch (e) {
          fail("brave-search", "Brave Search", e);
        } finally {
          pending.delete("brave-search");
          onUpdate(snapshot());
        }
      })(),
    );
  }
  await Promise.all(tasks);
  return snapshot();
}

/** Versão sem transmissão: aguarda todas as fontes. */
export function liveSearch(q: string, filters: LiveFilters, env: Env, deps: LiveDeps = defaultDeps(), adapters: MarketplaceAdapter[] = ADAPTERS) {
  return liveSearchStream(q, filters, env, () => {}, deps, adapters);
}
