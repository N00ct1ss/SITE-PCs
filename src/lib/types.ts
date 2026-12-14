/**
 * Tipos de domínio do PC FINDER.
 * Produto e Oferta são entidades separadas: um produto possui várias ofertas
 * (lojas, marketplaces, novo/usado).
 */

export type CategoryId =
  | "gpu"
  | "cpu"
  | "ram"
  | "ssd"
  | "mon"
  | "nb"
  | "pc"
  | "cel"
  | "tab"
  | "con"
  | "per"
  | "tv"
  | "aud"
  | "out";

export type Condition = "novo" | "usado";
export type ConditionFilter = Condition | "qualquer";
export type Resolution = "hd" | "fhd" | "qhd" | "4k";
export type Availability = "disponivel" | "indisponivel";
/** "demo" = dado demonstrativo (preço ilustrativo); "integracao" = veio de uma fonte autorizada. */
export type DataSource = "demo" | "integracao";

/** Atributos estruturados usados pelo motor de busca (comparações numéricas). */
export interface ProductAttrs {
  sizeIn?: number;
  refreshHz?: number;
  resolution?: Resolution;
}

export type SpecEntry = [label: string, value: string];

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  model: string;
  category: CategoryId;
  specs: SpecEntry[];
  attrs: ProductAttrs;
  keywords: string[];
  createdAt: string;
  source: DataSource;
}

export interface Offer {
  id: string;
  productId: string;
  price: number;
  condition: Condition;
  marketplaceId: string;
  seller: string | null;
  url: string | null;
  updatedAt: string;
  availability: Availability;
  source: DataSource;
}

export interface Marketplace {
  id: string;
  name: string;
  demo: boolean;
}

export interface Catalog {
  products: Product[];
  offers: Offer[];
  marketplaces: Marketplace[];
}

export type SortKey = "relevancia" | "menor-preco" | "maior-preco" | "custo-beneficio";

export interface PriceAlert {
  id: string;
  productId: string;
  targetPrice: number;
  condition: ConditionFilter;
  createdAt: string;
}

export interface SavedComparison {
  id: string;
  productIds: string[];
  createdAt: string;
}

export interface PriceRecord {
  /** Data local (AAAA-MM-DD, fuso America/Sao_Paulo). */
  date: string;
  min: number;
  max: number;
  offers: number;
}

export interface UserPreferences {
  categories: CategoryId[];
  condition: ConditionFilter;
}
