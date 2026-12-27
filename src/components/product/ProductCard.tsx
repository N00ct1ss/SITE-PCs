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
      <a href={href} {...EXTERNAL_LINK_PROPS} className="inline-flex items-center gap-1 text-[13px] font-medium text-accent-soft hover:underline">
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
    <article className="group relative flex h-full animate-rise flex-col overflow-hidden rounded-[10px] border border-line bg-surface transition duration-200 hover:border-line-strong hover:bg-surface-2/60 hover:shadow-[0_24px_48px_-32px_rgb(0_0_0/0.9)]">
      <Link href={href} tabIndex={-1} aria-hidden className="relative block border-b border-line">
        <ProductImage category={product.category} className="aspect-[16/10]" />
        <span className="absolute left-3 top-3 rounded bg-bg/70 px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted backdrop-blur">
          {CATEGORY_LABEL[product.category]}
        </span>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-faint">{product.brand}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[2.6em] text-[14.5px] font-medium leading-snug">
          <Link href={href} className="transition hover:text-accent-soft">
            {product.name}
          </Link>
        </h3>
        <p className="num mt-1 truncate text-[11px] text-faint">{product.model}</p>
        {best ? (
          <div className="mt-4">
            <p className="text-[11px] text-faint">Melhor oferta</p>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="num text-[22px] font-semibold text-ink">{formatPrice(best.price)}</span>
              <ConditionBadge condition={best.condition} />
            </div>
            <p className="mt-1 truncate text-xs text-muted">
              <span className="text-ink/80">{marketplaceName(best.marketplaceId)}</span> · Vendedor: {best.seller ?? "não informado"}
            </p>
            <p className="mt-0.5 text-[11px] text-faint">
              {offersCount ?? getOffers(product.id).length} oferta(s) · atualizado em {formatDate(best.updatedAt)}
            </p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">Sem ofertas no momento.</p>
        )}
        {missing && missing.length > 0 && <p className="mt-2 text-xs text-warn">Não atende: {missing.join(", ")}</p>}
        {product.source === "demo" && <DemoTag className="mt-3" />}
        <div className="mt-auto flex items-center gap-2 pt-4">
          <LinkButton href={href} variant="primary" size="sm" className="flex-1">
            Ver ofertas
          </LinkButton>
          <FavoriteButton productId={product.id} name={product.name} />
          <CompareButton productId={product.id} name={product.name} />
        </div>
        {best && (
          <div className="pt-2.5">
            <OfferLink offer={best} compact />
          </div>
        )}
      </div>
    </article>
  );
}
