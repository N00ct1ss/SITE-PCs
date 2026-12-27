import { CATEGORY_LABEL } from "@/lib/categories";
import { formatPrice } from "@/lib/format";
import type { CategoryId, Offer, PriceRecord, Product } from "@/lib/types";

/**
 * "Analisar com PC FINDER" — análise de ofertas por regras locais.
 *
 * Princípios: não inventa benchmarks, especificações ou avaliações; só classifica
 * como "Excelente oportunidade" quando há ofertas suficientes para comparar; nunca
 * afirma que um anúncio é seguro.
 *
 * Para usar IA no futuro, implemente OfferAnalyzer (ex.: chamando um provedor pela
 * rota /api/analyze, no servidor) e registre-o em getAnalyzer().
 */

export type Rating = "excelente" | "bom" | "normal" | "elevado" | "insuficiente";

export const RATING_LABEL: Record<Rating, string> = {
  excelente: "Excelente oportunidade",
  bom: "Bom custo-benefício",
  normal: "Preço normal",
  elevado: "Preço elevado",
  insuficiente: "Informações insuficientes",
};

export interface AnalysisInput {
  product: Product;
  offer: Offer;
  allOffers: Offer[];
  marketplaceName: string;
  history: PriceRecord[];
}

export interface AnalysisFactor {
  label: string;
  value: string;
}

export interface AnalysisResult {
  rating: Rating;
  label: string;
  summary: string;
  factors: AnalysisFactor[];
  checks: string[];
  disclaimer: string;
  engine: string;
}

export interface OfferAnalyzer {
  id: string;
  analyze(input: AnalysisInput): Promise<AnalysisResult>;
}

function avg(values: number[]): number {
  return values.reduce((s, v) => s + v, 0) / values.length;
}

/** Classificação de preço comparando com as outras ofertas do mesmo produto. */
export function rateOffer(offer: Offer, allOffers: Offer[]): { rating: Rating; reference: number | null; ratio: number | null; compared: number } {
  const others = allOffers.filter((o) => o.id !== offer.id && o.availability === "disponivel");
  const news = allOffers.filter((o) => o.condition === "novo" && o.availability === "disponivel");
  if (offer.condition === "novo") {
    const peers = others.filter((o) => o.condition === "novo");
    if (peers.length < 1) return { rating: "insuficiente", reference: null, ratio: null, compared: 0 };
    const reference = avg(peers.map((o) => o.price));
    const ratio = offer.price / reference;
    let rating: Rating;
    if (ratio <= 0.85 && peers.length >= 2) rating = "excelente";
    else if (ratio <= 0.96) rating = "bom";
    else if (ratio < 1.04) rating = "normal";
    else rating = "elevado";
    return { rating, reference, ratio, compared: peers.length };
  }
  // Usado: compara com o preço médio do produto novo. Nunca "excelente", pois o estado do item não é verificável.
  if (news.length < 2) return { rating: "insuficiente", reference: null, ratio: null, compared: news.length };
  const reference = avg(news.map((o) => o.price));
  const ratio = offer.price / reference;
  const rating: Rating = ratio <= 0.7 ? "bom" : ratio <= 0.88 ? "normal" : "elevado";
  return { rating, reference, ratio, compared: news.length };
}

function spec(product: Product, label: string): string | undefined {
  return product.specs.find(([l]) => l === label)?.[1];
}

/** Destaque das especificações cadastradas, por categoria (sem estimar desempenho). */
function specHighlight(product: Product): string {
  const s = (l: string) => spec(product, l);
  const parts: Partial<Record<CategoryId, string | undefined>> = {
    mon: s("Resolução") && s("Taxa de atualização") ? `sua resolução ${s("Resolução")} e taxa de atualização de ${s("Taxa de atualização")}` : undefined,
    gpu: s("Memória") ? `seus ${s("Memória")} de memória de vídeo e barramento de ${s("Barramento") ?? "—"}` : undefined,
    cpu: s("Núcleos / threads") ? `seus ${s("Núcleos / threads")?.replace(" / ", " núcleos e ")} threads, soquete ${s("Soquete")}` : undefined,
    ram: s("Capacidade") ? `${s("Capacidade")} ${s("Tipo")} a ${s("Frequência")}` : undefined,
    ssd: s("Capacidade") ? `${s("Capacidade")} com interface ${s("Interface")}` : undefined,
    tv: s("Tela") ? `a tela de ${s("Tela")} com resolução ${s("Resolução")}` : undefined,
    nb: s("Memória RAM") ? `${s("Placa de vídeo") ?? s("Processador") ?? ""}, ${s("Memória RAM")} de RAM e ${s("Armazenamento")}`.replace(/^, /, "") : undefined,
    cel: s("Armazenamento") ? `${s("Armazenamento")} de armazenamento${s("Memória RAM") ? ` e ${s("Memória RAM")} de RAM` : ""}` : undefined,
  };
  const highlight = parts[product.category];
  if (highlight) return highlight;
  return product.specs.slice(0, 2).map(([l, v]) => `${l.toLowerCase()}: ${v}`).join(", ");
}

const CATEGORY_CHECKS: Partial<Record<CategoryId, string[]>> = {
  mon: ["Confira o tipo de painel (IPS, VA, OLED), o brilho e o tempo de resposta.", "Verifique as entradas (HDMI/DisplayPort) que sua placa de vídeo suporta."],
  gpu: ["Confirme se sua fonte tem potência e conectores suficientes.", "Meça o espaço disponível no gabinete.", "Para desempenho em jogos, consulte testes independentes — o PC FINDER não usa benchmarks nesta versão."],
  cpu: ["Confirme a compatibilidade da placa-mãe com o soquete e a versão de BIOS.", "Verifique se o cooler vem incluso."],
  ram: ["Confira a compatibilidade com sua placa-mãe (tipo e frequência suportados)."],
  ssd: ["Confirme se sua placa-mãe tem slot M.2 compatível com a interface."],
  nb: ["Avalie tela, bateria, peso e a política de assistência técnica."],
  cel: ["Verifique se é versão nacional (garantia no Brasil) e se o IMEI está regular."],
  tab: ["Verifique a versão (Wi-Fi ou celular) e a garantia no Brasil."],
  con: ["Confira a versão do console, os itens inclusos e a garantia."],
  tv: ["Confira o sistema operacional, o tipo de painel e as entradas HDMI."],
};

function round(n: number): number {
  return Math.round(n * 100);
}

export const rulesAnalyzer: OfferAnalyzer = {
  id: "regras-locais-v1",
  async analyze({ product, offer, allOffers, marketplaceName, history }) {
    const { rating, reference, ratio, compared } = rateOffer(offer, allOffers);
    const cond = offer.condition === "novo" ? "nova" : "usada";
    const factors: AnalysisFactor[] = [
      { label: "Preço analisado", value: `${formatPrice(offer.price)} (${cond})` },
      { label: "Categoria", value: CATEGORY_LABEL[product.category] },
    ];
    let comparison: string;
    if (reference && ratio) {
      const diff = Math.abs(1 - ratio);
      const dir = ratio < 1 ? "abaixo" : "acima";
      const base = offer.condition === "novo" ? `das outras ${compared} oferta(s) nova(s)` : `das ofertas novas (${compared})`;
      comparison = `O preço está ${round(diff)}% ${dir} da média ${base}, de ${formatPrice(reference)}.`;
      factors.push({ label: "Referência de mercado na base", value: formatPrice(reference) });
    } else {
      comparison = "Há poucas ofertas comparáveis deste produto para avaliar o preço com segurança.";
    }

    const capacityGb = product.category === "ssd" || product.category === "ram" ? spec(product, "Capacidade") : undefined;
    if (capacityGb) {
      const m = capacityGb.match(/(\d+)\s*(GB|TB)/i);
      if (m) {
        const gb = Number(m[1]) * (m[2].toUpperCase() === "TB" ? 1000 : 1);
        factors.push({ label: "Preço por GB", value: `R$ ${(offer.price / gb).toFixed(2).replace(".", ",")}` });
      }
    }
    factors.push({ label: "Vendedor", value: offer.seller ?? "Não informado" });
    factors.push({ label: "Marketplace", value: marketplaceName });

    if (history.length >= 2) {
      const min = Math.min(...history.map((h) => h.min));
      factors.push({ label: "Menor preço registrado", value: formatPrice(min) });
    }

    const opening: Record<Rating, string> = {
      excelente: `Esta oferta ${cond} parece uma excelente oportunidade considerando ${specHighlight(product)}.`,
      bom: `Esta oferta ${cond} apresenta um bom custo-benefício considerando ${specHighlight(product)}.`,
      normal: `Esta oferta ${cond} está em linha com as demais para ${specHighlight(product)}.`,
      elevado: `Esta oferta ${cond} está mais cara que as demais para ${specHighlight(product)}.`,
      insuficiente: `Ainda não há informações suficientes para classificar esta oferta ${cond}.`,
    };

    const historyText =
      history.length >= 2
        ? `Há ${history.length} registros de preço salvos neste navegador.`
        : "O histórico de preços ainda é limitado, então a tendência não foi considerada.";

    const checks = [
      ...(CATEGORY_CHECKS[product.category] ?? []),
      ...(offer.condition === "usado"
        ? ["Peça fotos reais, nota fiscal e informações sobre garantia restante.", "Se possível, teste o produto antes de pagar."]
        : ["Confira a garantia e o prazo de entrega."]),
      "Verifique a reputação do vendedor, avaliações e tempo de cadastro no marketplace.",
    ];

    return {
      rating,
      label: RATING_LABEL[rating],
      summary: `${opening[rating]} ${comparison} ${historyText} A relação desempenho/preço não é estimada, pois esta versão não usa benchmarks.`,
      factors,
      checks,
      disclaimer:
        "Análise automatizada por regras locais. Ela não garante que um anúncio seja seguro nem substitui sua verificação.",
      engine: "regras-locais-v1",
    };
  },
};

export function getAnalyzer(): OfferAnalyzer {
  return rulesAnalyzer;
}
