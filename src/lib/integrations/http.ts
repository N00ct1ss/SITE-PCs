import { IntegrationError, type Env, type SearchContext } from "./types";

/**
 * Utilitários HTTP do servidor para as integrações: tempo limite, classificação
 * de erros e cache de tokens OAuth. Nunca registra credenciais em logs.
 */

/**
 * Endereço da API. Por padrão o oficial; a variável de sobrescrita existe só para
 * testes com simuladores locais e aceita http apenas em localhost.
 */
export function endpoint(env: Env, overrideKey: string, official: string): string {
  const value = env[overrideKey];
  if (!value) return official;
  const url = new URL(value);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !local) throw new Error(`${overrideKey} precisa usar https.`);
  return value.replace(/\/$/, "");
}

function signalWith(ctx: SearchContext, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return ctx.signal ? AbortSignal.any([ctx.signal, timeout]) : timeout;
}

export interface JsonResponse<T> {
  status: number;
  body: T;
}

/** Faz a requisição e converte falhas em IntegrationError com tipo claro. */
export async function requestJson<T>(
  integrationId: string,
  ctx: SearchContext,
  url: string,
  init: RequestInit,
  timeoutMs = 8000,
): Promise<JsonResponse<T>> {
  let res: Response;
  try {
    res = await ctx.fetch(url, { ...init, signal: signalWith(ctx, timeoutMs), cache: "no-store" });
  } catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new IntegrationError(integrationId, "indisponivel", timeout ? "Tempo limite excedido ao consultar a fonte." : "Falha de rede ao consultar a fonte.");
  }
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    if (res.ok) throw new IntegrationError(integrationId, "resposta_invalida", "A fonte respondeu em formato inesperado.", res.status);
  }
  if (!res.ok) throw httpError(integrationId, res.status, body);
  return { status: res.status, body: body as T };
}

export function httpError(integrationId: string, status: number, body: unknown): IntegrationError {
  const detail = extractMessage(body);
  const suffix = detail ? ` (${detail})` : "";
  if (status === 401) return new IntegrationError(integrationId, "credenciais_invalidas", `Credenciais recusadas pela fonte (HTTP 401)${suffix}.`, status);
  if (status === 403) return new IntegrationError(integrationId, "acesso_negado", `Acesso negado pela fonte (HTTP 403)${suffix}.`, status);
  if (status === 429) return new IntegrationError(integrationId, "limite_de_requisicoes", "Limite de requisições da fonte atingido (HTTP 429).", status);
  if (status >= 500) return new IntegrationError(integrationId, "indisponivel", `A fonte está instável (HTTP ${status}).`, status);
  return new IntegrationError(integrationId, "resposta_invalida", `A fonte recusou a consulta (HTTP ${status})${suffix}.`, status);
}

function extractMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const m = b.message ?? b.error_description ?? b.error ?? (Array.isArray(b.errors) ? (b.errors[0] as { message?: unknown })?.message : undefined);
  return typeof m === "string" ? m.slice(0, 160) : null;
}

/* ---------- Cache de tokens OAuth (memória do servidor) ---------- */

const tokens = new Map<string, { value: string; expiresAt: number }>();

export async function cachedToken(key: string, now: () => Date, fetcher: () => Promise<{ token: string; expiresIn: number }>): Promise<string> {
  const hit = tokens.get(key);
  if (hit && hit.expiresAt > now().getTime()) return hit.value;
  const { token, expiresIn } = await fetcher();
  tokens.set(key, { value: token, expiresAt: now().getTime() + Math.max(30, expiresIn - 60) * 1000 });
  return token;
}

export function dropToken(key: string) {
  tokens.delete(key);
}

/* ---------- Leitura tolerante de JSON (camelCase ou PascalCase) ---------- */

export function get(obj: unknown, ...path: string[]): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (!cur || typeof cur !== "object") return undefined;
    const rec = cur as Record<string, unknown>;
    if (key in rec) {
      cur = rec[key];
      continue;
    }
    const lower = key.toLowerCase();
    const found = Object.keys(rec).find((k) => k.toLowerCase() === lower);
    cur = found ? rec[found] : undefined;
  }
  return cur;
}

export function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const n = Number(value.replace(/[^\d.,-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}
