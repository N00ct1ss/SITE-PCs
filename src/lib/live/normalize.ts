import { fuzzyEquals, normalizeText } from "@/lib/text";
import type { CategoryId, Resolution } from "@/lib/types";
import type { LiveCondition } from "@/lib/integrations/types";
import type { ParsedQuery } from "@/lib/search/parser";

/**
 * Normalização de anúncios reais: lê especificações do título, detecta condição,
 * acessórios/peças e identifica o modelo para agrupar ofertas do mesmo produto.
 */

export interface TitleInfo {
  tokens: string[];
  tokenSet: Set<string>;
  sizeIn?: number;
  refreshHz?: number;
  resolution?: Resolution;
}

const UNIT_RE = /^(\d+(?:\.\d+)?)(gb|tb|hz|mhz|pol|mah)$/;

export function analyzeTitle(title: string): TitleInfo {
  const norm = normalizeText(title);
  const base = norm.split(" ").filter(Boolean);
  const extra: string[] = [];
  for (const t of base) {
    const m = t.match(UNIT_RE);
    if (m) extra.push(m[1]);
  }
  const tokens = [...new Set([...base, ...extra])];
  const info: TitleInfo = { tokens, tokenSet: new Set(tokens) };
  const hz = base.map((t) => t.match(/^(\d{2,3})hz$/)).find(Boolean);
  if (hz) info.refreshHz = Number(hz[1]);
  const size = base.map((t) => t.match(/^(\d{1,2}(?:\.\d)?)pol$/)).find(Boolean);
  if (size) info.sizeIn = Number(size[1]);
  if (/(^|\s)(4k|uhd|2160p)(\s|$)/.test(norm)) info.resolution = "4k";
  else if (/(^|\s)(qhd|wqhd|2k|1440p|2560x1440)(\s|$)/.test(norm)) info.resolution = "qhd";
  else if (/(^|\s)(full hd|fullhd|fhd|1080p|1920x1080)(\s|$)/.test(norm)) info.resolution = "fhd";
  return info;
}

/** Condição a partir do título, quando a fonte não informa. */
export function conditionFromTitle(title: string): LiveCondition {
  const n = normalizeText(title);
  if (/(^|\s)(usad[oa]s?|seminov[oa]s?|recondicionad[oa]s?|vitrine|open box)(\s|$)/.test(n)) return "usado";
  if (/(^|\s)(lacrad[oa]s?|nov[oa]s?)(\s|$)/.test(n)) return "novo";
  return "nao_informado";
}

/** Termos que, no início do título, indicam acessório ou peça avulsa — e não o produto pesquisado. */
const ACCESSORY = new Set([
  "suporte", "cooler", "ventoinha", "ventoinhas", "backplate", "cabo", "cabos", "adaptador", "capa", "capinha", "pelicula",
  "adesivo", "adesivos", "skin", "riser", "bracket", "dissipador", "pasta", "carregador", "mousepad", "bolsa", "chaveiro",
  "miniatura", "replica", "waterblock", "controle", "fonte", "gabinete",
]);
const DEFECT = ["com defeito", "defeito", "para retirada de pecas", "retirada de pecas", "nao funciona", "nao liga", "sucata", "caixa vazia", "somente caixa", "apenas caixa"];
const SYSTEM_RE = /(^|\s)(notebook|laptop|computador|pc gamer|desktop|mini pc|all in one|macbook|console)(\s|$)/;

export function flagsFor(title: string, queryTokens: Set<string>, modelTokens: string[] = []): { accessory: boolean; defect: boolean } {
  const n = normalizeText(title);
  const tokens = n.split(" ");
  const head = tokens.slice(0, 3);
  let accessory = head.some((t) => ACCESSORY.has(t) && !queryTokens.has(t));
  const para = tokens.findIndex((t) => t === "para" || t === "compativel" || t === "p");
  if (!accessory && para > 0 && modelTokens.length && !SYSTEM_RE.test(n)) {
    const before = tokens.slice(0, para);
    const after = tokens.slice(para + 1);
    // "Cooler Fan para RTX 3080 Ti": o modelo só aparece depois de "para".
    accessory = modelTokens.every((m) => after.includes(m)) && !modelTokens.some((m) => before.includes(m));
  }
  const defect = DEFECT.some((d) => ` ${n} `.includes(` ${d} `) && !d.split(" ").every((w) => queryTokens.has(w)));
  return { accessory, defect };
}

/** Palavras que comprovam a categoria no título do anúncio. */
const CATEGORY_EVIDENCE: Partial<Record<CategoryId, string[]>> = {
  gpu: ["placa de video", "placa video", "gpu", "rtx", "gtx", "radeon", "rx", "geforce", "arc"],
  cpu: ["processador", "ryzen", "core i3", "core i5", "core i7", "core i9", "core ultra", "intel core", "cpu"],
  ram: ["memoria", "ram", "ddr4", "ddr5", "ddr3"],
  ssd: ["ssd", "nvme", "m.2", "m2"],
  mon: ["monitor"],
  nb: ["notebook", "laptop", "macbook", "chromebook", "ultrabook"],
  pc: ["computador", "pc", "desktop", "mini pc", "mac mini", "imac", "all in one"],
  cel: ["celular", "smartphone", "iphone", "galaxy", "redmi", "xiaomi", "motorola", "moto", "poco", "realme"],
  tab: ["tablet", "ipad", "galaxy tab", "tab"],
  con: ["console", "playstation", "ps5", "ps4", "xbox", "nintendo", "switch"],
  tv: ["tv", "televisao", "televisor", "smart tv"],
  per: ["mouse", "teclado", "webcam", "mousepad", "periferico"],
  aud: ["fone", "headset", "headphone", "caixa de som", "earbuds", "soundbar", "audio"],
};

function hasPhrase(normTitle: string, phrase: string): boolean {
  return ` ${normTitle} `.includes(` ${normalizeText(phrase)} `);
}

const COMPONENTS: CategoryId[] = ["gpu", "cpu", "ram", "ssd"];

export function matchesCategory(title: string, categories: CategoryId[]): boolean {
  if (!categories.length) return true;
  const n = normalizeText(title);
  // Um notebook "com RTX 4070" não é uma placa de vídeo.
  if (categories.every((c) => COMPONENTS.includes(c)) && SYSTEM_RE.test(n)) return false;
  return categories.some((c) => {
    const terms = CATEGORY_EVIDENCE[c];
    return !terms || terms.some((t) => hasPhrase(n, t));
  });
}

/** Token do modelo presente no título (exato ou "12400" → "12400f"). */
export function hasModelToken(info: TitleInfo, token: string): boolean {
  if (info.tokenSet.has(token)) return true;
  return token.length >= 4 && info.tokens.some((t) => t.startsWith(token) && /^\d+[a-z]{1,3}$/.test(t));
}

export function textTokenScore(info: TitleInfo, token: string): number {
  if (info.tokenSet.has(token)) return 3;
  if (token.length >= 3 && info.tokens.some((t) => t.startsWith(token))) return 2;
  if (info.tokens.some((t) => fuzzyEquals(token, t))) return 2;
  return 0;
}

const QUALIFIERS = new Set(["ti", "super", "xt", "xtx", "gre"]);

/**
 * Identidade do modelo para agrupar ofertas iguais vindas de lojas diferentes.
 * Ex.: "Placa de Vídeo ASUS TUF RTX 4070 Super 12GB" e "MSI GeForce RTX 4070 SUPER Ventus"
 * → "rtx 4070 super". Variantes (Ti, Super, XT) ficam em grupos separados.
 */
export function modelIdentity(title: string, brand: string | null): { key: string; label: string } | null {
  const n = normalizeText(title);
  const system = SYSTEM_RE.test(n);
  const gpu = system ? null : n.match(/\b(rtx|gtx|rx|arc)\s(a?\d{3,4})(?:\s(ti super|ti|super|xtx|xt|gre))?\b/);
  if (gpu) {
    const vram = n.match(/\b(\d{1,2})gb?\b/)?.[1];
    const key = [gpu[1], gpu[2], gpu[3], vram && `${vram}gb`].filter(Boolean).join(" ");
    return { key: `gpu:${key}`, label: key.toUpperCase().replace("SUPER", "Super").replace(" TI", " Ti") };
  }
  const ryzen = system ? null : n.match(/\bryzen\s([3579])\s(\d{4}x3d|\d{4}[a-z]{0,2})\b/);
  if (ryzen) return { key: `cpu:ryzen ${ryzen[1]} ${ryzen[2]}`, label: `Ryzen ${ryzen[1]} ${ryzen[2].toUpperCase()}` };
  const intel = system ? null : n.match(/\b(i[3579])\s(\d{4,5}[a-z]{0,2})\b/);
  if (intel) return { key: `cpu:${intel[1]} ${intel[2]}`, label: `Core ${intel[1]}-${intel[2].toUpperCase()}` };
  const ultra = system ? null : n.match(/\bcore ultra\s([579])\s(\d{3}[a-z]{0,2})\b/);
  if (ultra) return { key: `cpu:ultra ${ultra[1]} ${ultra[2]}`, label: `Core Ultra ${ultra[1]} ${ultra[2].toUpperCase()}` };
  const iphone = n.match(/\biphone\s(\d{1,2})(?:\s(pro max|pro|plus|mini|e))?\b/);
  if (iphone) {
    const storage = n.match(/\b(\d{2,4}gb|\dtb)\b/)?.[1];
    const key = ["iphone", iphone[1], iphone[2], storage].filter(Boolean).join(" ");
    return { key: `cel:${key}`, label: key.replace("iphone", "iPhone").replace(/gb$/, "GB") };
  }
  // Código de modelo alfanumérico (ex.: 27gs75q, aw2723df, a55, g203) + marca.
  const code = n
    .split(" ")
    .find((t) => t.length >= 3 && /[a-z]/.test(t) && /\d/.test(t) && !UNIT_RE.test(t) && !/^(ddr\d|pcie|usb|hdmi|wifi|\d+x\d+|\d+p)$/.test(t));
  if (code && brand) return { key: `cod:${normalizeText(brand)} ${code}`, label: `${brand} ${code.toUpperCase()}` };
  return null;
}

/** Consulta enviada às fontes: o texto do usuário sem preço, condição e palavras de preenchimento. */
export function buildSourceQuery(parsed: ParsedQuery): string {
  return parsed.cleaned;
}
