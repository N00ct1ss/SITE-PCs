import { NextResponse, type NextRequest } from "next/server";
import { checkConnections, integrationStatuses } from "@/lib/integrations/registry";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/integrations — status de cada marketplace (nunca expõe credenciais).
 * GET /api/integrations?testar=1 — executa uma consulta real em cada integração ativa.
 */
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get("testar") === "1") {
    const limit = rateLimit(`testar:${clientKey(request.headers)}`, 3, 60_000);
    if (!limit.ok) return NextResponse.json({ error: "Aguarde um minuto para testar de novo." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
    const checks = await checkConnections(process.env);
    return NextResponse.json({ checks }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ integrations: integrationStatuses(process.env) }, { headers: { "Cache-Control": "no-store" } });
}
