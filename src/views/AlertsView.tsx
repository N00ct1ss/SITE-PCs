"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Bell, BellRing, Trash2 } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";
import { Badge, Button, EmptyState, Field, Notice, PageTitle, Panel, inputClass } from "@/components/ui";
import { catalog, getOffers, getProduct } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/categories";
import { formatDate, formatPrice } from "@/lib/format";
import { getPlanLimits } from "@/lib/plans";
import { productHref } from "@/lib/routes";
import { addAlert, removeAlert, useAlerts } from "@/lib/store";
import type { ConditionFilter, PriceAlert } from "@/lib/types";
import { parsePrice } from "@/lib/validation";

const COND_LABEL: Record<ConditionFilter, string> = { qualquer: "Novo ou usado", novo: "Somente novo", usado: "Somente usado" };

function status(alert: PriceAlert) {
  const offer = getOffers(alert.productId).find((o) => alert.condition === "qualquer" || o.condition === alert.condition);
  if (!offer) return { reached: false, text: "Sem ofertas nesta condição no momento" };
  return offer.price <= alert.targetPrice
    ? { reached: true, text: `Preço-alvo atingido nos dados atuais: ${formatPrice(offer.price)}` }
    : { reached: false, text: `Aguardando · menor preço atual ${formatPrice(offer.price)}` };
}

export default function AlertsView() {
  const params = useSearchParams();
  const alerts = useAlerts();
  const toast = useToast();
  const initialProduct = getProduct(params.get("produto"))?.id ?? "";
  const [productId, setProductId] = useState(initialProduct);
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState<ConditionFilter>("qualquer");
  const [errors, setErrors] = useState<{ product?: string; price?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const target = parsePrice(price);
    const next = {
      product: getProduct(productId) ? undefined : "Selecione um produto.",
      price: target ? undefined : "Informe um preço válido em reais.",
    };
    setErrors(next);
    if (next.product || next.price || !target) return;
    const r = addAlert({ productId, targetPrice: target, condition });
    if (r === "limit") return toast(`Limite de ${getPlanLimits().alertsMax} alertas do plano atual.`, "warn");
    toast("Alerta criado");
    setPrice("");
  };

  return (
    <div className="space-y-6 pb-6">
      <PageTitle title="Alertas de preço" subtitle="Ex.: “Quero ser avisado quando a RTX 4070 custar menos de R$ 2.000.”" />
      <Notice title="Como os alertas funcionam nesta versão">
        Os alertas ficam salvos neste navegador e o status é recalculado sempre que você abre esta página. Nenhuma notificação é enviada:
        avisos automáticos por e-mail ou push dependem do backend e estão planejados para o plano PREMIUM.
      </Notice>

      <Panel className="p-5">
        <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold">
          <Bell className="size-5 text-accent-soft" aria-hidden /> Novo alerta
        </h2>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-start">
          <Field label="Produto" error={errors.product}>
            {(a) => (
              <select {...a} className={inputClass} value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Selecione…</option>
                {CATEGORIES.map((c) => {
                  const items = catalog.products.filter((p) => p.category === c.id);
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
            )}
          </Field>
          <Field label="Preço desejado (R$)" error={errors.price}>
            {(a) => <input {...a} className={inputClass} inputMode="numeric" placeholder="2000" value={price} onChange={(e) => setPrice(e.target.value)} />}
          </Field>
          <Field label="Condição">
            {(a) => (
              <select {...a} className={inputClass} value={condition} onChange={(e) => setCondition(e.target.value as ConditionFilter)}>
                <option value="qualquer">Novo ou usado</option>
                <option value="novo">Somente novo</option>
                <option value="usado">Somente usado</option>
              </select>
            )}
          </Field>
          <Button type="submit" variant="primary" className="md:mt-[26px]">
            Criar alerta
          </Button>
        </form>
      </Panel>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">Alertas cadastrados ({alerts.length})</h2>
        {alerts.length ? (
          <ul className="space-y-3">
            {alerts.map((a) => {
              const p = getProduct(a.productId)!;
              const s = status(a);
              return (
                <li key={a.id}>
                  <Panel className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link href={productHref(p.id)} className="font-semibold hover:text-accent-soft">
                        {p.name}
                      </Link>
                      <p className="text-sm text-muted">
                        Abaixo de <strong className="text-ink">{formatPrice(a.targetPrice)}</strong> · {COND_LABEL[a.condition]} · criado em{" "}
                        {formatDate(a.createdAt)}
                      </p>
                      <Badge tone={s.reached ? "ok" : "neutral"} className="mt-2">
                        {s.reached && <BellRing className="size-3" aria-hidden />}
                        {s.text}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        removeAlert(a.id);
                        toast("Alerta removido", "info");
                      }}
                      aria-label={`Remover alerta de ${p.name}`}
                    >
                      <Trash2 className="size-4" aria-hidden /> Remover
                    </Button>
                  </Panel>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={Bell} title="Nenhum alerta cadastrado" text="Crie um alerta acima ou pela página de qualquer produto." />
        )}
      </section>
    </div>
  );
}
