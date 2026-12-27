"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, ExternalLink, ImageOff, LoaderCircle, Radio, Search, Trophy, Truck } from "lucide-react";
import { RATING_TONE } from "@/components/product/AnalysisPanel";
import { Badge, CardSkeleton, Notice, Panel, buttonClass, cx } from "@/components/ui";
import { formatPrice, TIME_ZONE } from "@/lib/format";
import { EXTERNAL_LINK_PROPS } from "@/lib/links";
import type { LiveGroup, LiveOffer } from "@/lib/live/aggregate";
import type { LiveSearchResponse, SourceReport, SourceState } from "@/lib/live/service";
import type { WebResult } from "@/lib/live/web-discovery";
import { ROUTES } from "@/lib/routes";
import type { SearchFilters } from "@/lib/search/engine";
import { filtersToParams } from "@/lib/validation";

const STATIC_PREVIEW = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";

const STATE_LABEL: Record<SourceState, { label: string; tone: "ok" | "neutral" | "warn" | "bad" }> = {
  ok: { label: "ok", tone: "ok" },
  consultando: { label: "consultando…", tone: "neutral" },
  sem_resultados: { label: "sem resultados", tone: "neutral" },
  ativa: { label: "ativa", tone: "ok" },
  nao_configurada: { label: "não configurada", tone: "warn" },
  aguardando_parceria: { label: "sem acesso autorizado", tone: "neutral" },
  credenciais_invalidas: { label: "credenciais recusadas", tone: "bad" },
  acesso_negado: { label: "acesso negado", tone: "bad" },
  limite_de_requisicoes: { label: "limite atingido", tone: "warn" },
  indisponivel: { label: "indisponível", tone: "bad" },
  resposta_invalida: { label: "erro na resposta", tone: "bad" },
};

const timeFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });

export function consultedLabel(iso: string, now = Date.now()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "horário não informado";
  const min = Math.max(0, Math.round((now - d.getTime()) / 60000));
  const rel = min < 1 ? "agora" : min < 60 ? `há ${min} min` : `há ${Math.round(min / 60)} h`;
  return `consultado às ${timeFmt.format(d)} (${rel})`;
}

function conditionBadge(c: LiveOffer["condition"]) {
  if (c === "novo") return <Badge tone="ok">Novo</Badge>;
  if (c === "usado") return <Badge tone="warn">Usado</Badge>;
  return <Badge>Condição não informada</Badge>;
}

function shippingText(o: LiveOffer): string {
  if (o.freeShipping) return "Frete grátis";
  if (o.shippingCost != null && o.shippingCost > 0) return `Frete ${formatPrice(o.shippingCost)}`;
  return "Frete: consulte no anúncio";
}

function availabilityText(o: LiveOffer): string {
  return o.availability === "disponivel" ? "Disponível" : o.availability === "indisponivel" ? "Indisponível" : "Disponibilidade não informada";
}

function OfferImage({ src, className }: { src?: string | null; className?: string }) {
  return (
    <div className={cx("grid place-items-center overflow-hidden", src ? "bg-white" : "bg-[linear-gradient(180deg,#141418,#0e0e11)]", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-contain p-3 transition duration-300 group-hover:scale-[1.03]" />
      ) : (
        <ImageOff className="size-7 text-faint" strokeWidth={1.4} aria-hidden />
      )}
    </div>
  );
}

function OfferMeta({ offer }: { offer: LiveOffer }) {
  return (
    <>
      <p className="mt-1 truncate text-xs text-muted">
        <span className="font-medium text-ink/85">{offer.marketplace}</span> · Vendedor: {offer.seller ?? "não informado"}
      </p>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-faint">
        <span className={cx("inline-flex items-center gap-1", offer.freeShipping && "text-ok/90")}>
          <Truck className="size-3.5" aria-hidden /> {shippingText(offer)}
        </span>
        <span>· {availabilityText(offer)}</span>
        <span>· {consultedLabel(offer.fetchedAt)}</span>
      </p>
      {offer.missing.length > 0 && <p className="mt-1 text-[11px] text-warn">Não confirmado no título: {offer.missing.join(", ")}</p>}
    </>
  );
}

/** Linha compacta usada na lista "Comparar as N ofertas". */
function OfferRow({ offer, best }: { offer: LiveOffer; best?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[13px] leading-snug text-ink/90">{offer.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="num font-display text-[17px] font-semibold">{formatPrice(offer.price)}</span>
          {best && (
            <Badge tone="accent">
              <Trophy className="size-3" aria-hidden /> Melhor oferta
            </Badge>
          )}
          {conditionBadge(offer.condition)}
          {offer.rating !== "insuficiente" && <Badge tone={RATING_TONE[offer.rating]}>{offer.ratingLabel}</Badge>}
        </div>
        <OfferMeta offer={offer} />
      </div>
      <a
        href={offer.url}
        {...EXTERNAL_LINK_PROPS}
        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line px-2.5 text-xs font-medium text-ink transition hover:border-accent/50 hover:text-accent-soft"
        aria-label={`Ver anúncio original: ${offer.title}`}
      >
        <span className="sr-only sm:not-sr-only">Ver anúncio original</span> <ExternalLink className="size-3.5" aria-hidden />
      </a>
    </div>
  );
}

function GroupCard({ group, bestOfferId }: { group: LiveGroup; bestOfferId: string | null }) {
  const [open, setOpen] = useState(false);
  const extra = group.offers.length - 1;
  const offer = group.best;
  const isBest = offer.id === bestOfferId;
  return (
    <article
      className={cx(
        "group relative flex animate-rise flex-col overflow-hidden rounded-[10px] border bg-surface transition duration-200 hover:shadow-[0_24px_48px_-32px_rgb(0_0_0/0.9)]",
        isBest ? "border-accent/50 shadow-[0_0_0_1px_rgb(139_92_246/0.25),0_20px_50px_-30px_rgb(139_92_246/0.6)]" : "border-line hover:border-line-strong",
      )}
    >
      <div className="relative border-b border-line">
        <OfferImage src={offer.imageUrl} className="aspect-[4/3]" />
        <div className="absolute inset-x-2.5 top-2.5 flex flex-wrap gap-1">
          {isBest && (
            <span className="inline-flex items-center gap-1 rounded bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-white shadow">
              <Trophy className="size-3" aria-hidden /> Melhor oferta
            </span>
          )}
          <span className="rounded bg-black/70 px-1.5 py-0.5 text-[10.5px] font-medium text-white/90 backdrop-blur">Anúncio real</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-[11px] font-medium uppercase tracking-[0.08em] text-faint">{group.sources.join(" · ")}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[2.6em] text-[14.5px] font-medium leading-snug" title={offer.title}>
          {group.name}
        </h3>
        <div className="mt-3 flex flex-wrap items-baseline gap-2">
          <span className={cx("num font-display text-[24px] font-semibold", isBest ? "text-white" : "text-ink")}>{formatPrice(offer.price)}</span>
          {conditionBadge(offer.condition)}
          {offer.rating !== "insuficiente" && <Badge tone={RATING_TONE[offer.rating]}>{offer.ratingLabel}</Badge>}
        </div>
        {extra > 0 && (
          <p className="num mt-0.5 text-[11px] text-muted">
            {group.offers.length} ofertas · de {formatPrice(group.minPrice)} a {formatPrice(group.maxPrice)}
          </p>
        )}
        <OfferMeta offer={offer} />
        <div className="mt-auto grid gap-1 pt-4">
          <a href={offer.url} {...EXTERNAL_LINK_PROPS} className={buttonClass(isBest ? "primary" : "secondary", "sm", "w-full")}>
            Ver anúncio original <ExternalLink className="size-3.5" aria-hidden />
          </a>
          {extra > 0 && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className={buttonClass("ghost", "sm", "w-full")}
            >
              <ChevronDown className={cx("size-4 transition", open && "rotate-180")} aria-hidden />
              {open ? "Ocultar ofertas" : `Comparar as ${group.offers.length} ofertas`}
            </button>
          )}
        </div>
        {open && (
          <ul className="mt-3 animate-fade divide-y divide-line rounded-lg border border-line bg-bg/40">
            {group.offers.map((o) => (
              <li key={o.id} className="p-3">
                <OfferRow offer={o} best={o.id === bestOfferId} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

function LiveSkeleton({ n = 3 }: { n?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

function WebResults({ results }: { results: WebResult[] }) {
  return (
    <div className="pt-2">
      <h3 className="mb-1 flex items-center gap-2 font-display text-base font-semibold">
        <Search className="size-4 text-accent-soft" aria-hidden /> Também encontrado na web
      </h3>
      <p className="mb-3 text-xs text-faint">
        Páginas de lojas encontradas pelo Brave Search. O preço exibido é o que o buscador indexou e pode estar desatualizado: não entra na
        comparação acima. Confirme o valor no site da loja.
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {results.map((w) => (
          <li key={w.id}>
            <a
              href={w.url}
              {...EXTERNAL_LINK_PROPS}
              className="flex h-full gap-3 rounded-lg border border-line bg-surface p-3 transition hover:border-line-strong hover:bg-surface-2"
            >
              {w.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={w.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-14 shrink-0 rounded-md bg-white object-contain p-1" />
              )}
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-medium leading-snug text-ink">{w.title}</span>
                <span className="mt-1 block text-xs text-muted">
                  {w.store}
                  {w.indexedPrice ? ` · ${formatPrice(w.indexedPrice)} (preço indexado${w.pageAge ? `, ${formatIndexDate(w.pageAge)}` : ""})` : " · preço no site da loja"}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatIndexDate(age: string): string {
  const d = new Date(age);
  return Number.isNaN(d.getTime()) ? age : `visto em ${new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric" }).format(d)}`;
}

function SourceChips({ sources }: { sources: SourceReport[] }) {
  const inactive = sources.filter((s) => s.state === "nao_configurada" || s.state === "aguardando_parceria");
  const shown = sources.filter((s) => !inactive.includes(s));
  return (
    <ul className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Lojas consultadas">
      {shown.map((s) => {
        const st = STATE_LABEL[s.state] ?? { label: s.state, tone: "neutral" as const };
        return (
          <li key={s.id} title={s.message} className="shrink-0">
            <Badge tone={st.tone}>
              {s.name}: {s.state === "ok" ? `${s.count} anúncio${s.count === 1 ? "" : "s"}${s.cached ? " (cache)" : ""}` : st.label}
            </Badge>
          </li>
        );
      })}
      {inactive.length > 0 && (
        <li className="shrink-0" title={inactive.map((s) => `${s.name}: ${STATE_LABEL[s.state]?.label ?? s.state}`).join(" · ")}>
          <Link href={ROUTES.integrations}>
            <Badge tone="neutral">
              {inactive.length} loja{inactive.length === 1 ? "" : "s"} sem integração ativa
            </Badge>
          </Link>
        </li>
      )}
    </ul>
  );
}

export function LiveOffers({ filters }: { filters: SearchFilters }) {
  const qs = filtersToParams(filters).toString();
  const hasQuery = Boolean(filters.q || filters.cat);
  const [state, setState] = useState<{ status: "idle" | "loading" | "ok" | "error"; data?: LiveSearchResponse; error?: string }>({ status: "idle" });

  useEffect(() => {
    if (STATIC_PREVIEW || !hasQuery) {
      setState({ status: "idle" });
      return;
    }
    const ctrl = new AbortController();
    setState((s) => ({ status: "loading", data: s.data }));
    const timer = window.setTimeout(async () => {
      try {
        const r = await fetch(`/api/ofertas/stream?${qs}`, { signal: ctrl.signal });
        if (!r.ok || !r.body) {
          const body = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? `Erro ${r.status}`);
        }
        // Cada linha NDJSON é um retrato atualizado: as lojas aparecem conforme respondem.
        const reader = r.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;
            const snap = JSON.parse(line) as LiveSearchResponse & { error?: string };
            if (snap.error) throw new Error(snap.error);
            setState({ status: snap.done ? "ok" : "loading", data: snap });
          }
        }
      } catch (e) {
        if (!ctrl.signal.aborted) setState({ status: "error", error: e instanceof Error ? e.message : "Erro ao consultar as fontes." });
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [qs, hasQuery]);

  const data = state.data;
  const hidden = data?.hidden;
  const hiddenParts = hidden
    ? [
        hidden.accessories && `${hidden.accessories} acessório(s)/peça(s)`,
        hidden.defects && `${hidden.defects} com defeito`,
        hidden.specs && `${hidden.specs} fora das especificações`,
        hidden.duplicates && `${hidden.duplicates} duplicado(s)`,
      ].filter(Boolean)
    : [];

  return (
    <section aria-labelledby="anuncios-reais" className="mb-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="anuncios-reais" className="flex items-center gap-2 font-display text-lg font-semibold">
          <Radio className="size-4 text-accent-soft" aria-hidden /> Anúncios reais na internet
        </h2>
        {state.status === "loading" && (
          <span className="flex items-center gap-1.5 text-sm text-muted" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            {state.data?.pending?.length ? `Aguardando ${state.data.pending.length} fonte(s)…` : "Consultando lojas…"}
          </span>
        )}
      </div>

      {STATIC_PREVIEW ? (
        <Notice tone="warn" title="Indisponível nesta pré-visualização">
          A busca de anúncios reais roda no servidor do PC FINDER, com credenciais das lojas. Esta pré-visualização não tem servidor; publique o
          projeto (ex.: Vercel) e configure as integrações para ver anúncios reais aqui.
        </Notice>
      ) : !hasQuery ? (
        <Panel className="p-4 text-sm text-muted">Pesquise um produto para consultar as lojas conectadas.</Panel>
      ) : state.status === "error" ? (
        <Notice tone="warn" title="Não foi possível consultar as lojas">
          {state.error}
        </Notice>
      ) : !data ? (
        <LiveSkeleton />
      ) : (
        <div className="space-y-3">
          <SourceChips sources={data.sources} />
          {data.activeSources === 0 ? (
            <Notice tone="warn" title="Nenhuma loja conectada no servidor">
              Ainda não há credenciais de marketplaces configuradas, então não é possível mostrar anúncios reais. Os produtos abaixo são da base
              demonstrativa.{" "}
              <Link href={ROUTES.integrations} className="text-accent-soft hover:underline">
                Ver como configurar
              </Link>
              .
            </Notice>
          ) : (
            data.sources
              .filter((s) => ["acesso_negado", "credenciais_invalidas", "indisponivel", "resposta_invalida", "limite_de_requisicoes"].includes(s.state))
              .map((s) => (
                <Notice key={s.id} tone="warn" title={s.name}>
                  {s.message}
                </Notice>
              ))
          )}
          {data.notes.map((n) => (
            <Notice key={n} tone="warn">
              {n}
            </Notice>
          ))}
          {data.groups.length === 0 && state.status === "loading" && (
            <LiveSkeleton />
          )}
          {data.groups.length > 0 ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data.groups.map((g) => (
                  <GroupCard key={g.key} group={g} bestOfferId={data.bestOfferId} />
                ))}
              </div>
              <p className="text-xs text-faint">
                {data.total} anúncio(s) reais em {data.groups.length} produto(s).
                {hiddenParts.length ? ` Ocultamos ${hiddenParts.join(", ")}.` : ""} Preços, frete e estoque mudam a todo momento: confirme no
                anúncio antes de comprar.
              </p>
            </>
          ) : (
            data.activeSources > 0 &&
            state.status !== "loading" && (
              <Panel className="p-4 text-sm text-muted">
                Nenhum anúncio real atende a esta busca nas lojas conectadas.
                {hiddenParts.length ? ` Ocultamos ${hiddenParts.join(", ")}.` : ""}
              </Panel>
            )
          )}
          {data.web?.length > 0 && <WebResults results={data.web} />}
        </div>
      )}
    </section>
  );
}
