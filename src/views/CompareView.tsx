"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Plus, Save, Scale, Trash2, X } from "lucide-react";
import { ProductImage } from "@/components/product/CategoryIcon";
import { useToast } from "@/components/providers/ToastProvider";
import { Badge, Button, EmptyState, LinkButton, PageTitle, Panel, cx, inputClass } from "@/components/ui";
import { catalog, getOffers, getProduct, marketplaceName, savingsVsNew } from "@/lib/catalog";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import { getPlanLimits } from "@/lib/plans";
import { productHref, ROUTES } from "@/lib/routes";
import { compareStore, saveComparison, toggleCompare, useCompare } from "@/lib/store";
import type { Product } from "@/lib/types";

interface Row {
  label: string;
  cells: ReactNode[];
  raw: string[];
  group?: string;
}

function AddProduct({ ids }: { ids: string[] }) {
  const toast = useToast();
  const [value, setValue] = useState("");
  const full = ids.length >= getPlanLimits().compareMax;
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value) return;
        const r = toggleCompare(value);
        toast(r === "full" ? `Limite de ${getPlanLimits().compareMax} produtos.` : "Adicionado à comparação", r === "full" ? "warn" : "ok");
        setValue("");
      }}
    >
      <label className="flex-1">
        <span className="sr-only">Adicionar produto à comparação</span>
        <select className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} disabled={full}>
          <option value="">{full ? "Limite de produtos atingido" : "Adicionar produto…"}</option>
          {CATEGORIES.map((c) => {
            const items = catalog.products.filter((p) => p.category === c.id && !ids.includes(p.id));
            return items.length ? (
              <optgroup key={c.id} label={c.label}>
                {items.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
      </label>
      <Button type="submit" variant="primary" disabled={!value || full}>
        <Plus className="size-4" aria-hidden /> Adicionar
      </Button>
    </form>
  );
}

export default function CompareView() {
  const ids = useCompare();
  const toast = useToast();
  const [onlyDiff, setOnlyDiff] = useState(false);
  const products = ids.map((id) => getProduct(id)).filter((p): p is Product => Boolean(p));
  const limit = getPlanLimits().compareMax;

  const rows = useMemo<Row[]>(() => {
    if (!products.length) return [];
    const bests = products.map((p) => getOffers(p.id)[0]);
    const prices = bests.map((b) => b?.price ?? Infinity);
    const min = Math.min(...prices);
    const out: Row[] = [
      {
        label: "Menor preço",
        raw: prices.map(String),
        cells: bests.map((b) => (b ? <strong className="font-display text-lg">{formatPrice(b.price)}</strong> : "—")),
      },
      {
        label: "Diferença de preço",
        raw: prices.map((p) => String(p - min)),
        cells: prices.map((p) =>
          p === min ? <Badge tone="ok">Mais barato</Badge> : <span className="text-muted">+ {formatPrice(p - min)}</span>,
        ),
      },
      { label: "Marca", raw: products.map((p) => p.brand), cells: products.map((p) => p.brand) },
      { label: "Modelo", raw: products.map((p) => p.model), cells: products.map((p) => p.model) },
      { label: "Categoria", raw: products.map((p) => p.category), cells: products.map((p) => CATEGORY_LABEL[p.category]) },
      {
        label: "Condição (melhor oferta)",
        raw: bests.map((b) => b?.condition ?? ""),
        cells: bests.map((b) => (b ? (b.condition === "novo" ? "Novo" : "Usado") : "—")),
      },
      { label: "Vendedor", raw: bests.map((b) => b?.seller ?? ""), cells: bests.map((b) => b?.seller ?? "Não informado") },
      {
        label: "Marketplace",
        raw: bests.map((b) => b?.marketplaceId ?? ""),
        cells: bests.map((b) => (b ? marketplaceName(b.marketplaceId) : "—")),
      },
      {
        label: "Ofertas disponíveis",
        raw: products.map((p) => String(getOffers(p.id).length)),
        cells: products.map((p) => getOffers(p.id).length),
      },
      {
        label: "Custo-benefício",
        raw: bests.map((b) => (b ? String(Math.round(savingsVsNew(b) * 100)) : "")),
        cells: bests.map((b) => {
          if (!b) return "—";
          const s = Math.round(savingsVsNew(b) * 100);
          return s > 0 ? `${s}% abaixo da média dos novos` : s < 0 ? `${-s}% acima da média dos novos` : "Na média dos novos";
        }),
      },
    ];
    const labels = [...new Set(products.flatMap((p) => p.specs.map(([l]) => l)))];
    for (const label of labels) {
      const values = products.map((p) => p.specs.find(([l]) => l === label)?.[1] ?? "—");
      out.push({ label, raw: values, cells: values, group: "Especificações" });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join("|")]);

  if (!products.length) {
    return (
      <div className="pb-6">
        <PageTitle title="Comparar produtos" subtitle={`Compare até ${limit} produtos lado a lado: preço, especificações, vendedor e custo-benefício.`} />
        <EmptyState
          icon={Scale}
          title="Nenhum produto na comparação"
          text="Use “Comparar” nos resultados ou adicione abaixo. Exemplo: RTX 4060, RTX 4060 Ti, RTX 3070 e RX 7700 XT."
          action={
            <>
              <Button
                variant="primary"
                onClick={() => {
                  compareStore.set(["geforce-rtx-4060-8gb", "geforce-rtx-4060-ti-8gb", "geforce-rtx-3070-8gb", "radeon-rx-7700-xt-12gb"]);
                  toast("Exemplo carregado");
                }}
              >
                Carregar exemplo de placas de vídeo
              </Button>
              <LinkButton href={ROUTES.search}>Ver produtos</LinkButton>
            </>
          }
        />
        <Panel className="mt-4 p-4">
          <AddProduct ids={ids} />
        </Panel>
      </div>
    );
  }

  const differs = (r: Row) => new Set(r.raw).size > 1;
  const visibleRows = onlyDiff ? rows.filter(differs) : rows;
  let lastGroup: string | undefined;

  return (
    <div className="pb-6">
      <PageTitle title={`Comparar produtos (${products.length}/${limit})`} subtitle="Linhas marcadas com ≠ têm valores diferentes entre os produtos.">
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              saveComparison(ids);
              toast("Comparação salva no seu perfil");
            }}
          >
            <Save className="size-4" aria-hidden /> Salvar
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              compareStore.set([]);
              toast("Comparação limpa", "info");
            }}
          >
            <Trash2 className="size-4" aria-hidden /> Limpar
          </Button>
        </div>
      </PageTitle>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        {ids.length < limit ? <AddProduct ids={ids} /> : <p className="text-sm text-muted">Limite de {limit} produtos atingido. Remova um para adicionar outro.</p>}
        <label className="flex h-11 cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" className="size-4 accent-[#8b5cf6]" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
          Mostrar só diferenças
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 w-28 bg-surface p-3 text-left align-bottom text-xs font-medium text-faint sm:w-40">
                Produto
              </th>
              {products.map((p) => (
                <th key={p.id} scope="col" className="min-w-40 border-l border-line p-3 text-left align-top font-normal sm:min-w-48">
                  <ProductImage category={p.category} className="mb-2 h-20 rounded-xl" iconClass="size-8" />
                  <Link href={productHref(p.id)} className="font-semibold leading-snug hover:text-accent-soft">
                    {p.name}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      toggleCompare(p.id);
                      toast("Removido da comparação", "info");
                    }}
                    className="mt-2 flex items-center gap-1 text-xs text-muted hover:text-bad"
                    aria-label={`Remover ${p.name} da comparação`}
                  >
                    <X className="size-3.5" aria-hidden /> Remover
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => {
              const header =
                r.group && r.group !== lastGroup ? (
                  <tr key={`g-${r.group}`}>
                    <td colSpan={products.length + 1} className="bg-surface-2 px-3 py-2 text-xs font-semibold text-accent-soft">
                      {r.group}
                    </td>
                  </tr>
                ) : null;
              lastGroup = r.group ?? lastGroup;
              return [
                header,
                <tr key={r.label} className="border-t border-line">
                  <th scope="row" className="sticky left-0 z-10 bg-surface p-3 text-left align-top text-xs font-medium text-muted">
                    {r.label}
                    {differs(r) && (
                      <span className="ml-1 text-accent-soft" title="Valores diferentes">
                        ≠
                      </span>
                    )}
                  </th>
                  {r.cells.map((c, i) => (
                    <td key={i} className={cx("border-l border-line p-3 align-top", differs(r) && "bg-accent/[0.03]")}>
                      {c}
                    </td>
                  ))}
                </tr>,
              ];
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-faint">
        Dados de demonstração: preços ilustrativos. Custo-benefício compara a melhor oferta com a média do produto novo na base; não usa benchmarks.
      </p>
    </div>
  );
}
