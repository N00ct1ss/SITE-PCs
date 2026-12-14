import { NextResponse, type NextRequest } from "next/server";
import { BRANDS } from "@/lib/catalog";
import { liveSearch } from "@/lib/live/service";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { filtersFromParams, MARKET_FILTER_IDS } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/ofertas?q=...&min=&max=&cond=&marca=&loja=&ordem=&res=&hz=&pol=
 * Consulta as fontes externas ativas (no servidor) e devolve anúncios reais agrupados por produto.
 * Credenciais ficam apenas no servidor; a resposta nunca as inclui.
 */
export async function GET(request: NextRequest) {
  const limit = rateLimit(`ofertas:${clientKey(request.headers)}`, 30, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Muitas buscas em pouco tempo. Tente novamente em instantes." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  }
  const f = filtersFromParams(request.nextUrl.searchParams, BRANDS, MARKET_FILTER_IDS);
  try {
    const result = await liveSearch(f.q, {
      min: f.min,
      max: f.max,
      cond: f.cond,
      brand: f.brand,
      source: f.market && !f.market.startsWith("loja-") && f.market !== "marketplace-c" ? f.market : null,
      sort: f.sort,
      specs: f.specs,
      cat: f.cat,
    }, process.env);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível consultar as fontes agora." }, { status: 500 });
  }
}
