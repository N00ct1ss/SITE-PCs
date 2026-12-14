import { NextResponse, type NextRequest } from "next/server";
import { BRANDS, catalog } from "@/lib/catalog";
import { search } from "@/lib/search/engine";
import { filtersFromParams, MARKET_FILTER_IDS } from "@/lib/validation";

export const dynamic = "force-dynamic";

/**
 * GET /api/search — busca na base DEMONSTRATIVA (preços ilustrativos).
 * Anúncios reais da internet: GET /api/ofertas.
 */
export async function GET(request: NextRequest) {
  const filters = filtersFromParams(request.nextUrl.searchParams, BRANDS, MARKET_FILTER_IDS);
  const { parsed, results, notes, alertSuggestion } = search(catalog, filters);
  return NextResponse.json(
    {
      query: filters,
      interpretation: parsed.chips,
      notes,
      alertSuggestion,
      demo: true,
      liveOffersEndpoint: "/api/ofertas",
      results: results.map((r) => ({
        product: r.product,
        bestOffer: r.best,
        offers: r.offers,
        relevance: r.score,
        savingsVsNew: Number(r.value.toFixed(4)),
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
