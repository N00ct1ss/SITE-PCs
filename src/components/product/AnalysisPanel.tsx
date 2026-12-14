"use client";

import { forwardRef, useState } from "react";
import { CircleCheck, ShieldCheck, Sparkles } from "lucide-react";
import { Badge, Button, Panel } from "@/components/ui";
import { getAnalyzer, type AnalysisResult, type Rating } from "@/lib/analysis";
import { marketplaceName } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { usePriceHistory } from "@/lib/store";
import type { Offer, Product } from "@/lib/types";

export const RATING_TONE: Record<Rating, "ok" | "accent" | "neutral" | "bad" | "warn"> = {
  excelente: "ok",
  bom: "accent",
  normal: "neutral",
  elevado: "bad",
  insuficiente: "warn",
};

export const AnalysisPanel = forwardRef<HTMLDivElement, { product: Product; offers: Offer[]; offer: Offer }>(function AnalysisPanel(
  { product, offers, offer },
  ref,
) {
  const history = usePriceHistory()[product.id] ?? [];
  const [state, setState] = useState<{ offerId: string; result: AnalysisResult } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const result = state?.offerId === offer.id ? state.result : null;

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await getAnalyzer().analyze({ product, offer, allOffers: offers, marketplaceName: marketplaceName(offer.marketplaceId), history });
      setState({ offerId: offer.id, result: r });
    } catch {
      setError("Não foi possível analisar agora. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Panel ref={ref} className="scroll-mt-28 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Sparkles className="size-5 text-accent-soft" aria-hidden /> Análise de oferta
          </h2>
          <p className="mt-1 text-sm text-muted">
            Oferta selecionada: {formatPrice(offer.price)} · {offer.condition === "novo" ? "novo" : "usado"} · {marketplaceName(offer.marketplaceId)}
          </p>
        </div>
        <Button variant="primary" onClick={run} loading={loading}>
          {!loading && <Sparkles className="size-4" aria-hidden />}
          {loading ? "Analisando…" : result ? "Analisar novamente" : "Analisar com PC FINDER"}
        </Button>
      </div>
      {error && <p className="mt-3 text-sm text-bad">{error}</p>}
      {result && (
        <div className="mt-5 animate-rise space-y-4" aria-live="polite">
          <Badge tone={RATING_TONE[result.rating]} className="px-3 py-1 text-sm">
            {result.label}
          </Badge>
          <p className="leading-relaxed text-ink/90">{result.summary}</p>
          <dl className="grid gap-2 sm:grid-cols-2">
            {result.factors.map((f) => (
              <div key={f.label} className="flex justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm">
                <dt className="text-muted">{f.label}</dt>
                <dd className="text-right font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
          <div>
            <p className="mb-2 text-sm font-semibold">Antes de comprar, confira:</p>
            <ul className="space-y-1.5">
              {result.checks.map((c) => (
                <li key={c} className="flex gap-2 text-sm text-muted">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-accent-soft" aria-hidden />
                  {c}
                </li>
              ))}
            </ul>
          </div>
          <p className="flex gap-2 text-xs text-faint">
            <ShieldCheck className="size-4 shrink-0" aria-hidden />
            {result.disclaimer} Motor: {result.engine}.
          </p>
        </div>
      )}
    </Panel>
  );
});
