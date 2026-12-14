"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge, DemoTag, LinkButton } from "@/components/ui";
import { getOffers, marketplaceName } from "@/lib/catalog";
import { CATEGORY_LABEL } from "@/lib/categories";
import { formatDate, formatPrice } from "@/lib/format";
import { EXTERNAL_LINK_PROPS, outboundUrl } from "@/lib/links";
import { productHref } from "@/lib/routes";
import type { Offer, Product } from "@/lib/types";
import { ProductImage } from "./CategoryIcon";
import { CompareButton, FavoriteButton } from "./ProductActions";

export function ConditionBadge({ condition }: { condition: Offer["condition"] }) {
  return <Badge tone={condition === "novo" ? "ok" : "warn"}>{condition === "novo" ? "Novo" : "Usado"}</Badge>;
}

export function OfferLink({ offer, compact }: { offer: Offer; compact?: boolean }) {
  const href = outboundUrl(offer);
  if (href) {
    return (
      <a href={href} {...EXTERNAL_LINK_PROPS} className="inline-flex items-center gap-1 text-sm font-medium text-accent-soft hover:underline">
        Ver anúncio original <ExternalLink className="size-3.5" aria-hidden />
      </a>
    );
  }
  return (
    <span className="text-xs text-faint" title="Dados demonstrativos não possuem link de compra">
      {compact ? "Link do anúncio: indisponível (exemplo)" : "Anúncio indisponível (exemplo)"}
    </span>
  );
}

export function ProductCard({
  product,
  offer,
  offersCount,
  missing,
}: {
  product: Product;
  offer?: Offer;
  offersCount?: number;
  missing?: string[];
}) {
  const best = offer ?? getOffers(product.id)[0];
  const href = productHref(product.id);
  return (
    <article className="group flex h-full animate-rise flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[0_18px_40px_-24px_rgb(139_92_246/0.7)]">
      <Link href={href} tabIndex={-1} aria-hidden>
        <ProductImage category={product.category} className="h-32" />
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <p className="text-xs text-muted">
          {CATEGORY_LABEL[product.category]} · {product.brand}
        </p>
        <h3 className="font-semibold leading-snug">
          <Link href={href} className="hover:text-accent-soft">
            {product.name}
          </Link>
        </h3>
        <p className="text-xs text-faint">Modelo: {product.model}</p>
        {best ? (
          <>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-display text-2xl font-bold tracking-tight">{formatPrice(best.price)}</span>
              <ConditionBadge condition={best.condition} />
            </div>
            <p className="text-xs text-muted">
              {marketplaceName(best.marketplaceId)} · Vendedor: {best.seller ?? "não informado"}
            </p>
            <p className="text-xs text-faint">
              Atualizado em {formatDate(best.updatedAt)} · {offersCount ?? getOffers(product.id).length} oferta(s)
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">Sem ofertas no momento.</p>
        )}
        {missing && missing.length > 0 && <p className="text-xs text-warn">Não atende: {missing.join(", ")}</p>}
        {product.source === "demo" && <DemoTag className="mt-1" />}
        <div className="mt-auto flex items-center gap-2 pt-3">
          <LinkButton href={href} variant="primary" size="sm" className="flex-1">
            Ver ofertas
          </LinkButton>
          <FavoriteButton productId={product.id} name={product.name} />
          <CompareButton productId={product.id} name={product.name} />
        </div>
        {best && (
          <div className="pt-1">
            <OfferLink offer={best} compact />
          </div>
        )}
      </div>
    </article>
  );
}
