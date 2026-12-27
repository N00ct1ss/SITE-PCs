"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Bell, Clock, Heart, Scale, Search, SlidersHorizontal, Sparkles, Tag } from "lucide-react";
import { CATEGORY_ICON } from "@/components/product/CategoryIcon";
import { ConditionBadge, ProductCard } from "@/components/product/ProductCard";
import { SearchBar } from "@/components/search/SearchBar";
import { Badge, DemoTag, Panel, Rail, SectionTitle, cx } from "@/components/ui";
import { catalog, countByCategory, getOffers, getProduct, marketplaceName, newOfferSavings, savingsVsNew } from "@/lib/catalog";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import { rateOffer, RATING_LABEL } from "@/lib/analysis";
import { searchHref, ROUTES } from "@/lib/routes";
import { search } from "@/lib/search/engine";
import { topSearches, useCompare, useFavorites, usePreferences, useSearches } from "@/lib/store";
import type { CategoryId, Offer, Product } from "@/lib/types";

const EXAMPLES = [
  "RTX 4070 até R$ 2.000",
  "Monitor QHD 27 polegadas 180Hz",
  "Celular Samsung 256GB até R$ 1.500",
  "Notebook gamer com RTX 4060",
  "Placa de vídeo usada até R$ 1.000",
  "TV 55 polegadas 4K",
];

const HERO_PRODUCT = "monitor-lg-ultragear-27gs75q";

function HeroVisual() {
  const product = getProduct(HERO_PRODUCT)!;
  const offers = getOffers(product.id);
  const max = Math.max(...offers.map((o) => o.price));
  const best = offers.find((o) => o.condition === "novo")!;
  const rating = rateOffer(best, offers).rating;
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[24px] bg-[radial-gradient(60%_60%_at_60%_40%,rgb(139_92_246/0.22),transparent_70%)] blur-2xl" aria-hidden />
      <Panel className="overflow-hidden bg-surface/90 shadow-[0_40px_80px_-48px_rgb(0_0_0/1)] backdrop-blur">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <span className="flex items-center gap-2 text-[11px] text-faint">
            <Search className="size-3.5" aria-hidden /> monitor QHD 27 polegadas 180Hz
          </span>
          <Badge tone="accent" className="shrink-0 whitespace-nowrap">
            <Sparkles className="size-3" aria-hidden />
            {RATING_LABEL[rating]}
          </Badge>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-faint">{product.brand}</p>
          <p className="mt-1 font-display text-[17px] font-medium leading-snug">{product.name}</p>
          <ul className="mt-5 space-y-3.5">
            {offers.map((o) => (
              <li key={o.id}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-[13px]">
                  <span className="flex min-w-0 items-center gap-2 text-muted">
                    <span className="truncate text-ink/90">{marketplaceName(o.marketplaceId)}</span> <ConditionBadge condition={o.condition} />
                  </span>
                  <span className={cx("num font-medium", o.id === best.id ? "text-ink" : "text-muted")}>{formatPrice(o.price)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div
                    className={cx("h-full rounded-full", o.id === best.id ? "bg-accent" : o.condition === "usado" ? "bg-warn/60" : "bg-line-strong")}
                    style={{ width: `${Math.round((o.price / max) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-[11px] text-faint">
          <span>{offers.length} ofertas do mesmo produto, lado a lado</span>
          <DemoTag />
        </div>
      </Panel>
    </div>
  );
}

function bestNew(productId: string): Offer | undefined {
  return getOffers(productId).find((o) => o.condition === "novo");
}

function bestUsed(productId: string): Offer | undefined {
  return getOffers(productId).find((o) => o.condition === "usado");
}

function Cards({ items }: { items: { product: Product; offer?: Offer }[] }) {
  return (
    <Rail>
      {items.map(({ product, offer }) => (
        <ProductCard key={product.id} product={product} offer={offer} />
      ))}
    </Rail>
  );
}

export default function HomeView() {
  const counts = countByCategory();
  const searches = useSearches();
  const favorites = useFavorites();
  const compare = useCompare();
  const prefs = usePreferences();

  const featured = useMemo(
    () =>
      [...catalog.products]
        .sort((a, b) => newOfferSavings(b.id) - newOfferSavings(a.id))
        .slice(0, 4)
        .map((p) => ({ product: p, offer: bestNew(p.id) })),
    [],
  );

  const lowest = useMemo(() => {
    const cats: CategoryId[] = ["gpu", "mon", "cel", "nb", "cpu", "ssd", "tv", "con"];
    return cats
      .map((c) => {
        const items = catalog.products.filter((p) => p.category === c).map((p) => ({ product: p, offer: bestNew(p.id) }));
        return items.filter((i) => i.offer).sort((a, b) => a.offer!.price - b.offer!.price)[0];
      })
      .filter(Boolean)
      .slice(0, 4);
  }, []);

  const used = useMemo(
    () =>
      catalog.products
        .map((p) => ({ product: p, offer: bestUsed(p.id) }))
        .filter((i) => i.offer)
        .sort((a, b) => savingsVsNew(b.offer!) - savingsVsNew(a.offer!))
        .slice(0, 4),
    [],
  );

  const top = topSearches(searches, 4);
  const recent = [...new Map(searches.map((e) => [e.q.toLowerCase(), e.q])).values()].slice(0, 4);
  const mostSearched = useMemo(() => {
    const seen = new Set<string>();
    const items: { product: Product; offer?: Offer; q: string }[] = [];
    for (const { q } of top) {
      const r = search(catalog, { q }).results[0];
      if (r && !seen.has(r.product.id)) {
        seen.add(r.product.id);
        items.push({ product: r.product, offer: r.best, q });
      }
    }
    return items;
  }, [top.map((t) => t.q).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const recommendations = useMemo(() => {
    const weights = new Map<CategoryId, number>();
    for (const id of [...favorites, ...compare]) {
      const p = getProduct(id);
      if (p) weights.set(p.category, (weights.get(p.category) ?? 0) + 1);
    }
    for (const c of prefs.categories) weights.set(c, (weights.get(c) ?? 0) + 2);
    if (!weights.size) return { basis: null as string | null, items: [] as { product: Product; offer?: Offer }[] };
    const owned = new Set([...favorites, ...compare]);
    const items = catalog.products
      .filter((p) => weights.has(p.category) && !owned.has(p.id))
      .map((p) => {
        const offer = prefs.condition === "usado" ? bestUsed(p.id) : prefs.condition === "novo" ? bestNew(p.id) : getOffers(p.id)[0];
        return { product: p, offer, w: (weights.get(p.category) ?? 0) + newOfferSavings(p.id) };
      })
      .filter((i) => i.offer)
      .sort((a, b) => b.w - a.w)
      .slice(0, 4);
    const basis = [...weights.keys()].map((c) => CATEGORY_LABEL[c]).join(", ");
    return { basis, items };
  }, [favorites, compare, prefs]);

  return (
    <div className="space-y-16 pb-6">
      <section className="relative -mx-4 -mt-6 overflow-hidden border-b border-line px-4 pb-14 pt-12 sm:-mx-6 sm:-mt-8 sm:px-6 sm:pt-16 lg:pb-20">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)]" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
          <div className="min-w-0">
            <p className="mb-5 inline-flex items-center gap-2 rounded-md border border-line bg-surface/80 px-2.5 py-1 text-xs text-muted">
              <span className="size-1.5 rounded-full bg-accent shadow-[0_0_8px_rgb(139_92_246)]" aria-hidden />
              Encontre. Compare. Economize.
            </p>
            <h1 className="font-display text-[36px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[52px]">
              O melhor preço em hardware,
              <span className="block bg-gradient-to-r from-accent-soft via-white to-accent-soft bg-clip-text text-transparent"> sem abrir dez abas.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-muted">
              Pesquise como você fala. O PC FINDER compara ofertas novas e usadas de várias lojas e destaca o que realmente vale a pena.
            </p>
            <div className="mt-8 max-w-xl">
              <SearchBar hero />
            </div>
            <div className="mt-4 max-w-xl">
              <div className="scrollbar-none -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                <span className="mr-1 shrink-0 text-xs text-faint">Experimente:</span>
                {EXAMPLES.map((q) => (
                  <Link
                    key={q}
                    href={searchHref({ q })}
                    className="shrink-0 rounded-md border border-line bg-surface/60 px-2.5 py-1 text-[12.5px] text-muted transition hover:border-accent/50 hover:text-ink"
                  >
                    {q}
                  </Link>
                ))}
              </div>
              {recent.length > 0 && (
                <div className="scrollbar-none -mx-4 mt-2 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                  <span className="mr-1 flex shrink-0 items-center gap-1 text-xs text-faint">
                    <Clock className="size-3.5" aria-hidden /> Recentes:
                  </span>
                  {recent.map((q) => (
                    <Link key={q} href={searchHref({ q })} className="shrink-0 rounded-md px-2 py-1 text-[12.5px] text-muted transition hover:bg-surface-2 hover:text-ink">
                      {q}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
          <HeroVisual />
        </div>
      </section>

      <section aria-labelledby="categorias-titulo">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 id="categorias-titulo" className="font-display text-lg font-semibold tracking-tight sm:text-[22px]">
            Navegue por categoria
          </h2>
          <Link href={ROUTES.categories} className="flex items-center gap-1 text-[13px] text-muted transition hover:text-ink">
            Ver todas <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-4 lg:grid-cols-7">
          {CATEGORIES.map(({ id, label }) => {
            const Icon = CATEGORY_ICON[id];
            const n = counts[id] ?? 0;
            return (
              <Link
                key={id}
                href={searchHref({ cat: id })}
                className="group relative flex flex-col gap-6 bg-surface p-4 transition hover:bg-surface-2"
              >
                <Icon className="size-6 text-muted transition group-hover:text-accent-soft" strokeWidth={1.5} aria-hidden />
                <span>
                  <span className="block text-[13px] font-medium leading-tight">{label}</span>
                  <span className="num mt-1 block text-[11px] text-faint">{n ? `${n} produto${n > 1 ? "s" : ""}` : "em breve"}</span>
                </span>
                <ArrowRight className="absolute right-3 top-4 size-3.5 -translate-x-1 text-faint opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" aria-hidden />
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle
          title="Melhores ofertas"
          subtitle="Ofertas novas com a maior diferença em relação às demais lojas do mesmo produto."
          action={
            <Link href={searchHref({ ordem: "custo-beneficio" })} className="hidden items-center gap-1 text-[13px] text-muted transition hover:text-ink sm:flex">
              Todas as ofertas <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />
        <Cards items={featured} />
      </section>

      <section>
        <SectionTitle title="Menores preços" subtitle="O produto novo mais barato de cada categoria." />
        <Cards items={lowest} />
      </section>

      <section>
        <SectionTitle
          title="Produtos usados"
          subtitle="Maior economia em relação à média do produto novo. Confira sempre o estado e a garantia."
          action={
            <Link href={searchHref({ cond: "usado", ordem: "custo-beneficio" })} className="hidden items-center gap-1 text-[13px] text-muted transition hover:text-ink sm:flex">
              Ver usados <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />
        <Cards items={used} />
      </section>

      <section>
        <SectionTitle title="Populares entre suas pesquisas" subtitle="Com base nas pesquisas feitas neste navegador." />
        {mostSearched.length ? (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              {top.map((t) => (
                <Link key={t.q} href={searchHref({ q: t.q })} className="rounded-md border border-line bg-surface px-2.5 py-1 text-[12.5px] text-muted transition hover:border-line-strong hover:text-ink">
                  {t.q} <span className="num text-faint">· {t.count}×</span>
                </Link>
              ))}
            </div>
            <Cards items={mostSearched} />
          </>
        ) : (
          <Panel className="p-5 text-sm text-muted">
            Você ainda não fez pesquisas neste navegador. Os produtos mais buscados por você aparecerão aqui — comece por uma das sugestões acima.
          </Panel>
        )}
      </section>

      <section>
        <SectionTitle
          title="Recomendações"
          subtitle={recommendations.basis ? `Baseadas no seu interesse em: ${recommendations.basis}.` : "Favorite ou compare produtos para receber recomendações."}
        />
        {recommendations.items.length ? (
          <Cards items={recommendations.items} />
        ) : (
          <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
            <p className="max-w-xl text-sm text-muted">
              As recomendações usam seus favoritos, comparações e categorias de interesse salvas no perfil. Nada é enviado a servidores.
            </p>
            <Link href={searchHref({ ordem: "custo-beneficio" })} className="flex items-center gap-1 text-[13px] font-medium text-accent-soft hover:underline">
              Explorar ofertas <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Panel>
        )}
      </section>

      <section>
        <SectionTitle title="Como funciona o PC FINDER" />
        <ol className="grid gap-px overflow-hidden rounded-[10px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
          {[
            { icon: Search, t: "Pesquise", d: "Escreva do seu jeito: preço, marca, modelo, especificações e se aceita usado." },
            { icon: SlidersHorizontal, t: "Filtre", d: "Refine por preço, condição, marca, categoria e loja, e ordene por custo-benefício." },
            { icon: Scale, t: "Compare", d: `Coloque até 4 produtos lado a lado e veja as diferenças.` },
            { icon: Tag, t: "Encontre a oferta", d: "Veja todas as ofertas de cada produto e analise o preço com o PC FINDER." },
            { icon: Heart, t: "Salve e acompanhe", d: "Favorite produtos e crie alertas de preço." },
          ].map(({ icon: Icon, t, d }, i) => (
            <li key={t} className="bg-surface p-5">
              <span className="mb-4 flex items-center justify-between text-muted">
                <Icon className="size-5" strokeWidth={1.6} aria-hidden />
                <span className="num text-[11px] text-faint">0{i + 1}</span>
              </span>
              <p className="font-medium">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4 rounded-[10px] border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <Bell className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
          <p className="text-sm text-muted">
            <strong className="text-ink">Versão de demonstração.</strong> Produtos reais, mas preços, lojas e vendedores são ilustrativos ({catalog.products.length} produtos e{" "}
            {catalog.offers.length} ofertas de exemplo). Nenhum link de compra está ativo até existirem integrações autorizadas.
          </p>
        </div>
        <Link href={ROUTES.integrations} className="shrink-0 text-[13px] font-medium text-accent-soft hover:underline">
          Ver integrações
        </Link>
      </section>
    </div>
  );
}

