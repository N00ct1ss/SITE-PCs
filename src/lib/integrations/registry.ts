import { adapter as amazon } from "./adapters/amazon";
import { adapter as awin } from "./adapters/awin";
import { adapter as lomadee } from "./adapters/lomadee";
import { adapter as mercadoLivre } from "./adapters/mercadolivre";
import { adapter as olx } from "./adapters/olx";
import { adapter as pichau } from "./adapters/pichau";
import { adapter as shopee } from "./adapters/shopee";
import { searchWeb, webStatus } from "@/lib/live/web-discovery";
import type { IntegrationStatus } from "./info";
import { IntegrationError, type Env, type IntegrationErrorKind, type MarketplaceAdapter } from "./types";

/** Uso exclusivo no servidor (rotas /api). Para adicionar uma fonte, registre o adaptador aqui. */
export const ADAPTERS: MarketplaceAdapter[] = [lomadee, shopee, amazon, awin, mercadoLivre, pichau, olx];

export function integrationStatuses(env: Env): { id: string; status: IntegrationStatus }[] {
  return [...ADAPTERS.map((a) => ({ id: a.info.id, status: a.status(env) })), { id: "brave-search", status: webStatus(env) }];
}

export interface ConnectionCheck {
  id: string;
  status: IntegrationStatus;
  result: "ok" | "sem_resultados" | IntegrationErrorKind | "nao_testada";
  message: string;
  count: number;
  ms: number | null;
  checkedAt: string;
}

/** Testa cada integração ativa com uma consulta real (no servidor). */
export async function checkConnections(env: Env, query = "rtx 4060", deps = { fetch: globalThis.fetch.bind(globalThis), now: () => new Date() }): Promise<ConnectionCheck[]> {
  const web: MarketplaceAdapter = {
    info: { id: "brave-search", name: "Brave Search", access: "", requiredEnv: [], docsUrl: null, notes: "", setup: [], implemented: true },
    status: webStatus,
    searchOffers: async (q, e, ctx) => (await searchWeb(q, e, ctx)).map(() => ({}) as never),
  };
  return Promise.all(
    [...ADAPTERS, web].map(async (a): Promise<ConnectionCheck> => {
      const status = a.status(env);
      const checkedAt = deps.now().toISOString();
      if (status !== "ativa") return { id: a.info.id, status, result: "nao_testada", message: "Não configurada: teste não executado.", count: 0, ms: null, checkedAt };
      const started = Date.now();
      try {
        const offers = await a.searchOffers(query, env, { fetch: deps.fetch, now: deps.now, limit: 5 });
        return {
          id: a.info.id,
          status,
          result: offers.length ? "ok" : "sem_resultados",
          message: offers.length ? `Conectada: ${offers.length} anúncio(s) para “${query}”.` : `Conectada, mas sem anúncios para “${query}”.`,
          count: offers.length,
          ms: Date.now() - started,
          checkedAt,
        };
      } catch (e) {
        const err = e instanceof IntegrationError ? e : new IntegrationError(a.info.id, "indisponivel", "Erro inesperado.");
        return { id: a.info.id, status, result: err.kind, message: err.message, count: 0, ms: Date.now() - started, checkedAt };
      }
    }),
  );
}
