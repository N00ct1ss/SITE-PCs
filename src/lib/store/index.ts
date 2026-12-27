"use client";

import { LEGACY_PRODUCT_ORDER } from "@/data/demo-catalog";
import { getOffers, getProduct } from "@/lib/catalog";
import { isCategoryId } from "@/lib/categories";
import { todayLocal } from "@/lib/format";
import { getPlanLimits } from "@/lib/plans";
import type { ConditionFilter, PriceAlert, PriceRecord, SavedComparison, UserPreferences } from "@/lib/types";
import { asStringArray, createLocalStore, newId, useLocalStore } from "./local-store";

const PREFIX = "pcf:v1:";

const productIds = (raw: unknown) => [...new Set(asStringArray(raw))].filter((id) => getProduct(id));

/** Migra favoritos/comparação salvos pela versão anterior (índices numéricos). */
function legacy(key: string): string[] | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(key) ?? "null");
    if (!Array.isArray(raw)) return null;
    return raw
      .map((i) => (typeof i === "number" ? LEGACY_PRODUCT_ORDER[i] : undefined))
      .filter((id): id is string => Boolean(id));
  } catch {
    return null;
  }
}

export const favoritesStore = createLocalStore<string[]>(`${PREFIX}favorites`, productIds, [], () => legacy("pcf-f"));
export const compareStore = createLocalStore<string[]>(
  `${PREFIX}compare`,
  (raw) => productIds(raw).slice(0, getPlanLimits().compareMax),
  [],
  () => legacy("pcf-k"),
);

const isCondition = (v: unknown): v is ConditionFilter => v === "novo" || v === "usado" || v === "qualquer";

export const alertsStore = createLocalStore<PriceAlert[]>(
  `${PREFIX}alerts`,
  (raw) =>
    Array.isArray(raw)
      ? raw.filter(
          (a): a is PriceAlert =>
            a && typeof a.id === "string" && Boolean(getProduct(a.productId)) && Number.isFinite(a.targetPrice) &&
            a.targetPrice > 0 && isCondition(a.condition) && typeof a.createdAt === "string",
        )
      : [],
  [],
);

export const comparisonsStore = createLocalStore<SavedComparison[]>(
  `${PREFIX}comparisons`,
  (raw) =>
    Array.isArray(raw)
      ? raw
          .filter((c) => c && typeof c.id === "string" && typeof c.createdAt === "string")
          .map((c) => ({ id: c.id, createdAt: c.createdAt, productIds: productIds(c.productIds) }))
          .filter((c) => c.productIds.length > 0)
      : [],
  [],
);

export interface SearchEntry {
  q: string;
  at: string;
}

export const searchesStore = createLocalStore<SearchEntry[]>(
  `${PREFIX}searches`,
  (raw) =>
    Array.isArray(raw)
      ? raw.filter((s) => s && typeof s.q === "string" && typeof s.at === "string").slice(0, 50)
      : [],
  [],
);

export const historyStore = createLocalStore<Record<string, PriceRecord[]>>(
  `${PREFIX}price-history`,
  (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: Record<string, PriceRecord[]> = {};
    for (const [id, list] of Object.entries(raw as Record<string, unknown>)) {
      if (!getProduct(id) || !Array.isArray(list)) continue;
      out[id] = list.filter(
        (r): r is PriceRecord =>
          r && typeof r.date === "string" && Number.isFinite(r.min) && Number.isFinite(r.max) && Number.isFinite(r.offers),
      );
    }
    return out;
  },
  {},
);

export const preferencesStore = createLocalStore<UserPreferences>(
  `${PREFIX}preferences`,
  (raw) => {
    const r = (raw ?? {}) as Partial<UserPreferences>;
    return {
      categories: Array.isArray(r.categories) ? r.categories.filter(isCategoryId) : [],
      condition: isCondition(r.condition) ? r.condition : "qualquer",
    };
  },
  { categories: [], condition: "qualquer" },
);

/* ---------- Ações ---------- */

export function toggleFavorite(id: string): boolean {
  const has = favoritesStore.get().includes(id);
  favoritesStore.update((list) => (has ? list.filter((x) => x !== id) : [...list, id]));
  return !has;
}

export type CompareResult = "added" | "removed" | "full";

export function toggleCompare(id: string): CompareResult {
  const list = compareStore.get();
  if (list.includes(id)) {
    compareStore.set(list.filter((x) => x !== id));
    return "removed";
  }
  if (list.length >= getPlanLimits().compareMax) return "full";
  compareStore.set([...list, id]);
  return "added";
}

export function addAlert(input: Omit<PriceAlert, "id" | "createdAt">): PriceAlert | "limit" {
  if (alertsStore.get().length >= getPlanLimits().alertsMax) return "limit";
  const alert: PriceAlert = { ...input, id: newId(), createdAt: new Date().toISOString() };
  alertsStore.update((list) => [alert, ...list]);
  return alert;
}

export function removeAlert(id: string) {
  alertsStore.update((list) => list.filter((a) => a.id !== id));
}

export function saveComparison(ids: string[]): SavedComparison | null {
  if (!ids.length) return null;
  const item: SavedComparison = { id: newId(), productIds: ids, createdAt: new Date().toISOString() };
  comparisonsStore.update((list) => [item, ...list].slice(0, 20));
  return item;
}

export function recordSearch(q: string) {
  const query = q.trim();
  if (!query) return;
  searchesStore.update((list) => [{ q: query, at: new Date().toISOString() }, ...list].slice(0, 50));
}

/** Registra uma observação diária de preço (uma por dia) a partir das ofertas atuais. */
export function recordPriceObservation(productId: string) {
  const offers = getOffers(productId);
  if (!offers.length) return;
  const date = todayLocal();
  const record: PriceRecord = {
    date,
    min: Math.min(...offers.map((o) => o.price)),
    max: Math.max(...offers.map((o) => o.price)),
    offers: offers.length,
  };
  historyStore.update((all) => {
    const list = (all[productId] ?? []).filter((r) => r.date !== date);
    return { ...all, [productId]: [...list, record].sort((a, b) => a.date.localeCompare(b.date)).slice(-365) };
  });
}

/** Mais pesquisados neste navegador (contagem por consulta normalizada). */
export function topSearches(entries: SearchEntry[], limit = 6): { q: string; count: number }[] {
  const counts = new Map<string, { q: string; count: number }>();
  for (const e of entries) {
    const key = e.q.toLowerCase();
    const item = counts.get(key) ?? { q: e.q, count: 0 };
    item.count++;
    counts.set(key, item);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

/** Todas as chaves locais do PC FINDER (para exportação e exclusão de dados — LGPD). */
export const LOCAL_STORES = [favoritesStore, compareStore, alertsStore, comparisonsStore, searchesStore, historyStore, preferencesStore];

export function exportLocalData(): Record<string, unknown> {
  return Object.fromEntries(LOCAL_STORES.map((s) => [s.key, s.get()]));
}

export function clearLocalData() {
  favoritesStore.set([]);
  compareStore.set([]);
  alertsStore.set([]);
  comparisonsStore.set([]);
  searchesStore.set([]);
  historyStore.set({});
  preferencesStore.set({ categories: [], condition: "qualquer" });
  try {
    window.localStorage.removeItem("pcf-f");
    window.localStorage.removeItem("pcf-k");
  } catch {
    // ignorado
  }
}

export const useFavorites = () => useLocalStore(favoritesStore);
export const useCompare = () => useLocalStore(compareStore);
export const useAlerts = () => useLocalStore(alertsStore);
export const useComparisons = () => useLocalStore(comparisonsStore);
export const useSearches = () => useLocalStore(searchesStore);
export const usePriceHistory = () => useLocalStore(historyStore);
export const usePreferences = () => useLocalStore(preferencesStore);
