"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Bell, PackageSearch, Sparkles } from "lucide-react";
import { AnalysisPanel, RATING_TONE } from "@/components/product/AnalysisPanel";
import { ProductImage } from "@/components/product/CategoryIcon";
import { PriceHistory } from "@/components/product/PriceHistory";
import { CompareButton, FavoriteButton } from "@/components/product/ProductActions";
import { ConditionBadge, OfferLink, ProductCard } from "@/components/product/ProductCard";
import { useToast } from "@/components/providers/ToastProvider";
import { Badge, Button, DemoTag, EmptyState, LinkButton, Panel, Rail, SectionTitle, cx, inputClass } from "@/components/ui";
import { rateOffer, RATING_LABEL } from "@/lib/analysis";
import { catalog, getOffers, getProduct, marketplaceName } from "@/lib/catalog";
import { CATEGORY_LABEL } from "@/lib/categories";
import { formatDate, formatPrice } from "@/lib/format";
import { ROUTES, searchHref } from "@/lib/routes";
import { addAlert, recordPriceObservation } from "@/lib/store";
import type { Condition, ConditionFilter } from "@/lib/types";
import { parsePrice } from "@/lib/validation";

type OfferTab = "todas" | Condition;

function AlertForm({ productId, suggested }: { productId: string; suggested: number }) {
  const toast = useToast();
  const [price, setPrice] = useState(String(suggested));
  const [condition, setCondition] = useState<ConditionFilter>("qualquer");
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const target = parsePrice(price);
    if (!target) return setError("Informe um preço válido.");
    setError(null);
    const r = addAlert({ productId, targetPrice: target, condition });
    toast(r === "limit" ? "Limite de alertas do plano atingido." : `Alerta criado: avisar abaixo de ${formatPrice(target)}.`, r === "limit" ? "warn" : "ok");
  };
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Preço desejado (R$)</span>
        <input className={inputClass} inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(error)} />
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Condição</span>
        <select className={inputClass} value={condition} onChange={(e) => setCondition(e.target.value as ConditionFilter)}>
          <option value="qualquer">Novo ou usado</option>
          <option value="novo">Somente novo</option>
          <option value="usado">Somente usado</option>
        </select>
      </label>
      <Button type="submit" variant="primary">
        <Bell className="size-4" aria-hidden /> Criar alerta
      </Button>
      {error && <p className="text-sm text-bad sm:col-span-3">{error}</p>}
    </form>
  );
}

export default function ProductView() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("id");
  const product = getProduct(id);
  const offers = useMemo(() => (product ? getOffers(product.id) : []), [product]);
  const [tab, setTab] = useState<OfferTab>("todas");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const analysisRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (product) recordPriceObservation(product.id);
    setSelectedId(null);
    setTab("todas");
  }, [product]);

  if (!product) {
    return (
      <EmptyState
        icon={PackageSearch}
        title="Produto não encontrado"
        text="O link pode estar incompleto ou o produto saiu da base."
        action={
          <LinkButton href={ROUTES.search} variant="primary">
            Ver todos os produtos
          </LinkButton>
        }
      />
    );
  }

  const best = offers[0];
  const selected = offers.find((o) => o.id === selectedId) ?? best;
  const visible = tab === "todas" ? offers : offers.filter((o) => o.condition === tab);
  const similar = catalog.products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4);

  return (
    <div className="space-y-8 pb-6">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? router.back() : router.push(ROUTES.search))}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Voltar
      </button>

      <section className="grid gap-6 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <ProductImage category={product.category} className="h-56 rounded-2xl border border-line md:h-full md:min-h-80" iconClass="size-24" />
        <div className="min-w-0">
          <nav aria-label="Trilha" className="mb-2 text-sm text-muted">
            <Link href={searchHref({ cat: product.category })} className="hover:text-ink">
              {CATEGORY_LABEL[product.category]}
            </Link>{" "}
            · {product.brand}
          </nav>
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{product.name}</h1>
          <p className="mt-1 text-sm text-muted">
            Marca: {product.brand} · Modelo: {product.model}
          </p>
          {best && (
            <div className="mt-5 rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs text-muted">Menor preço entre {offers.length} ofertas</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-display text-4xl font-bold tracking-tight">{formatPrice(best.price)}</span>
                <ConditionBadge condition={best.condition} />
              </div>
              <p className="mt-1 text-sm text-muted">
                em {marketplaceName(best.marketplaceId)} · atualizado em {formatDate(best.updatedAt)}
              </p>
              {product.source === "demo" && <DemoTag className="mt-3" />}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <FavoriteButton productId={product.id} name={product.name} withLabel size="md" />
            <CompareButton productId={product.id} name={product.name} withLabel size="md" />
            <Button onClick={() => document.getElementById("alerta")?.scrollIntoView({ behavior: "smooth", block: "center" })}>
              <Bell className="size-4" aria-hidden /> Alerta de preço
            </Button>
          </div>
          <dl className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {product.specs.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 bg-surface px-4 py-3 text-sm">
                <dt className="text-muted">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section>
        <SectionTitle
          title="Ofertas"
          subtitle="Um produto, várias ofertas: compare lojas, condição e vendedor."
          action={
            <div className="flex gap-1 rounded-xl border border-line bg-surface-2 p-1" role="group" aria-label="Filtrar ofertas">
              {(["todas", "novo", "usado"] as OfferTab[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
                  className={cx("h-8 rounded-lg px-3 text-xs font-medium capitalize", tab === t ? "bg-accent text-white" : "text-muted hover:text-ink")}
                >
                  {t === "todas" ? "Todas" : t === "novo" ? "Novas" : "Usadas"}
                </button>
              ))}
            </div>
          }
        />
        <ul className="space-y-3">
          {visible.map((o) => {
            const rating = rateOffer(o, offers).rating;
            return (
              <li key={o.id}>
                <Panel className={cx("grid gap-3 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center", o.id === selected?.id && "border-accent/50")}>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-2xl font-bold tabular-nums">{formatPrice(o.price)}</span>
                    <ConditionBadge condition={o.condition} />
                  </div>
                  <div className="text-sm sm:px-4">
                    <p className="font-medium">
                      {marketplaceName(o.marketplaceId)}
                      <span className="font-normal text-muted"> · Vendedor: {o.seller ?? "não informado"}</span>
                    </p>
                    <p className="text-xs text-faint">
                      Atualizado em {formatDate(o.updatedAt)} · {o.availability === "disponivel" ? "Disponível" : "Indisponível"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Badge tone={RATING_TONE[rating]}>{RATING_LABEL[rating]}</Badge>
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedId(o.id);
                        analysisRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    >
                      <Sparkles className="size-3.5" aria-hidden /> Analisar
                    </Button>
                    <Button size="sm" disabled title="Dados demonstrativos não possuem link de compra" className={cx(o.url && "hidden")}>
                      Anúncio indisponível (exemplo)
                    </Button>
                    {o.url && <OfferLink offer={o} />}
                  </div>
                </Panel>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-faint">
          Lojas e vendedores de exemplo. Os links de compra ficam desativados até existirem integrações autorizadas com os marketplaces.
        </p>
      </section>

      {selected && <AnalysisPanel ref={analysisRef} product={product} offers={offers} offer={selected} />}

      <PriceHistory productId={product.id} currentPrice={best?.price ?? null} />

      <Panel id="alerta" className="scroll-mt-28 p-5">
        <h2 className="mb-1 flex items-center gap-2 font-display text-lg font-semibold">
          <Bell className="size-5 text-accent-soft" aria-hidden /> Alerta de preço
        </h2>
        <p className="mb-4 text-sm text-muted">
          Salve o preço que você quer pagar. Nesta versão o alerta fica no seu navegador e o status aparece em{" "}
          <Link href={ROUTES.alerts} className="text-accent-soft hover:underline">
            Alertas
          </Link>
          ; notificações automáticas dependem do backend.
        </p>
        <AlertForm key={product.id} productId={product.id} suggested={best ? Math.round((best.price * 0.9) / 10) * 10 : 0} />
      </Panel>

      {similar.length > 0 && (
        <section>
          <SectionTitle title={`Mais em ${CATEGORY_LABEL[product.category]}`} />
          <Rail>
            {similar.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </Rail>
        </section>
      )}
    </div>
  );
}
