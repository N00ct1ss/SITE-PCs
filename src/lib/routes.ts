export const ROUTES = {
  home: "/",
  search: "/busca",
  product: "/produto",
  compare: "/comparar",
  favorites: "/favoritos",
  login: "/login",
  signup: "/cadastro",
  profile: "/perfil",
  about: "/sobre",
  contact: "/contato",
  privacy: "/privacidade",
  terms: "/termos",
  alerts: "/alertas",
  plans: "/planos",
  integrations: "/integracoes",
  categories: "/categorias",
} as const;

export function productHref(id: string): string {
  return `${ROUTES.product}?id=${encodeURIComponent(id)}`;
}

export function searchHref(params: Record<string, string | number | null | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== "") p.set(k, String(v));
  const qs = p.toString();
  return qs ? `${ROUTES.search}?${qs}` : ROUTES.search;
}

/** Só permite redirecionamentos internos (evita open redirect em ?next=). */
export function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : ROUTES.profile;
}
