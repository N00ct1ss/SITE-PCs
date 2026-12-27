import type { Offer } from "@/lib/types";

/**
 * Links externos seguros e parâmetros de afiliado.
 * Ofertas demonstrativas nunca geram link. Só URLs https de ofertas vindas de
 * integrações autorizadas são aceitas.
 */
const AFFILIATE_PARAMS: Record<string, { param: string; value: string | undefined }> = {
  "amazon-br": { param: "tag", value: process.env.NEXT_PUBLIC_AMAZON_ASSOCIATE_TAG },
};

export function outboundUrl(offer: Offer): string | null {
  if (offer.source === "demo" || !offer.url) return null;
  try {
    const url = new URL(offer.url);
    if (url.protocol !== "https:") return null;
    const affiliate = AFFILIATE_PARAMS[offer.marketplaceId];
    if (affiliate?.value) url.searchParams.set(affiliate.param, affiliate.value);
    return url.toString();
  } catch {
    return null;
  }
}

/** Atributos obrigatórios para links de anúncios externos. */
export const EXTERNAL_LINK_PROPS = { target: "_blank", rel: "noopener noreferrer nofollow sponsored" } as const;
