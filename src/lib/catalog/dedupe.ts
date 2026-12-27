import { normalizeText } from "@/lib/text";
import type { Product } from "@/lib/types";

/**
 * Identificação de modelos iguais.
 * Usado ao receber ofertas de integrações: cada anúncio é vinculado a um produto
 * existente quando o modelo coincide, em vez de virar um produto duplicado.
 */

/** Palavras que mudam o modelo: "RTX 4060" e "RTX 4060 Ti" são produtos diferentes. */
const QUALIFIERS = new Set(["ti", "super", "xt", "xtx", "pro", "max", "plus", "ultra", "fe", "slim", "lite", "mini", "s", "x"]);

/** Termos comuns em títulos de anúncios que não identificam o produto. */
const NOISE = new Set([
  "de", "do", "da", "com", "para", "e", "o", "a", "placa", "video", "novo", "nova", "usado", "usada", "original",
  "lacrado", "lacrada", "garantia", "envio", "imediato", "frete", "gratis", "oferta", "promocao", "nf", "nota", "fiscal",
  "pronta", "entrega", "oc", "edition", "gamer",
]);

function tokens(text: string): string[] {
  return normalizeText(text).split(" ").filter((t) => t && !NOISE.has(t));
}

/** Chave canônica do modelo: tokens com dígitos + qualificadores, em ordem. */
export function modelKey(text: string): string {
  return tokens(text)
    .filter((t) => /\d/.test(t) || QUALIFIERS.has(t))
    .join(" ");
}

/** Impressão digital de um produto (marca + modelo) para detectar duplicações no cadastro. */
export function fingerprint(product: Pick<Product, "brand" | "model">): string {
  return `${normalizeText(product.brand)}|${modelKey(product.model) || normalizeText(product.model)}`;
}

export function jaccard(a: string[], b: string[]): number {
  const sa = new Set(a);
  const sb = new Set(b);
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter++;
  const union = sa.size + sb.size - inter;
  return union ? inter / union : 0;
}

export interface ProductMatch {
  product: Product;
  confidence: number;
}

/**
 * Encontra o produto do catálogo correspondente a um título de anúncio.
 * Regras: todos os tokens do modelo (números e qualificadores) precisam aparecer no
 * título, e o título não pode trazer um qualificador ausente no modelo.
 */
export function matchProduct(title: string, products: Product[]): ProductMatch | null {
  const titleTokens = tokens(title);
  const titleSet = new Set(titleTokens);
  let best: ProductMatch | null = null;
  for (const product of products) {
    const modelTokens = tokens(product.model).filter(
      (t) => !/^(19|20)\d\d$/.test(t) && (/\d/.test(t) || QUALIFIERS.has(t) || t.length > 2),
    );
    if (!modelTokens.length || !modelTokens.every((t) => titleSet.has(t))) continue;
    const modelSet = new Set(modelTokens);
    const extraQualifier = titleTokens.some((t) => QUALIFIERS.has(t) && !modelSet.has(t) && !tokens(product.name).includes(t));
    if (extraQualifier) continue;
    const brandBonus = titleSet.has(normalizeText(product.brand)) ? 0.15 : 0;
    const confidence = Math.min(1, 0.6 + jaccard(titleTokens, tokens(`${product.name} ${product.model}`)) * 0.4 + brandBonus);
    if (!best || confidence > best.confidence) best = { product, confidence };
  }
  return best;
}

/** Agrupa produtos com a mesma impressão digital (possíveis duplicados). */
export function findDuplicates(products: Product[]): Product[][] {
  const groups = new Map<string, Product[]>();
  for (const p of products) {
    const key = fingerprint(p);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}
