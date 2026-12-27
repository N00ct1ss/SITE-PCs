import { BRANDS } from "@/lib/catalog";
import { filtersFromParams, MARKET_FILTER_IDS } from "@/lib/validation";
import type { LiveFilters } from "./aggregate";

/** Converte os parâmetros da URL (mesmos da página /busca) em filtros da busca ao vivo. */
export function liveFiltersFrom(params: URLSearchParams): { q: string; filters: LiveFilters } {
  const f = filtersFromParams(params, BRANDS, MARKET_FILTER_IDS);
  const demoStore = f.market?.startsWith("loja-") || f.market === "marketplace-c";
  return {
    q: f.q,
    filters: {
      min: f.min,
      max: f.max,
      cond: f.cond,
      brand: f.brand,
      source: f.market && !demoStore ? f.market : null,
      sort: f.sort,
      specs: f.specs,
      cat: f.cat,
    },
  };
}
