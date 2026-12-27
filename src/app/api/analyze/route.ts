import { NextResponse, type NextRequest } from "next/server";
import { getAnalyzer } from "@/lib/analysis";
import { getOffers, getProduct, marketplaceName } from "@/lib/catalog";

export const dynamic = "force-dynamic";

/**
 * POST /api/analyze  { "productId": "...", "offerId": "..." }
 * Ponto de integração para um provedor de IA no servidor (chaves ficam só aqui).
 * Hoje usa o analisador por regras locais.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }
  const { productId, offerId } = (body ?? {}) as { productId?: unknown; offerId?: unknown };
  if (typeof productId !== "string" || productId.length > 120) return NextResponse.json({ error: "productId inválido." }, { status: 400 });
  const product = getProduct(productId);
  if (!product) return NextResponse.json({ error: "Produto não encontrado." }, { status: 404 });
  const offers = getOffers(product.id);
  const offer = typeof offerId === "string" ? offers.find((o) => o.id === offerId) : offers[0];
  if (!offer) return NextResponse.json({ error: "Oferta não encontrada." }, { status: 404 });
  const result = await getAnalyzer().analyze({
    product,
    offer,
    allOffers: offers,
    marketplaceName: marketplaceName(offer.marketplaceId),
    history: [],
  });
  return NextResponse.json(result);
}
