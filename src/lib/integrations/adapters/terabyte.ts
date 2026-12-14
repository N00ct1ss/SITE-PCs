import { INTEGRATIONS } from "../info";
import { pendingAdapter, type MarketplaceAdapter } from "../types";

/**
 * Adaptador: terabyteshop.
 * Sem API, feed ou programa autorizado disponível ainda: o status aparece em /integracoes
 * e nenhuma oferta é retornada. Ao obter acesso, implemente searchOffers() aqui e marque
 * implemented: true em ../info.ts.
 */
export const adapter: MarketplaceAdapter = pendingAdapter(INTEGRATIONS.find((i) => i.id === "terabyteshop")!);
