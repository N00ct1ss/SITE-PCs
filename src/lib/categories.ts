import type { CategoryId } from "./types";

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: "gpu", label: "Placas de vídeo" },
  { id: "cpu", label: "Processadores" },
  { id: "ram", label: "Memórias RAM" },
  { id: "ssd", label: "SSDs" },
  { id: "mon", label: "Monitores" },
  { id: "nb", label: "Notebooks" },
  { id: "pc", label: "Computadores" },
  { id: "cel", label: "Celulares" },
  { id: "tab", label: "Tablets" },
  { id: "con", label: "Consoles" },
  { id: "per", label: "Periféricos" },
  { id: "tv", label: "TVs" },
  { id: "aud", label: "Áudio" },
  { id: "out", label: "Outros eletrônicos" },
];

export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<
  CategoryId,
  string
>;

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === "string" && value in CATEGORY_LABEL;
}
