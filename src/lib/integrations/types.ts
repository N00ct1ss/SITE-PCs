import type { Condition } from "@/lib/types";
import type { IntegrationInfo, IntegrationStatus } from "./info";

export type LiveCondition = Condition | "nao_informado";
export type LiveAvailability = "disponivel" | "indisponivel" | "nao_informada";

/** Anúncio real vindo de uma fonte autorizada, já normalizado para o formato do PC FINDER. */
export interface RawOffer {
  /** Integração de origem (mercado-livre, shopee, amazon-br, awin). */
  source: string;
  externalId: string;
  title: string;
  price: number;
  currency: "BRL";
  condition: LiveCondition;
  url: string;
  seller: string | null;
  /** Nome exibido da loja/marketplace (ex.: "Mercado Livre", "KaBuM!"). */
  marketplace: string;
  brand: string | null;
  availability: LiveAvailability;
  freeShipping: boolean | null;
  shippingCost: number | null;
  imageUrl: string | null;
  /** Momento em que o PC FINDER consultou a fonte. */
  fetchedAt: string;
  /** Atualização informada pela própria fonte, quando existir. */
  sourceUpdatedAt: string | null;
}

export type Env = Record<string, string | undefined>;

export interface SearchContext {
  fetch: typeof fetch;
  now: () => Date;
  /** Máximo de anúncios por fonte. */
  limit: number;
  signal?: AbortSignal;
}

/**
 * Contrato de cada marketplace. Nova fonte = novo arquivo em ./adapters
 * implementando esta interface + registro em ./registry.ts.
 */
export interface MarketplaceAdapter {
  info: IntegrationInfo;
  status(env: Env): IntegrationStatus;
  searchOffers(query: string, env: Env, ctx: SearchContext): Promise<RawOffer[]>;
}

export type IntegrationErrorKind =
  | "nao_configurada"
  | "aguardando_parceria"
  | "credenciais_invalidas"
  | "acesso_negado"
  | "limite_de_requisicoes"
  | "indisponivel"
  | "resposta_invalida";

export class IntegrationError extends Error {
  readonly integrationId: string;
  readonly kind: IntegrationErrorKind;
  readonly httpStatus?: number;
  constructor(integrationId: string, kind: IntegrationErrorKind, message: string, httpStatus?: number) {
    super(message);
    this.name = "IntegrationError";
    this.integrationId = integrationId;
    this.kind = kind;
    this.httpStatus = httpStatus;
  }
}

/** Verdadeiro se todas as variáveis exigidas existem ("A + B | C" = (A e B) ou C). */
export function hasEnv(env: Env, spec: string): boolean {
  return spec.split("|").some((alt) =>
    alt
      .split("+")
      .map((k) => k.trim())
      .every((k) => Boolean(env[k])),
  );
}

/** Status padrão: ativa somente se implementada e com todas as credenciais definidas. */
export function statusFromEnv(info: IntegrationInfo, env: Env): IntegrationStatus {
  if (!info.implemented) return "aguardando_parceria";
  return info.requiredEnv.every((spec) => hasEnv(env, spec)) ? "ativa" : "nao_configurada";
}

/** Adaptador de uma fonte ainda sem acesso autorizado: informa o status e nunca devolve dados. */
export function pendingAdapter(info: IntegrationInfo): MarketplaceAdapter {
  return {
    info,
    status: (env) => statusFromEnv(info, env),
    async searchOffers() {
      throw new IntegrationError(info.id, "aguardando_parceria", `${info.name}: integração aguardando parceria ou acesso autorizado.`);
    },
  };
}
