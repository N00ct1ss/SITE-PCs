import { CATEGORY_LABEL } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import { fuzzyEquals, normalizeText, stripAccents } from "@/lib/text";
import type { CategoryId, ConditionFilter, Resolution, SortKey } from "@/lib/types";

/**
 * Interpretador de linguagem natural (100% local, sem IA paga).
 * Extrai preço, condição, categoria, marca, especificações, uso e preferência de ordenação.
 * Implementa QueryInterpreter para que um provedor de IA possa substituí-lo no futuro.
 */

export interface ParsedQuery {
  raw: string;
  /** Texto limpo (sem preço, condição e palavras de preenchimento) para consultar fontes externas. */
  cleaned: string;
  categories: CategoryId[];
  /** Categorias inferidas apenas por modelo (ex.: "rtx" → placa de vídeo): usadas para ranquear, não para filtrar. */
  impliedCategories: CategoryId[];
  brands: string[];
  priceMin: number | null;
  priceMax: number | null;
  condition: ConditionFilter | null;
  specs: { refreshHz?: number; resolution?: Resolution; sizeIn?: number };
  /** Tokens com números (modelo, capacidade): precisam coincidir exatamente. */
  modelTokens: string[];
  /** Demais palavras: correspondência exata, por prefixo ou aproximada. */
  textTokens: string[];
  usage: "jogos" | "trabalho" | null;
  sortHint: SortKey | null;
  chips: string[];
}

export interface QueryInterpreter {
  parse(query: string): ParsedQuery;
}

const RESOLUTION_LABEL: Record<Resolution, string> = { hd: "HD", fhd: "Full HD", qhd: "QHD", "4k": "4K" };

type Term = [term: string, category: CategoryId, strong: boolean, consume: boolean];

/** Termos de categoria. strong = substantivo explícito (filtra); consume = removido do texto livre. */
const CATEGORY_TERMS: Term[] = (
  [
    ["placa de video", "gpu", true, true], ["placas de video", "gpu", true, true], ["placa grafica", "gpu", true, true],
    ["placa de vídeo", "gpu", true, true], ["gpu", "gpu", true, true], ["vga", "gpu", true, true],
    ["processador", "cpu", true, true], ["processadores", "cpu", true, true], ["cpu", "cpu", true, true],
    ["memoria ram", "ram", false, true], ["memoria", "ram", false, true], ["ram", "ram", false, true],
    ["ssd", "ssd", false, true], ["nvme", "ssd", false, false],
    ["monitor", "mon", true, true], ["monitores", "mon", true, true],
    ["notebook", "nb", true, true], ["notebooks", "nb", true, true], ["laptop", "nb", true, true],
    ["computador", "pc", true, true], ["computadores", "pc", true, true], ["desktop", "pc", true, true],
    ["pc gamer", "pc", true, true], ["mini pc", "pc", true, true], ["pc", "pc", true, true], ["mac mini", "pc", true, false],
    ["celular", "cel", true, true], ["celulares", "cel", true, true], ["smartphone", "cel", true, true],
    ["smartphones", "cel", true, true], ["telefone", "cel", true, true],
    ["tablet", "tab", true, true], ["tablets", "tab", true, true], ["ipad", "tab", true, false], ["galaxy tab", "tab", true, false],
    ["console", "con", true, true], ["consoles", "con", true, true], ["videogame", "con", true, true],
    ["video game", "con", true, true], ["playstation", "con", true, false], ["ps5", "con", true, false],
    ["xbox", "con", true, false], ["nintendo", "con", true, false],
    ["smart tv", "tv", true, true], ["televisao", "tv", true, true], ["televisor", "tv", true, true],
    ["tv", "tv", true, true], ["tvs", "tv", true, true],
    ["fone de ouvido", "aud", true, false], ["fone", "aud", true, false], ["fones", "aud", true, false],
    ["headset", "aud", true, false], ["headphone", "aud", true, false], ["caixa de som", "aud", true, false],
    ["caixinha de som", "aud", true, true], ["audio", "aud", true, true],
    ["periferico", "per", true, true], ["perifericos", "per", true, true], ["mouse", "per", true, false],
    ["teclado", "per", true, false], ["webcam", "per", true, false], ["mousepad", "per", true, false],
    ["outros eletronicos", "out", true, true], ["eletronico", "out", true, true], ["eletronicos", "out", true, true],
    ["kindle", "out", true, false], ["leitor digital", "out", true, false], ["raspberry", "out", true, false],
    ["rtx", "gpu", false, false], ["gtx", "gpu", false, false], ["radeon", "gpu", false, false], ["geforce", "gpu", false, false],
    ["rx", "gpu", false, false], ["ryzen", "cpu", false, false], ["core i3", "cpu", false, false],
    ["core i5", "cpu", false, false], ["core i7", "cpu", false, false], ["core i9", "cpu", false, false],
    ["iphone", "cel", false, false], ["galaxy", "cel", false, false], ["redmi", "cel", false, false],
    ["ddr4", "ram", false, false], ["ddr5", "ram", false, false],
  ] as Term[]
)
  .map(([term, cat, strong, consume]): Term => [normalizeText(term), cat, strong, consume])
  .sort((a, b) => b[0].length - a[0].length);

/** Nomes de categoria de uma palavra, usados na correção de erros de digitação ("celuar"). */
const FUZZY_CATEGORY_WORDS = CATEGORY_TERMS.filter(([t, , strong]) => strong && !t.includes(" ") && t.length >= 5);

const BRAND_ALIASES: Record<string, string> = {
  nvidia: "NVIDIA", amd: "AMD", intel: "Intel", samsung: "Samsung", lg: "LG", apple: "Apple", xiaomi: "Xiaomi",
  sony: "Sony", microsoft: "Microsoft", logitech: "Logitech", redragon: "Redragon", kingston: "Kingston",
  corsair: "Corsair", acer: "Acer", lenovo: "Lenovo", aoc: "AOC", alienware: "Alienware", dell: "Dell", jbl: "JBL",
  amazon: "Amazon", "raspberry pi": "Raspberry Pi", asus: "ASUS", gigabyte: "Gigabyte", msi: "MSI", hp: "HP",
  motorola: "Motorola", positivo: "Positivo", philips: "Philips", tcl: "TCL", hyperx: "HyperX", razer: "Razer",
};
const BRAND_KEYS = Object.keys(BRAND_ALIASES).sort((a, b) => b.length - a.length);

const STOPWORDS = new Set(
  (
    "quero queria uma um uns umas para pra pro em tenho aceito aceita de do da dos das com sem ate ou e o a os as " +
    "produto produtos que no na nos nas meu minha preciso procuro procurando busco buscando comprar compra bom boa " +
    "bons boas melhor melhores algum alguma modelo por mais menos muito reais real r preco precos valor oferta ofertas " +
    "opcao opcoes tela pol qualidade top legal tipo coisa algo me ser pode tanto faz inclusive tambem custo beneficio"
  ).split(" "),
);

const FILLER = new Set(
  "quero queria uma um uns umas para pra pro em tenho aceito aceita produto produtos preciso procuro procurando busco buscando comprar que e com o a os as meu minha algum alguma bom boa".split(" "),
);

const NUM = String.raw`(\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?(?:\s*(mil|k)\b)?(?!\d|\s*(?:gb|tb|hz|mhz|pol|polegada))`;
const CUR = String.raw`(?:r\$\s*)?`;
const RANGE_RE = new RegExp(String.raw`\b(?:entre|de)\s+${CUR}${NUM}\s*(?:reais\s*)?(?:e|a|ate)\s+${CUR}${NUM}(?:\s*reais)?`);
const MAX_RE = new RegExp(
  String.raw`(?:\bate\b|\babaixo de\b|\bmenos de\b|\bno maximo\b|\bmaximo\b|\bmax\b|\borcamento(?: de)?\b|\btenho\b|\bteto de\b|\blimite de\b|\bpor\b)\s*${CUR}${NUM}(?:\s*reais)?`,
);
const MIN_RE = new RegExp(
  String.raw`(?:\bacima de\b|\bmais de\b|\ba partir de\b|\bminimo de\b|\bminimo\b|\bpelo menos\b)\s*${CUR}${NUM}(?:\s*reais)?`,
);
const CURRENCY_RE = new RegExp(String.raw`r\$\s*${NUM}|\b${NUM}\s*reais\b`);

function toValue(int: string, mult?: string): number {
  const n = Number(int.replace(/\./g, ""));
  return mult && n < 1000 ? n * 1000 : n;
}

function hasPhrase(text: string, phrase: string): boolean {
  return new RegExp(String.raw`(^|\s)${phrase.replace(/\./g, "\\.")}(?=\s|$)`).test(text);
}

function removePhrase(text: string, phrase: string): string {
  return text.replace(new RegExp(String.raw`(^|\s)${phrase.replace(/\./g, "\\.")}(?=\s|$)`, "g"), " ");
}

/** Marcas citadas em um texto (ex.: título de anúncio), no nome canônico. */
export function detectBrands(text: string): string[] {
  const n = normalizeText(text);
  return [...new Set(BRAND_KEYS.filter((k) => hasPhrase(n, k)).map((k) => BRAND_ALIASES[k]))];
}

export function parseQuery(raw: string): ParsedQuery {
  let pre = stripAccents(raw.toLowerCase()).replace(/\s+/g, " ").trim();
  let priceMin: number | null = null;
  let priceMax: number | null = null;

  const range = pre.match(RANGE_RE);
  if (range) {
    const a = toValue(range[1], range[2]);
    const b = toValue(range[3], range[4]);
    priceMin = Math.min(a, b);
    priceMax = Math.max(a, b);
    pre = pre.replace(range[0], " ");
  }
  if (priceMax === null) {
    const m = pre.match(MAX_RE);
    if (m) {
      priceMax = toValue(m[1], m[2]);
      pre = pre.replace(m[0], " ");
    }
  }
  if (priceMin === null) {
    const m = pre.match(MIN_RE);
    if (m) {
      priceMin = toValue(m[1], m[2]);
      pre = pre.replace(m[0], " ");
    }
  }
  if (priceMax === null && priceMin === null) {
    const m = pre.match(CURRENCY_RE);
    if (m) {
      priceMax = toValue(m[1] ?? m[3], m[2] ?? m[4]);
      pre = pre.replace(m[0], " ");
    }
  }

  let condition: ConditionFilter | null = null;
  if (
    /\b(aceito|aceita|pode ser|tanto faz|inclusive|tambem)\b[\w\s]{0,24}?\b(usad|seminov)[oa]s?\b/.test(pre) ||
    /\bnov[oa]s? ou usad[oa]s?\b|\busad[oa]s? ou nov[oa]s?\b/.test(pre)
  ) {
    condition = "qualquer";
  } else if (/\b(usad[oa]s?|seminov[oa]s?|segunda mao)\b/.test(pre)) {
    condition = "usado";
  } else if (/\b(nov[oa]s?|lacrad[oa]s?|zerad[oa]s?)\b/.test(pre)) {
    condition = "novo";
  }
  pre = pre.replace(/\b(usad[oa]s?|seminov[oa]s?|segunda mao|nov[oa]s?|lacrad[oa]s?|zerad[oa]s?|pode ser)\b/g, " ");

  let usage: ParsedQuery["usage"] = null;
  if (/\b(jogar|jogos?|gamer|gaming|games?)\b/.test(pre)) usage = "jogos";
  else if (/\b(trabalh\w*|estud\w*|escritorio|faculdade|home office)\b/.test(pre)) usage = "trabalho";
  pre = pre.replace(/\b(jogar|jogos?|gamer|gaming|games?|trabalh\w*|estud\w*|escritorio|faculdade|home office)\b/g, " ");

  let sortHint: SortKey | null = null;
  if (/\b(custo[\s-]beneficio)\b/.test(pre)) sortHint = "custo-beneficio";
  else if (/\b(mais barat[oa]s?|barat[oa]s?|economic[oa]s?|menor preco)\b/.test(pre)) sortHint = "menor-preco";
  pre = pre.replace(/\b(custo[\s-]beneficio|mais barat[oa]s?|barat[oa]s?|economic[oa]s?|menor preco)\b/g, " ");

  let text = normalizeText(pre);
  const cleaned = text
    .split(" ")
    .filter((t) => t && !FILLER.has(t))
    .join(" ")
    .replace(/(\d+(?:\.\d)?)pol\b/g, "$1 polegadas");

  const specs: ParsedQuery["specs"] = {};
  const res4k = /(^|\s)(4k|uhd|2160p)(?=\s|$)/;
  const resQhd = /(^|\s)(qhd|wqhd|2k|1440p)(?=\s|$)/;
  const resFhd = /(^|\s)(full hd|fullhd|fhd|1080p)(?=\s|$)/;
  if (res4k.test(text)) specs.resolution = "4k";
  else if (resQhd.test(text)) specs.resolution = "qhd";
  else if (resFhd.test(text)) specs.resolution = "fhd";
  text = text.replace(/(^|\s)(4k|uhd|2160p|qhd|wqhd|2k|1440p|full hd|fullhd|fhd|1080p)(?=\s|$)/g, " ");
  const hz = text.match(/(^|\s)(\d{2,3})hz(?=\s|$)/);
  if (hz) {
    specs.refreshHz = Number(hz[2]);
    text = text.replace(hz[0], " ");
  }
  const size = text.match(/(^|\s)(\d{1,2}(?:\.\d)?)pol(?=\s|$)/);
  if (size) {
    specs.sizeIn = Number(size[2]);
    text = text.replace(size[0], " ");
  }

  const strong = new Set<CategoryId>();
  const weak = new Set<CategoryId>();
  for (const [term, cat, isStrong, consume] of CATEGORY_TERMS) {
    if (!hasPhrase(text, term)) continue;
    (isStrong ? strong : weak).add(cat);
    if (consume) text = removePhrase(text, term);
  }

  const brands = new Set<string>();
  for (const key of BRAND_KEYS) {
    if (hasPhrase(text, key)) {
      brands.add(BRAND_ALIASES[key]);
      text = removePhrase(text, key);
    }
  }

  const modelTokens: string[] = [];
  const textTokens: string[] = [];
  for (const token of text.split(" ")) {
    if (!token || STOPWORDS.has(token)) continue;
    if (/\d/.test(token)) {
      modelTokens.push(token);
      continue;
    }
    const fuzzyCategory = FUZZY_CATEGORY_WORDS.find(([t]) => fuzzyEquals(token, t));
    if (fuzzyCategory) {
      strong.add(fuzzyCategory[1]);
      if (fuzzyCategory[3]) continue;
    }
    const fuzzyBrand = token.length >= 5 ? BRAND_KEYS.find((k) => k.length >= 5 && fuzzyEquals(token, k)) : undefined;
    if (fuzzyBrand) {
      brands.add(BRAND_ALIASES[fuzzyBrand]);
      continue;
    }
    textTokens.push(token);
  }

  const categories = [...strong];
  const impliedCategories = categories.length ? [] : [...weak];

  const chips: string[] = [...categories, ...impliedCategories].map((c) => CATEGORY_LABEL[c]);
  chips.push(...brands);
  if (modelTokens.length) chips.push(`Modelo/capacidade: ${modelTokens.join(" ").toUpperCase()}`);
  if (specs.resolution) chips.push(RESOLUTION_LABEL[specs.resolution]);
  if (specs.sizeIn) chips.push(`${String(specs.sizeIn).replace(".", ",")} pol`);
  if (specs.refreshHz) chips.push(`${specs.refreshHz}Hz ou mais`);
  if (priceMin !== null && priceMax !== null) chips.push(`${formatPrice(priceMin)} a ${formatPrice(priceMax)}`);
  else if (priceMax !== null) chips.push(`até ${formatPrice(priceMax)}`);
  else if (priceMin !== null) chips.push(`a partir de ${formatPrice(priceMin)}`);
  if (condition) chips.push(condition === "qualquer" ? "Novo ou usado" : condition === "novo" ? "Novo" : "Usado");
  if (usage) chips.push(usage === "jogos" ? `Uso: jogos${specs.resolution && !strong.has("mon") && !strong.has("tv") ? ` em ${RESOLUTION_LABEL[specs.resolution]}` : ""}` : "Uso: trabalho e estudos");
  if (sortHint) chips.push(sortHint === "menor-preco" ? "Prioridade: menor preço" : "Prioridade: custo-benefício");

  return {
    raw,
    cleaned,
    categories,
    impliedCategories,
    brands: [...brands],
    priceMin,
    priceMax,
    condition,
    specs,
    modelTokens,
    textTokens,
    usage,
    sortHint,
    chips,
  };
}

export const localInterpreter: QueryInterpreter = { parse: parseQuery };
