"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { Bell, LoaderCircle, SearchX, SlidersHorizontal, Sparkles } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { LiveOffers } from "@/components/search/LiveOffers";
import { useToast } from "@/components/providers/ToastProvider";
import { Badge, Button, Dialog, EmptyState, Notice, Panel, cx, inputClass } from "@/components/ui";
import { BRANDS, catalog, getProduct } from "@/lib/catalog";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { search, type SearchFilters } from "@/lib/search/engine";
import { addAlert, recordSearch } from "@/lib/store";
import { INTEGRATIONS } from "@/lib/integrations/info";
import type { ConditionFilter, Resolution, SortKey } from "@/lib/types";
import { filtersFromParams, filtersToParams, isSortKey, MARKET_FILTER_IDS, parsePrice } from "@/lib/validation";

const LIVE_SOURCES = INTEGRATIONS.filter((i) => i.implemented && i.id !== "brave-search");
const isLiveSource = (id: string | null | undefined) => Boolean(id && LIVE_SOURCES.some((i) => i.id === id));
const SORT_OPTIONS: [SortKey, string][] = [
  ["relevancia", "Relevância"],
  ["menor-preco", "Menor preço"],
  ["maior-preco", "Maior preço"],
  ["custo-beneficio", "Melhor custo-benefício"],
];
const selectClass = cx(inputClass, "appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9");
const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a0a0b8' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};

let lastRecorded = "";

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="text-[12.5px] text-muted">{label}</span>
      <select className={selectClass} style={chevron} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

function PriceInput({ label, value, onCommit }: { label: string; value: number | null | undefined; onCommit: (v: number | null) => void }) {
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => setText(value ? String(value) : ""), [value]);
  const commit = () => {
    const parsed = parsePrice(text);
    if (parsed !== (value ?? null)) onCommit(parsed);
  };
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="text-[12.5px] text-muted">{label}</span>
      <input
        inputMode="numeric"
        className={inputClass}
        placeholder="R$"
        value={text}
        onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
      />
    </label>
  );
}

function Filters({ filters, update, clear }: { filters: SearchFilters; update: (p: Partial<SearchFilters>) => void; clear: () => void }) {
  const conds: [ConditionFilter | "", string][] = [["", "Todos"], ["novo", "Novo"], ["usado", "Usado"]];
  return (
    <div className="grid divide-y divide-line [&>*]:py-4 [&>*:first-child]:pt-0">
      <FilterGroup title="Preço">
        <div className="grid grid-cols-2 gap-2">
          <PriceInput label="Mínimo" value={filters.min} onCommit={(min) => update({ min })} />
          <PriceInput label="Máximo" value={filters.max} onCommit={(max) => update({ max })} />
        </div>
      </FilterGroup>
      <fieldset className="grid gap-1.5 text-sm">
        <legend className={GROUP_TITLE}>Condição</legend>
        <div className="grid grid-cols-3 gap-0.5 rounded-lg border border-line bg-bg p-0.5">
          {conds.map(([v, l]) => {
            const active = (filters.cond ?? "") === v;
            return (
              <button
                key={l}
                type="button"
                aria-pressed={active}
                onClick={() => update({ cond: (v || null) as ConditionFilter | null })}
                className={cx("h-8 rounded-md text-[13px] font-medium transition", active ? "bg-surface-3 text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]" : "text-muted hover:text-ink")}
              >
                {l}
              </button>
            );
          })}
        </div>
      </fieldset>
      <FilterGroup title="Produto">
      <Select label="Categoria" value={filters.cat ?? ""} onChange={(v) => update({ cat: (v || null) as SearchFilters["cat"] })}>
        <option value="">Todas</option>
        {CATEGORIES.map((c) => (
          <option key={c.id} value={c.id}>
            {c.label}
          </option>
        ))}
      </Select>
      <Select label="Marca" value={filters.brand ?? ""} onChange={(v) => update({ brand: v || null })}>
        <option value="">Todas</option>
        {BRANDS.map((b) => (
          <option key={b} value={b}>
            {b}
          </option>
        ))}
      </Select>
      <Select label="Loja / marketplace" value={filters.market ?? ""} onChange={(v) => update({ market: v || null })}>
        <option value="">Todas</option>
        <optgroup label="Anúncios reais">
          {LIVE_SOURCES.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Base demonstrativa">
          {catalog.marketplaces.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} (exemplo)
            </option>
          ))}
        </optgroup>
      </Select>
      </FilterGroup>
      <fieldset className="grid gap-3">
        <legend className={GROUP_TITLE}>Especificações</legend>
        <Select label="Resolução" value={filters.specs?.resolution ?? ""} onChange={(v) => update({ specs: { ...filters.specs, resolution: (v || undefined) as Resolution | undefined } })}>
          <option value="">Qualquer</option>
          <option value="fhd">Full HD</option>
          <option value="qhd">QHD (2K)</option>
          <option value="4k">4K</option>
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Taxa mínima" value={String(filters.specs?.refreshHz ?? "")} onChange={(v) => update({ specs: { ...filters.specs, refreshHz: v ? Number(v) : undefined } })}>
            <option value="">Qualquer</option>
            {[60, 75, 120, 144, 165, 180, 240, 280, 360].map((hz) => (
              <option key={hz} value={hz}>
                {hz}Hz+
              </option>
            ))}
          </Select>
          <Select label="Tela" value={String(filters.specs?.sizeIn ?? "")} onChange={(v) => update({ specs: { ...filters.specs, sizeIn: v ? Number(v) : undefined } })}>
            <option value="">Qualquer</option>
            {[6.1, 6.7, 10.9, 13.3, 14, 15.6, 16, 24, 27, 32, 43, 50, 55, 65].map((pol) => (
              <option key={pol} value={pol}>
                {String(pol).replace(".", ",")} pol
              </option>
            ))}
          </Select>
        </div>
      </fieldset>
      <div>
        <Button variant="secondary" size="sm" className="w-full" onClick={clear}>
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}

const GROUP_TITLE = "mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint";

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid gap-3">
      <p className={cx(GROUP_TITLE, "mb-0")}>{title}</p>
      {children}
    </div>
  );
}

export default function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [sheet, setSheet] = useState(false);
  const paramString = params.toString();
  const filters = useMemo(() => filtersFromParams(new URLSearchParams(paramString), BRANDS, MARKET_FILTER_IDS), [paramString]);
  const response = useMemo(() => search(catalog, filters), [filters]);
  const { parsed, results, notes, alertSuggestion } = response;

  useEffect(() => {
    if (filters.q && filters.q !== lastRecorded) {
      lastRecorded = filters.q;
      recordSearch(filters.q);
    }
  }, [filters.q]);

  const navigate = (next: SearchFilters) => {
    const qs = filtersToParams(next).toString();
    startTransition(() => router.replace(qs ? `${ROUTES.search}?${qs}` : ROUTES.search, { scroll: false }));
  };
  const update = (patch: Partial<SearchFilters>) => navigate({ ...filters, ...patch });
  const clear = () => navigate({ q: filters.q, sort: filters.sort });

  const activeFilters = [
    filters.min,
    filters.max,
    filters.cond,
    filters.cat,
    filters.brand,
    filters.market,
    filters.specs?.resolution,
    filters.specs?.refreshHz,
    filters.specs?.sizeIn,
  ].filter(Boolean).length;
  const liveOnly = isLiveSource(filters.market);
  const heading = filters.q ? `Resultados para “${filters.q}”` : filters.cat ? CATEGORY_LABEL[filters.cat] : "Todas as ofertas";
  const suggestion = alertSuggestion ? getProduct(alertSuggestion.productId) : undefined;

  return (
    <div className="pb-6">
      <div className="mb-6 border-b border-line pb-5">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Busca</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-[28px]" aria-live="polite">
          {heading}
        </h1>
        {parsed.chips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-faint">
              <Sparkles className="size-3.5" aria-hidden /> Interpretei:
            </span>
            {parsed.chips.map((c) => (
              <Badge key={c} tone="accent">
                {c}
              </Badge>
            ))}
          </div>
        )}
      </div>


      <div className="mb-4 flex items-center gap-2 lg:hidden">
        <Button onClick={() => setSheet(true)} className="flex-1">
          <SlidersHorizontal className="size-4" aria-hidden /> Filtros{activeFilters ? ` (${activeFilters})` : ""}
        </Button>
        <label className="flex-1">
          <span className="sr-only">Ordenar</span>
          <select
            className={selectClass}
            style={chevron}
            value={filters.sort}
            onChange={(e) => isSortKey(e.target.value) && update({ sort: e.target.value })}
          >
            {SORT_OPTIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Dialog open={sheet} onClose={() => setSheet(false)} title="Filtros" sheet>
        <Filters filters={filters} update={update} clear={clear} />
        <Button variant="primary" className="mt-4 w-full" onClick={() => setSheet(false)}>
          Ver {results.length} resultado{results.length === 1 ? "" : "s"}
        </Button>
      </Dialog>

      <div className="grid gap-8 lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label="Filtros">
          <div className="sticky top-[124px] max-h-[calc(100dvh-140px)] overflow-y-auto pb-4 pr-1 [scrollbar-width:thin]">
            <p className="mb-4 flex items-center justify-between font-display text-sm font-semibold">
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-accent-soft" aria-hidden /> Filtros
              </span>
              {activeFilters > 0 && <span className="num rounded bg-accent/15 px-1.5 text-[11px] text-accent-soft">{activeFilters} ativo{activeFilters > 1 ? "s" : ""}</span>}
            </p>
            <Filters filters={filters} update={update} clear={clear} />
          </div>
        </aside>
        <div className="min-w-0">
          <LiveOffers filters={filters} />
          {notes.map((n) => (
            <Notice key={n} tone="warn" className="mb-3">
              Base demonstrativa: {n}
            </Notice>
          ))}
          {alertSuggestion && suggestion && (
            <Panel className="mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">
                Quer ser avisado quando <strong className="text-ink">{suggestion.name}</strong> custar menos de{" "}
                <strong className="text-ink">{formatPrice(alertSuggestion.targetPrice)}</strong>?
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const r = addAlert(alertSuggestion);
                  toast(r === "limit" ? "Limite de alertas do plano atingido." : "Alerta criado. Veja em Alertas de preço.", r === "limit" ? "warn" : "ok");
                }}
              >
                <Bell className="size-4" aria-hidden /> Criar alerta
              </Button>
            </Panel>
          )}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
            <div>
              <h2 className="font-display text-lg font-semibold">Base demonstrativa</h2>
              <p className="flex items-center gap-2 text-sm text-muted">
                {pending && <LoaderCircle className="size-4 animate-spin" aria-label="Atualizando" />}
                {liveOnly ? "Oculta: filtro de loja real ativo" : `${results.length} produto${results.length === 1 ? "" : "s"} com preços ilustrativos`}
              </p>
            </div>
            <label className="hidden items-center gap-2 whitespace-nowrap text-sm text-muted lg:flex">
              Ordenar por
              <select
                className={cx(selectClass, "h-9 w-56")}
                style={chevron}
                value={filters.sort}
                onChange={(e) => isSortKey(e.target.value) && update({ sort: e.target.value })}
              >
                {SORT_OPTIONS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {liveOnly ? null : results.length ? (
            <>
              <div className={cx("grid grid-cols-1 gap-4 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-3", pending && "opacity-50")}>
                {results.map((r) => (
                  <ProductCard key={r.product.id} product={r.product} offer={r.best} offersCount={r.offers.length} missing={r.missing} />
                ))}
              </div>
              <p className="mt-6 text-xs text-faint">
                Custo-benefício = quanto a melhor oferta está abaixo da média de preço do produto novo na base. Não usa benchmarks.
              </p>
            </>
          ) : (
            <EmptyState
              icon={SearchX}
              title="Nenhum produto encontrado"
              text={
                parsed.brands.length && !parsed.brands.every((b) => BRANDS.includes(b))
                  ? `Ainda não há produtos ${parsed.brands.join(", ")} na base demonstrativa. Tente outra marca ou limpe os filtros.`
                  : "Tente outras palavras, verifique a ortografia ou limpe os filtros."
              }
              action={
                <>
                  {activeFilters > 0 && (
                    <Button variant="primary" onClick={clear}>
                      Limpar filtros
                    </Button>
                  )}
                  <Link href={ROUTES.categories} className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm hover:border-line-strong">
                    Ver categorias
                  </Link>
                </>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
