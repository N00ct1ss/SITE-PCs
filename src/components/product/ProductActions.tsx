"use client";

import { Check, Heart, Scale } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { buttonClass, cx } from "@/components/ui";
import { getPlanLimits } from "@/lib/plans";
import { toggleCompare, toggleFavorite, useCompare, useFavorites } from "@/lib/store";

export function FavoriteButton({ productId, name, withLabel, size = "sm" }: { productId: string; name: string; withLabel?: boolean; size?: "sm" | "md" }) {
  const favorites = useFavorites();
  const toast = useToast();
  const active = favorites.includes(productId);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remover ${name} dos favoritos` : `Favoritar ${name}`}
      title={active ? "Remover dos favoritos" : "Favoritar"}
      onClick={() => toast(toggleFavorite(productId) ? "Adicionado aos favoritos" : "Removido dos favoritos")}
      className={buttonClass("secondary", size, cx(!withLabel && (size === "sm" ? "w-9 px-0" : "w-10 px-0"), active && "border-accent/50 bg-accent/10 text-accent-soft hover:bg-accent/15"))}
    >
      <Heart className={cx("size-4", active && "fill-current")} aria-hidden />
      {withLabel && (active ? "Favorito" : "Favoritar")}
    </button>
  );
}

export function CompareButton({ productId, name, withLabel, size = "sm" }: { productId: string; name: string; withLabel?: boolean; size?: "sm" | "md" }) {
  const compare = useCompare();
  const toast = useToast();
  const active = compare.includes(productId);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? `Remover ${name} da comparação` : `Comparar ${name}`}
      title={active ? "Remover da comparação" : "Adicionar à comparação"}
      onClick={() => {
        const r = toggleCompare(productId);
        if (r === "full") toast(`Você pode comparar até ${getPlanLimits().compareMax} produtos.`, "warn");
        else toast(r === "added" ? "Adicionado à comparação" : "Removido da comparação");
      }}
      className={buttonClass("secondary", size, cx(!withLabel && (size === "sm" ? "w-9 px-0" : "w-10 px-0"), active && "border-accent/50 bg-accent/10 text-accent-soft hover:bg-accent/15"))}
    >
      {active ? <Check className="size-4" aria-hidden /> : <Scale className="size-4" aria-hidden />}
      {withLabel && (active ? "Comparando" : "Comparar")}
    </button>
  );
}
