import { describe, expect, it } from "vitest";
import { catalog } from "@/lib/catalog";
import { parseQuery } from "@/lib/search/parser";
import { search } from "@/lib/search/engine";

const ids = (q: string, extra = {}) => search(catalog, { q, ...extra }).results.map((r) => r.product.id);

describe("interpretação de linguagem natural", () => {
  it("entende o exemplo completo do briefing", () => {
    const p = parseQuery("Quero uma placa de vídeo para jogar em QHD, tenho R$ 2.000 e aceito produtos usados.");
    expect(p.categories).toEqual(["gpu"]);
    expect(p.priceMax).toBe(2000);
    expect(p.condition).toBe("qualquer");
    expect(p.usage).toBe("jogos");
    expect(p.specs.resolution).toBe("qhd");
    expect(p.textTokens).toEqual([]);
  });

  it("extrai faixa de preço, marca e capacidade", () => {
    const p = parseQuery("Celular Samsung 256GB até R$ 1.500");
    expect(p.categories).toEqual(["cel"]);
    expect(p.brands).toEqual(["Samsung"]);
    expect(p.modelTokens).toEqual(["256gb"]);
    expect(p.priceMax).toBe(1500);
  });

  it("não confunde número de modelo com preço", () => {
    const p = parseQuery("RTX 4070");
    expect(p.priceMax).toBeNull();
    expect(p.modelTokens).toEqual(["4070"]);
    expect(p.impliedCategories).toEqual(["gpu"]);
  });

  it("entende polegadas, Hz e resolução", () => {
    const p = parseQuery("Monitor QHD 27 polegadas 180Hz");
    expect(p.specs).toEqual({ resolution: "qhd", sizeIn: 27, refreshHz: 180 });
  });

  it("entende entre X e Y e 'mil'", () => {
    const p = parseQuery("notebook entre 2 mil e 3.500 reais");
    expect(p.priceMin).toBe(2000);
    expect(p.priceMax).toBe(3500);
  });

  it("corrige pequenos erros de digitação", () => {
    const p = parseQuery("celuar samsumg");
    expect(p.categories).toEqual(["cel"]);
    expect(p.brands).toEqual(["Samsung"]);
  });
});

describe("motor de busca", () => {
  it("RTX 4070 até R$ 2.000 → sem oferta no orçamento, mostra a mais próxima e sugere alerta", () => {
    const r = search(catalog, { q: "RTX 4070 até R$ 2.000" });
    expect(r.results[0].product.id).toBe("geforce-rtx-4070-12gb");
    expect(r.notes[0]).toMatch(/Nenhuma oferta até/);
    expect(r.alertSuggestion).toMatchObject({ productId: "geforce-rtx-4070-12gb", targetPrice: 2000 });
  });

  it("Monitor QHD 27 polegadas 180Hz → só monitores QHD de 27 pol com 180Hz ou mais", () => {
    expect(ids("Monitor QHD 27 polegadas 180Hz")).toEqual(["monitor-lg-ultragear-27gs75q", "monitor-alienware-aw2723df"]);
    expect(ids("Monitor QHD 27 polegadas 180Hz")).not.toContain("monitor-aoc-24g2");
  });

  it("Celular Samsung 256GB até R$ 1.500 → Galaxy A55 usado", () => {
    const r = search(catalog, { q: "Celular Samsung 256GB até R$ 1.500" });
    expect(r.results.map((x) => x.product.id)).toEqual(["samsung-galaxy-a55-256gb"]);
    expect(r.results[0].best.condition).toBe("usado");
  });

  it("Notebook gamer com RTX 4060 → Acer Nitro", () => {
    expect(ids("Notebook gamer com RTX 4060")).toEqual(["notebook-acer-nitro-5-rtx-4060"]);
  });

  it("Placa de vídeo usada até R$ 1.000 → GTX 1660 Super usada", () => {
    const r = search(catalog, { q: "Placa de vídeo usada até R$ 1.000" });
    expect(r.results.map((x) => x.product.id)).toEqual(["geforce-gtx-1660-super-6gb"]);
    expect(r.results[0].offers.every((o) => o.condition === "usado" && o.price <= 1000)).toBe(true);
  });

  it("TV 55 polegadas 4K → Samsung 55 primeiro", () => {
    expect(ids("TV 55 polegadas 4K")[0]).toBe("smart-tv-samsung-55-4k");
  });

  it("aceito usados inclui ofertas novas e usadas dentro do orçamento", () => {
    const r = search(catalog, { q: "placa de vídeo para jogar em QHD, tenho R$ 2.000 e aceito usados" });
    expect(r.results.length).toBeGreaterThan(2);
    expect(r.results.every((x) => x.product.category === "gpu" && x.best.price <= 2000)).toBe(true);
    expect(r.results.some((x) => x.offers.some((o) => o.condition === "novo"))).toBe(true);
  });

  it("tolera variações no nome do modelo", () => {
    expect(ids("rtx4060ti")[0]).toBe("geforce-rtx-4060-ti-8gb");
    expect(ids("ryzem 7 7800x3d")).toEqual(["ryzen-7-7800x3d"]);
    expect(ids("i5-12400f")).toEqual(["core-i5-12400f"]);
  });

  it("RTX 4060 prioriza o modelo exato sobre a versão Ti", () => {
    expect(ids("rtx 4060").slice(0, 2)).toEqual(["geforce-rtx-4060-8gb", "geforce-rtx-4060-ti-8gb"]);
  });

  it("filtros estruturados e ordenação funcionam", () => {
    const r = search(catalog, { q: "", cat: "gpu", cond: "novo", sort: "menor-preco" });
    const prices = r.results.map((x) => x.best.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(r.results.every((x) => x.best.condition === "novo")).toBe(true);
    const desc = search(catalog, { q: "", sort: "maior-preco" }).results.map((x) => x.best.price);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const brand = search(catalog, { q: "", brand: "AMD" }).results;
    expect(brand.every((x) => x.product.brand === "AMD")).toBe(true);
    const market = search(catalog, { q: "", market: "loja-a" }).results;
    expect(market.every((x) => x.offers.every((o) => o.marketplaceId === "loja-a"))).toBe(true);
    const range = search(catalog, { q: "", min: 500, max: 800 }).results;
    expect(range.every((x) => x.offers.every((o) => o.price >= 500 && o.price <= 800))).toBe(true);
  });

  it("consulta sem resultado retorna lista vazia", () => {
    expect(ids("geladeira frost free")).toEqual([]);
  });
});
