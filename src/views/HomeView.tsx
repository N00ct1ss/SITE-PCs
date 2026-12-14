"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Bell, Heart, Scale, Search, SlidersHorizontal, Sparkles, Tag } from "lucide-react";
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
    <Panel className="relative overflow-hidden p-5 shadow-[0_30px_80px_-40px_rgb(139_92_246/0.8)]">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Pesquisa: “monitor QHD 27 polegadas 180Hz”</p>
          <p className="mt-1 font-display text-lg font-semibold leading-snug">{product.name}</p>
        </div>
        <Badge tone="accent" className="shrink-0 whitespace-nowrap">
          <Sparkles className="size-3" aria-hidden />
          {RATING_LABEL[rating]}
        </Badge>
      </div>
      <ul className="space-y-3">
        {offers.map((o) => (
          <li key={o.id}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                {marketplaceName(o.marketplaceId)} <ConditionBadge condition={o.condition} />
              </span>
              <span className="font-semibold tabular-nums">{formatPrice(o.price)}</span>
            </div>
            <div className="h-2 rounded-full bg-surface-3">
              <div
                className={cx("h-2 rounded-full", o.id === best.id ? "bg-accent" : o.condition === "usado" ? "bg-warn/70" : "bg-line-strong")}
                style={{ width: `${Math.round((o.price / max) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs text-muted">
        <span>3 ofertas do mesmo produto, lado a lado</span>
        <DemoTag />
      </div>
    </Panel>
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
    <div className="space-y-14 pb-6">
      <section className="grid items-center gap-10 pt-2 lg:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0">
          <Badge tone="accent" className="mb-4">
            Encontre. Compare. Economize.
          </Badge>
          <h1 className="font-display text-[34px] font-bold leading-[1.05] tracking-tight sm:text-5xl">
            Encontre o que você procura pelo melhor preço.
          </h1>
          <p className="mt-4 max-w-xl text-[17px] text-muted">
            Compare ofertas de tecnologia em um só lugar e descubra oportunidades que valem a pena.
          </p>
          <div className="mt-6">
            <SearchBar hero />
          </div>
          <div className="mt-4">
            <p className="mb-2 text-xs text-faint">Escreva do seu jeito. Experimente:</p>
            <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              {EXAMPLES.map((q) => (
                <Link
                  key={q}
                  href={searchHref({ q })}
                  className="shrink-0 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-sm text-muted transition hover:border-accent/60 hover:text-ink"
                >
                  {q}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <HeroVisual />
      </section>

      <section aria-labelledby="categorias">
        <SectionTitle
          title="Categorias"
          action={
            <Link href={ROUTES.categories} className="flex items-center gap-1 text-sm text-accent-soft hover:underline">
              Ver todas <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <div id="categorias" className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {CATEGORIES.map(({ id, label }) => {
            const Icon = CATEGORY_ICON[id];
            const n = counts[id] ?? 0;
            return (
              <Link
                key={id}
                href={searchHref({ cat: id })}
                className="group flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface px-2 py-4 text-center transition hover:-translate-y-0.5 hover:border-accent/50"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-accent/10 text-accent-soft transition group-hover:bg-accent group-hover:text-white">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-[13px] font-medium leading-tight">{label}</span>
                <span className="text-[11px] text-faint">{n ? `${n} produto${n > 1 ? "s" : ""}` : "Em breve"}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle
          title="Ofertas em destaque"
          subtitle="Ofertas novas com a maior diferença em relação às demais lojas do mesmo produto."
          action={
            <Link href={searchHref({ ordem: "custo-beneficio" })} className="hidden items-center gap-1 text-sm text-accent-soft hover:underline sm:flex">
              Todas as ofertas <ArrowRight className="size-4" aria-hidden />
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
            <Link href={searchHref({ cond: "usado", ordem: "custo-beneficio" })} className="hidden items-center gap-1 text-sm text-accent-soft hover:underline sm:flex">
              Ver usados <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        />
        <Cards items={used} />
      </section>

      <section>
        <SectionTitle title="Produtos mais pesquisados" subtitle="Com base nas pesquisas feitas neste navegador." />
        {mostSearched.length ? (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              {top.map((t) => (
                <Link key={t.q} href={searchHref({ q: t.q })} className="rounded-full border border-line bg-surface-2 px-3 py-1 text-sm text-muted hover:text-ink">
                  {t.q} <span className="text-faint">· {t.count}×</span>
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
            <Link href={searchHref({ ordem: "custo-beneficio" })} className="flex items-center gap-1 text-sm font-medium text-accent-soft hover:underline">
              Explorar ofertas <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Panel>
        )}
      </section>

      <section>
        <SectionTitle title="Como funciona o PC FINDER" />
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { icon: Search, t: "Pesquise", d: "Escreva do seu jeito: preço, marca, modelo, especificações e se aceita usado." },
            { icon: SlidersHorizontal, t: "Filtre", d: "Refine por preço, condição, marca, categoria e loja, e ordene por custo-benefício." },
            { icon: Scale, t: "Compare", d: `Coloque até 4 produtos lado a lado e veja as diferenças.` },
            { icon: Tag, t: "Encontre a oferta", d: "Veja todas as ofertas de cada produto e analise o preço com o PC FINDER." },
            { icon: Heart, t: "Salve e acompanhe", d: "Favorite produtos e crie alertas de preço." },
          ].map(({ icon: Icon, t, d }, i) => (
            <li key={t} className="rounded-2xl border border-line bg-surface p-5">
              <span className="mb-3 flex items-center gap-2 text-accent-soft">
                <Icon className="size-5" aria-hidden />
                <span className="text-xs font-semibold text-faint">Passo {i + 1}</span>
              </span>
              <p className="font-display font-semibold">{t}</p>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-warn/25 bg-warn/[0.05] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <Bell className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
          <p className="text-sm text-muted">
            <strong className="text-ink">Versão de demonstração.</strong> Produtos reais, mas preços, lojas e vendedores são ilustrativos ({catalog.products.length} produtos e{" "}
            {catalog.offers.length} ofertas de exemplo). Nenhum link de compra está ativo até existirem integrações autorizadas.
          </p>
        </div>
        <Link href={ROUTES.integrations} className="shrink-0 text-sm font-medium text-accent-soft hover:underline">
          Ver integrações
        </Link>
      </section>
    </div>
  );
}

