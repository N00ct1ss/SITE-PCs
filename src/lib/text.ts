/** Utilitários de texto: normalização para busca e comparação aproximada. */

export function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/**
 * Normaliza texto livre para indexação e busca:
 * minúsculas, sem acentos, unidades unidas ao número ("27 polegadas" → "27pol",
 * "256 GB" → "256gb"), modelos separados ("rtx4060ti" → "rtx 4060 ti").
 */
export function normalizeText(input: string): string {
  let s = stripAccents(input.toLowerCase());
  s = s.replace(/(\d),(\d)/g, "$1.$2");
  s = s.replace(/["”“″]/g, " pol ");
  s = s.replace(/\b(polegadas?|pols?|inch(?:es)?)\b/g, " pol ");
  s = s.replace(/\b(rtx|gtx|rx|gt)(\d)/g, "$1 $2");
  s = s.replace(/(\d{3,4})(ti|super|xtx|xt)\b/g, "$1 $2");
  s = s.replace(/(\d+(?:\.\d+)?)\s*(gb|tb|hz|mhz|pol|mah)\b/g, "$1$2");
  s = s.replace(/[^a-z0-9.\s]/g, " ");
  s = s.replace(/(^|\s)\.+|\.+(?=\s|$)/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

export function tokenize(input: string): string[] {
  const normalized = normalizeText(input);
  return normalized ? normalized.split(" ") : [];
}

/** Distância de Levenshtein com corte antecipado (retorna max+1 se ultrapassar). */
export function levenshtein(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr.push(value);
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > max) return max + 1;
    prev = curr;
  }
  return prev[b.length];
}

/** Igualdade aproximada para palavras (nunca para números: "4060" ≠ "4070"). */
export function fuzzyEquals(query: string, target: string): boolean {
  if (query === target) return true;
  if (/\d/.test(query) || /\d/.test(target)) return false;
  const max = query.length >= 7 ? 2 : query.length >= 4 ? 1 : 0;
  return max > 0 && levenshtein(query, target, max) <= max;
}

/** Remove caracteres de controle e espaços repetidos de uma entrada do usuário. */
export function sanitizeInput(value: string, maxLength: number): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}
