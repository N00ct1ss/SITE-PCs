import { isCategoryId } from "@/lib/categories";
import { sanitizeInput } from "@/lib/text";
import { catalog } from "@/lib/catalog";
import { INTEGRATIONS } from "@/lib/integrations/info";
import type { ConditionFilter, Resolution, SortKey } from "@/lib/types";
import type { SearchFilters } from "@/lib/search/engine";

/** Valores aceitos no filtro de loja: lojas de exemplo + fontes reais. */
export const MARKET_FILTER_IDS: string[] = [...catalog.marketplaces.map((m) => m.id), ...INTEGRATIONS.filter((i) => i.implemented).map((i) => i.id)];
const RESOLUTIONS: Resolution[] = ["fhd", "qhd", "4k"];

export const LIMITS = { query: 120, name: 80, email: 254, password: 128, message: 2000, subject: 120 };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | null {
  const v = value.trim();
  if (!v) return "Informe seu e-mail.";
  if (v.length > LIMITS.email || !EMAIL_RE.test(v)) return "E-mail inválido.";
  return null;
}

export function validateName(value: string): string | null {
  const v = sanitizeInput(value, LIMITS.name + 1);
  if (v.length < 2) return "Informe seu nome (mínimo de 2 caracteres).";
  if (v.length > LIMITS.name) return `Use no máximo ${LIMITS.name} caracteres.`;
  return null;
}

export function validatePassword(value: string): string | null {
  if (value.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (value.length > LIMITS.password) return "Senha longa demais.";
  if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) return "Use letras e números na senha.";
  return null;
}

/** Converte texto em preço inteiro válido (R$), ou null. */
export function parsePrice(value: string | null | undefined): number | null {
  if (value == null) return null;
  const cleaned = String(value).replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Math.round(Number(cleaned));
  return Number.isFinite(n) && n > 0 && n <= 10_000_000 ? n : null;
}

const SORTS: SortKey[] = ["relevancia", "menor-preco", "maior-preco", "custo-beneficio"];
const CONDS: ConditionFilter[] = ["novo", "usado", "qualquer"];

export function isSortKey(v: unknown): v is SortKey {
  return typeof v === "string" && (SORTS as string[]).includes(v);
}

/** Lê e valida os filtros de busca a partir da URL (lista branca de parâmetros). */
export function filtersFromParams(params: URLSearchParams, brands: string[], marketplaces: string[]): SearchFilters {
  const cond = params.get("cond");
  const cat = params.get("cat");
  const brand = params.get("marca");
  const market = params.get("loja");
  const sort = params.get("ordem");
  const res = params.get("res");
  const hz = Number(params.get("hz"));
  const pol = Number(params.get("pol")?.replace(",", "."));
  const specs: NonNullable<SearchFilters["specs"]> = {};
  if (res && (RESOLUTIONS as string[]).includes(res)) specs.resolution = res as Resolution;
  if (Number.isInteger(hz) && hz >= 60 && hz <= 600) specs.refreshHz = hz;
  if (Number.isFinite(pol) && pol >= 5 && pol <= 100) specs.sizeIn = Math.round(pol * 10) / 10;
  return {
    specs,
    q: sanitizeInput(params.get("q") ?? "", LIMITS.query),
    min: parsePrice(params.get("min")),
    max: parsePrice(params.get("max")),
    cond: cond && (CONDS as string[]).includes(cond) ? (cond as ConditionFilter) : null,
    cat: isCategoryId(cat) ? cat : null,
    brand: brand && brands.includes(brand) ? brand : null,
    market: market && marketplaces.includes(market) ? market : null,
    sort: isSortKey(sort) ? sort : "relevancia",
  };
}

export function filtersToParams(f: SearchFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.min) p.set("min", String(f.min));
  if (f.max) p.set("max", String(f.max));
  if (f.cond) p.set("cond", f.cond);
  if (f.cat) p.set("cat", f.cat);
  if (f.brand) p.set("marca", f.brand);
  if (f.market) p.set("loja", f.market);
  if (f.sort && f.sort !== "relevancia") p.set("ordem", f.sort);
  if (f.specs?.resolution) p.set("res", f.specs.resolution);
  if (f.specs?.refreshHz) p.set("hz", String(f.specs.refreshHz));
  if (f.specs?.sizeIn) p.set("pol", String(f.specs.sizeIn));
  return p;
}
