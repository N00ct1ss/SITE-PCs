"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, ExternalLink, Globe, LoaderCircle, Truck } from "lucide-react";
import { RATING_TONE } from "@/components/product/AnalysisPanel";
import { Badge, Notice, Panel, Skeleton, cx } from "@/components/ui";
import { formatPrice, TIME_ZONE } from "@/lib/format";
import { EXTERNAL_LINK_PROPS } from "@/lib/links";
import type { LiveGroup, LiveOffer } from "@/lib/live/aggregate";
import type { LiveSearchResponse, SourceReport, SourceState } from "@/lib/live/service";
import { ROUTES } from "@/lib/routes";
import type { SearchFilters } from "@/lib/search/engine";
import { filtersToParams } from "@/lib/validation";

const STATIC_PREVIEW = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";

const STATE_LABEL: Record<SourceState, { label: string; tone: "ok" | "neutral" | "warn" | "bad" }> = {
  ok: { label: "ok", tone: "ok" },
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

function OfferDetails({ offer, compact }: { offer: LiveOffer; compact?: boolean }) {
  return (
    <div className={cx("flex gap-3", compact && "items-start")}>
      {offer.imageUrl && !compact && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={offer.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-20 shrink-0 rounded-xl bg-white object-contain p-1" />
      )}
      <div className="min-w-0 flex-1">
        {compact && <p className="line-clamp-2 text-sm font-medium leading-snug">{offer.title}</p>}
        <div className="mt-0.5 flex flex-wrap items-center gap-2">
          <span className={cx("font-display font-bold tracking-tight tabular-nums", compact ? "text-xl" : "text-2xl")}>{formatPrice(offer.price)}</span>
          {conditionBadge(offer.condition)}
          {offer.rating !== "insuficiente" && <Badge tone={RATING_TONE[offer.rating]}>{offer.ratingLabel}</Badge>}
        </div>
        <p className="mt-1 text-xs text-muted">
          {offer.marketplace} · Vendedor: {offer.seller ?? "não informado"}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-faint">
          <span className="inline-flex items-center gap-1">
            <Truck className="size-3.5" aria-hidden /> {shippingText(offer)}
          </span>
          <span>· {availabilityText(offer)}</span>
          <span>· {consultedLabel(offer.fetchedAt)}</span>
        </p>
        {offer.missing.length > 0 && <p className="mt-0.5 text-xs text-warn">Não confirmado no título: {offer.missing.join(", ")}</p>}
        <a href={offer.url} {...EXTERNAL_LINK_PROPS} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-accent-soft hover:underline">
          Ver anúncio original <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    </div>
  );
}

function GroupCard({ group }: { group: LiveGroup }) {
  const [open, setOpen] = useState(false);
  const extra = group.offers.length - 1;
  return (
    <article className="flex animate-rise flex-col gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-ok/40">
      <div>
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          <Badge tone="ok">Anúncio real</Badge>
          {group.sources.map((s) => (
            <Badge key={s}>{s}</Badge>
          ))}
        </div>
        <h3 className="font-semibold leading-snug">{group.name}</h3>
        {group.name !== group.best.title && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{group.best.title}</p>}
        {extra > 0 && (
          <p className="mt-1 text-xs text-muted">
            {group.offers.length} ofertas · de {formatPrice(group.minPrice)} a {formatPrice(group.maxPrice)}
          </p>
        )}
      </div>
      <OfferDetails offer={group.best} />
      {extra > 0 && (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1 self-start text-sm font-medium text-muted hover:text-ink"
          >
            <ChevronDown className={cx("size-4 transition", open && "rotate-180")} aria-hidden />
            {open ? "Ocultar ofertas" : `Comparar as ${group.offers.length} ofertas`}
          </button>
          {open && (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {group.offers.map((o) => (
                <li key={o.id} className="p-3">
                  <OfferDetails offer={o} compact />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </article>
  );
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
    const timer = window.setTimeout(() => {
      fetch(`/api/ofertas?${qs}`, { signal: ctrl.signal })
        .then(async (r) => {
          const body = (await r.json().catch(() => ({}))) as LiveSearchResponse & { error?: string };
          if (!r.ok) throw new Error(body.error ?? `Erro ${r.status}`);
          return body;
        })
        .then((data) => setState({ status: "ok", data }))
        .catch((e: unknown) => {
          if (!ctrl.signal.aborted) setState({ status: "error", error: e instanceof Error ? e.message : "Erro ao consultar as fontes." });
        });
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
    <section aria-labelledby="anuncios-reais" className="mb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="anuncios-reais" className="flex items-center gap-2 font-display text-xl font-semibold">
          <Globe className="size-5 text-ok" aria-hidden /> Anúncios reais na internet
        </h2>
        {state.status === "loading" && (
          <span className="flex items-center gap-1.5 text-sm text-muted" role="status">
            <LoaderCircle className="size-4 animate-spin" aria-hidden /> Consultando lojas…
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
        <div className="grid gap-3 lg:grid-cols-2" aria-hidden>
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : (
        <div className={cx("space-y-3 transition-opacity", state.status === "loading" && "opacity-60")}>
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
          {data.groups.length > 0 ? (
            <>
              <div className="grid gap-3 lg:grid-cols-2">
                {data.groups.map((g) => (
                  <GroupCard key={g.key} group={g} />
                ))}
              </div>
              <p className="text-xs text-faint">
                {data.total} anúncio(s) reais em {data.groups.length} produto(s).
                {hiddenParts.length ? ` Ocultamos ${hiddenParts.join(", ")}.` : ""} Preços, frete e estoque mudam a todo momento: confirme no
                anúncio antes de comprar.
              </p>
            </>
          ) : (
            data.activeSources > 0 && (
              <Panel className="p-4 text-sm text-muted">
                Nenhum anúncio real atende a esta busca nas lojas conectadas.
                {hiddenParts.length ? ` Ocultamos ${hiddenParts.join(", ")}.` : ""}
              </Panel>
            )
          )}
        </div>
      )}
    </section>
  );
}
