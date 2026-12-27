import type { NextRequest } from "next/server";
import { liveFiltersFrom } from "@/lib/live/params";
import { liveSearchStream } from "@/lib/live/service";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/ofertas/stream?q=... — mesma busca de /api/ofertas, transmitida em NDJSON:
 * uma linha JSON a cada fonte que responde, para a página mostrar resultados aos poucos.
 */
export async function GET(request: NextRequest) {
  const limit = rateLimit(`ofertas:${clientKey(request.headers)}`, 30, 60_000);
  if (!limit.ok) {
    return Response.json({ error: "Muitas buscas em pouco tempo. Tente novamente em instantes." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  }
  const { q, filters } = liveFiltersFrom(request.nextUrl.searchParams);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await liveSearchStream(q, filters, process.env, (snapshot) => controller.enqueue(encoder.encode(`${JSON.stringify(snapshot)}\n`)));
      } catch {
        controller.enqueue(encoder.encode(`${JSON.stringify({ error: "Não foi possível consultar as fontes agora." })}\n`));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
