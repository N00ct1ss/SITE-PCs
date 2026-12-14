"use client";

import { Bell, Heart } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { EmptyState, LinkButton, PageTitle } from "@/components/ui";
import { getProduct } from "@/lib/catalog";
import { ROUTES, searchHref } from "@/lib/routes";
import { useFavorites } from "@/lib/store";
import type { Product } from "@/lib/types";

export default function FavoritesView() {
  const ids = useFavorites();
  const products = ids.map((id) => getProduct(id)).filter((p): p is Product => Boolean(p));
  return (
    <div className="pb-6">
      <PageTitle
        title="Favoritos"
        subtitle={products.length ? `${products.length} produto(s) salvos neste navegador, com o menor preço atual.` : undefined}
      >
        {products.length > 0 && (
          <LinkButton href={ROUTES.alerts}>
            <Bell className="size-4" aria-hidden /> Criar alertas
          </LinkButton>
        )}
      </PageTitle>
      {products.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Heart}
          title="Você ainda não favoritou nada"
          text="Toque no coração em qualquer produto para guardá-lo aqui e acompanhar o menor preço."
          action={
            <LinkButton href={searchHref({ ordem: "custo-beneficio" })} variant="primary">
              Ver ofertas
            </LinkButton>
          }
        />
      )}
    </div>
  );
}
