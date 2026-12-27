import { describe, expect, it } from "vitest";
import { rateOffer, rulesAnalyzer } from "@/lib/analysis";
import { catalog, getOffers, getProduct } from "@/lib/catalog";
import { findDuplicates, matchProduct } from "@/lib/catalog/dedupe";
import { CATEGORY_LABEL } from "@/lib/categories";
import { safeNext } from "@/lib/routes";
import type { Offer } from "@/lib/types";
import { filtersFromParams, parsePrice, validateEmail, validatePassword } from "@/lib/validation";

describe("base demonstrativa", () => {
  it("tem pelo menos 25 produtos, todos com dados consistentes", () => {
    expect(catalog.products.length).toBeGreaterThanOrEqual(25);
    for (const p of catalog.products) {
      expect(p.source).toBe("demo");
      expect(CATEGORY_LABEL[p.category]).toBeTruthy();
      expect(p.specs.length).toBeGreaterThan(0);
      expect(getOffers(p.id).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("ofertas demonstrativas nunca têm link e sempre apontam para um produto existente", () => {
    for (const o of catalog.offers) {
      expect(o.url).toBeNull();
      expect(o.source).toBe("demo");
      expect(getProduct(o.productId)).toBeDefined();
      expect(o.price).toBeGreaterThan(0);
    }
    expect(new Set(catalog.offers.map((o) => o.id)).size).toBe(catalog.offers.length);
  });

  it("não há produtos duplicados", () => {
    expect(findDuplicates(catalog.products)).toEqual([]);
    expect(new Set(catalog.products.map((p) => p.slug)).size).toBe(catalog.products.length);
  });
});

describe("identificação de modelos iguais", () => {
  it("vincula anúncios ao produto certo sem confundir variantes", () => {
    expect(matchProduct("Placa de Vídeo Galax GeForce RTX 4060 1-Click OC 8GB GDDR6", catalog.products)?.product.id).toBe("geforce-rtx-4060-8gb");
    expect(matchProduct("Placa de Video ASUS Dual GeForce RTX 4060 Ti 8GB", catalog.products)?.product.id).toBe("geforce-rtx-4060-ti-8gb");
    expect(matchProduct("Monitor Gamer LG UltraGear 27GS75Q-B 27 QHD 180Hz", catalog.products)?.product.id).toBe("monitor-lg-ultragear-27gs75q");
    expect(matchProduct("Xbox Series X 1TB", catalog.products)).toBeNull();
    expect(matchProduct("Geladeira Frost Free 400L", catalog.products)).toBeNull();
  });
});

describe("análise de ofertas", () => {
  const product = getProduct("monitor-lg-ultragear-27gs75q")!;
  const offers = getOffers(product.id);

  it("classifica a melhor oferta nova e cita as especificações", async () => {
    const best = offers.find((o) => o.condition === "novo")!;
    const r = await rulesAnalyzer.analyze({ product, offer: best, allOffers: offers, marketplaceName: "Loja B", history: [] });
    expect(r.rating).toBe("bom");
    expect(r.summary).toContain("QHD");
    expect(r.summary).toContain("180Hz");
    expect(r.disclaimer).toMatch(/não garante/);
  });

  it("não classifica como excelente sem ofertas suficientes", () => {
    const base: Offer = { ...offers[0], condition: "novo" };
    const cheap: Offer = { ...base, id: "x", price: 100 };
    const other: Offer = { ...base, id: "y", price: 1000 };
    expect(rateOffer(cheap, [cheap, other]).rating).not.toBe("excelente");
    expect(rateOffer(cheap, [cheap]).rating).toBe("insuficiente");
  });

  it("oferta usada nunca é 'excelente'", () => {
    for (const p of catalog.products) {
      const all = getOffers(p.id);
      for (const o of all.filter((x) => x.condition === "usado")) expect(rateOffer(o, all).rating).not.toBe("excelente");
    }
  });
});

describe("validação e segurança", () => {
  it("valida preço, e-mail e senha", () => {
    expect(parsePrice("2.000")).toBe(2000);
    expect(parsePrice("R$ 1.500,90")).toBe(1501);
    expect(parsePrice("-5")).toBe(5);
    expect(parsePrice("abc")).toBeNull();
    expect(validateEmail("a@b.co")).toBeNull();
    expect(validateEmail("invalido")).not.toBeNull();
    expect(validatePassword("12345678")).not.toBeNull();
    expect(validatePassword("senha123")).toBeNull();
  });

  it("ignora parâmetros fora da lista branca", () => {
    const f = filtersFromParams(new URLSearchParams("q=<script>&cat=xyz&marca=Hacker&ordem=drop&cond=talvez"), ["AMD"], ["loja-a"]);
    expect(f).toMatchObject({ cat: null, brand: null, sort: "relevancia", cond: null });
    expect(f.q).toBe("<script>");
  });

  it("bloqueia redirecionamento externo", () => {
    expect(safeNext("//evil.com")).toBe("/perfil");
    expect(safeNext("https://evil.com")).toBe("/perfil");
    expect(safeNext("/comparar")).toBe("/comparar");
  });
});
