"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { History } from "lucide-react";
import { Panel, cx } from "@/components/ui";
import { formatPrice, todayLocal } from "@/lib/format";
import { usePriceHistory } from "@/lib/store";

const PERIODS: [number, string][] = [
  [7, "7 dias"],
  [30, "30 dias"],
  [90, "90 dias"],
  [0, "Tudo"],
];

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return todayLocal(d);
}

function shortDate(iso: string) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}

export function PriceHistory({ productId, currentPrice }: { productId: string; currentPrice: number | null }) {
  const all = usePriceHistory()[productId] ?? [];
  const [period, setPeriod] = useState(30);
  const records = useMemo(() => (period ? all.filter((r) => r.date >= daysAgo(period)) : all), [all, period]);
  const min = all.length ? Math.min(...all.map((r) => r.min)) : null;
  const max = all.length ? Math.max(...all.map((r) => r.max)) : null;

  return (
    <Panel className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <History className="size-5 text-accent-soft" aria-hidden /> Histórico de preços
        </h2>
        <div className="flex gap-1 rounded-xl border border-line bg-surface-2 p-1" role="group" aria-label="Período">
          {PERIODS.map(([n, l]) => (
            <button
              key={l}
              type="button"
              aria-pressed={period === n}
              onClick={() => setPeriod(n)}
              className={cx("h-8 rounded-lg px-2.5 text-xs font-medium", period === n ? "bg-accent text-white" : "text-muted hover:text-ink")}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <dl className="mb-4 grid grid-cols-3 gap-2 text-center">
        {[
          ["Preço atual", currentPrice],
          ["Menor registrado", min],
          ["Maior registrado", max],
        ].map(([label, value]) => (
          <div key={label as string} className="rounded-xl bg-surface-2 px-2 py-3">
            <dt className="text-[11px] text-muted">{label}</dt>
            <dd className="mt-0.5 font-display font-semibold tabular-nums">{typeof value === "number" ? formatPrice(value) : "—"}</dd>
          </div>
        ))}
      </dl>
      {records.length >= 2 ? (
        <div className="h-56 w-full" role="img" aria-label={`Gráfico com ${records.length} registros de menor e maior preço`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={records} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#252535" vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} stroke="#70708a" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis
                stroke="#70708a"
                fontSize={12}
                tickLine={false}
                axisLine={false}
                width={64}
                tickFormatter={(v: number) => formatPrice(v)}
                domain={["auto", "auto"]}
              />
              <Tooltip
                contentStyle={{ background: "#15151e", border: "1px solid #353549", borderRadius: 12, color: "#f4f4f8" }}
                labelFormatter={(l) => shortDate(String(l))}
                formatter={(v, name) => [formatPrice(Number(v)), name === "min" ? "Menor preço" : "Maior preço"]}
              />
              <Line type="monotone" dataKey="min" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 3 }} name="min" />
              <Line type="monotone" dataKey="max" stroke="#70708a" strokeWidth={1.5} strokeDasharray="4 4" dot={false} name="max" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
          O histórico ainda é limitado: {all.length === 0 ? "nenhum registro" : `${all.length} registro`} neste navegador
          {period && all.length ? " (no período)" : ""}. O gráfico aparece quando houver pelo menos 2 dias com registro.
        </p>
      )}
      <p className="mt-3 text-xs text-faint">
        Registros diários feitos neste navegador quando você abre o produto, a partir dos dados de demonstração. Nenhum histórico é inventado: com
        Supabase e integrações ativas, a coleta passa a ser feita no servidor (tabela price_history).
      </p>
    </Panel>
  );
}
