/**
 * Testes das integrações reais com respostas simuladas no formato documentado de cada API.
 * Os dados abaixo são fixtures de teste: não aparecem no aplicativo.
 */
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { beforeEach, describe, expect, it } from "vitest";
import { adapter as amazon, mapAmazonItem } from "@/lib/integrations/adapters/amazon";
import { adapter as awin, parseCsv, rowsFromCsv } from "@/lib/integrations/adapters/awin";
import { adapter as ml } from "@/lib/integrations/adapters/mercadolivre";
import { adapter as shopee, shopeeAuthorization } from "@/lib/integrations/adapters/shopee";
import { IntegrationError, type RawOffer, type SearchContext } from "@/lib/integrations/types";
import { aggregate, dedupe } from "@/lib/live/aggregate";
import { flagsFor, modelIdentity } from "@/lib/live/normalize";
import { clearLiveCache, liveSearch } from "@/lib/live/service";
import { parseQuery } from "@/lib/search/parser";

type Call = { url: string; init: RequestInit };
const NOW = new Date("2026-12-14T18:00:00Z");

function fakeFetch(handler: (url: string, init: RequestInit) => { status?: number; json?: unknown; body?: BodyInit }) {
  const calls: Call[] = [];
  const fn = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init });
    const r = handler(url, init);
    const body = r.body ?? (r.json !== undefined ? JSON.stringify(r.json) : "");
    return new Response(body, { status: r.status ?? 200 });
  }) as typeof fetch;
  return { fn, calls };
}

const ctx = (f: typeof fetch, limit = 20): SearchContext => ({ fetch: f, now: () => NOW, limit });

const offer = (p: Partial<RawOffer> & { title: string; price: number }): RawOffer => ({
  source: "mercado-livre",
  externalId: p.title + p.price,
  currency: "BRL",
  condition: "novo",
  url: `https://exemplo.test/${encodeURIComponent(p.title)}/${p.price}`,
  seller: "Loja X",
  marketplace: "Mercado Livre",
  brand: null,
  availability: "disponivel",
  freeShipping: true,
  shippingCost: 0,
  imageUrl: null,
  fetchedAt: NOW.toISOString(),
  sourceUpdatedAt: null,
  ...p,
});

describe("Mercado Livre", () => {
  const env = { MERCADOLIVRE_CLIENT_ID: "123", MERCADOLIVRE_CLIENT_SECRET: "segredo" };

  it("gera token por client_credentials, busca e normaliza os anúncios", async () => {
    const { fn, calls } = fakeFetch((url) => {
      if (url.endsWith("/oauth/token")) return { json: { access_token: "APP_USR-teste", expires_in: 21600 } };
      return {
        json: {
          results: [
            {
              id: "MLB1",
              title: "Placa De Vídeo Rtx 4070 Super 12gb Asus Dual",
              price: 3899.9,
              currency_id: "BRL",
              condition: "new",
              permalink: "https://produto.mercadolivre.com.br/MLB-1",
              available_quantity: 3,
              official_store_name: "ASUS Loja Oficial",
              shipping: { free_shipping: true },
              attributes: [{ id: "BRAND", value_name: "ASUS" }],
            },
            { id: "MLB2", title: "Rtx 3080 Ti Usada", price: 2500, currency_id: "BRL", condition: "used", permalink: "https://produto.mercadolivre.com.br/MLB-2", seller: { id: 1, nickname: "VENDEDOR123" } },
            { id: "MLB3", title: "Sem preço", price: null, permalink: "https://produto.mercadolivre.com.br/MLB-3" },
          ],
        },
      };
    });
    const offers = await ml.searchOffers("rtx 4070 super", env, ctx(fn));
    expect(calls[0].url).toMatch(/\/oauth\/token$/);
    expect(String(calls[0].init.body)).toContain("grant_type=client_credentials");
    expect(calls[1].url).toContain("/sites/MLB/search?q=rtx%204070%20super");
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe("Bearer APP_USR-teste");
    expect(offers).toHaveLength(2);
    expect(offers[0]).toMatchObject({ price: 3899.9, condition: "novo", seller: "ASUS Loja Oficial", brand: "ASUS", freeShipping: true, availability: "disponivel" });
    expect(offers[1]).toMatchObject({ condition: "usado", seller: "VENDEDOR123", availability: "nao_informada", freeShipping: null });
    // Token reaproveitado na segunda busca.
    await ml.searchOffers("rtx 4070 super", env, ctx(fn));
    expect(calls.filter((c) => c.url.endsWith("/oauth/token"))).toHaveLength(1);
  });

  it("explica o bloqueio 403 do endpoint de busca", async () => {
    const { fn } = fakeFetch((url) => (url.endsWith("/oauth/token") ? { json: { access_token: "t2", expires_in: 100 } } : { status: 403, json: { message: "forbidden", error: "forbidden", status: 403 } }));
    const err = await ml.searchOffers("iphone", { MERCADOLIVRE_ACCESS_TOKEN: "APP_USR-x" }, ctx(fn)).catch((e) => e);
    expect(err).toBeInstanceOf(IntegrationError);
    expect(err.kind).toBe("acesso_negado");
    expect(err.message).toMatch(/certificados/);
  });

  it("sem credenciais fica 'não configurada'", () => {
    expect(ml.status({})).toBe("nao_configurada");
    expect(ml.status({ MERCADOLIVRE_ACCESS_TOKEN: "x" })).toBe("ativa");
    expect(ml.status({ MERCADOLIVRE_CLIENT_ID: "x" })).toBe("nao_configurada");
  });
});

describe("Shopee", () => {
  const env = { SHOPEE_AFFILIATE_APP_ID: "18300000", SHOPEE_AFFILIATE_SECRET: "SEGREDO" };

  it("assina a requisição no formato da Affiliate Open API", async () => {
    const { fn, calls } = fakeFetch(() => ({
      json: {
        data: {
          productOfferV2: {
            nodes: [
              { itemId: 22, productName: "Monitor Gamer LG UltraGear 27GS75Q 27\" QHD 180Hz", price: "1549.90", shopName: "LG Oficial", offerLink: "https://s.shopee.com.br/abc", productLink: "https://shopee.com.br/x" },
              { itemId: 23, productName: "Item sem link", price: "10" },
            ],
          },
        },
      },
    }));
    const offers = await shopee.searchOffers("monitor qhd 27 polegadas 180hz", env, ctx(fn));
    const { init } = calls[0];
    const body = String(init.body);
    const ts = Math.floor(NOW.getTime() / 1000);
    const expected = createHash("sha256").update(`18300000${ts}${body}SEGREDO`).digest("hex");
    expect((init.headers as Record<string, string>).Authorization).toBe(`SHA256 Credential=18300000, Timestamp=${ts}, Signature=${expected}`);
    expect(shopeeAuthorization("1", "s", 2, "{}")).toMatch(/^SHA256 Credential=1, Timestamp=2, Signature=[0-9a-f]{64}$/);
    expect(JSON.parse(body).query).toContain('productOfferV2(keyword: "monitor qhd 27 polegadas 180hz"');
    expect(offers).toEqual([expect.objectContaining({ price: 1549.9, seller: "LG Oficial", url: "https://s.shopee.com.br/abc", condition: "nao_informado" })]);
  });

  it("traduz erros da API", async () => {
    const limit = fakeFetch(() => ({ json: { errors: [{ message: "rate limit", extensions: { code: 10030 } }] } }));
    await expect(shopee.searchOffers("x", env, ctx(limit.fn))).rejects.toMatchObject({ kind: "limite_de_requisicoes" });
    const auth = fakeFetch(() => ({ json: { errors: [{ message: "Invalid Signature", extensions: { code: 10020 } }] } }));
    await expect(shopee.searchOffers("x", env, ctx(auth.fn))).rejects.toMatchObject({ kind: "credenciais_invalidas" });
  });
});

describe("Amazon Creators API", () => {
  it("credencial v3.1: token pelo Login with Amazon e busca em www.amazon.com.br", async () => {
    const env = { AMAZON_CREATORS_CREDENTIAL_ID: "amzn1.application-oa2-client.x", AMAZON_CREATORS_CREDENTIAL_SECRET: "s", AMAZON_PARTNER_TAG: "pcfinder-20" };
    const { fn, calls } = fakeFetch((url) =>
      url.includes("auth/o2/token")
        ? { json: { access_token: "Atc|token", expires_in: 3600 } }
        : {
            json: {
              searchResult: {
                items: [
                  {
                    asin: "B0TESTE01",
                    detailPageURL: "https://www.amazon.com.br/dp/B0TESTE01?tag=pcfinder-20",
                    itemInfo: { title: { displayValue: "Processador AMD Ryzen 7 9800X3D" }, byLineInfo: { brand: { displayValue: "AMD" } } },
                    offersV2: { listings: [{ price: { money: { amount: 3299.99, currency: "BRL" } }, availability: { type: "IN_STOCK" }, condition: { value: "New" }, merchantInfo: { name: "Amazon.com.br" } }] },
                  },
                ],
              },
            },
          },
    );
    const offers = await amazon.searchOffers("ryzen 7 9800x3d", env, ctx(fn));
    expect(calls[0].url).toBe("https://api.amazon.com/auth/o2/token");
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ grant_type: "client_credentials", scope: "creatorsapi::default" });
    expect(calls[1].url).toBe("https://creatorsapi.amazon/catalog/v1/searchItems");
    const headers = calls[1].init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer Atc|token");
    expect(headers["x-marketplace"]).toBe("www.amazon.com.br");
    expect(JSON.parse(String(calls[1].init.body))).toMatchObject({ partnerTag: "pcfinder-20", marketplace: "www.amazon.com.br" });
    expect(offers[0]).toMatchObject({ price: 3299.99, condition: "novo", seller: "Amazon.com.br", brand: "AMD", availability: "disponivel" });
  });

  it("credencial v2.1 usa Cognito e cabeçalho com Version; aceita resposta em PascalCase", async () => {
    const env = { AMAZON_CREATORS_CREDENTIAL_ID: "cog", AMAZON_CREATORS_CREDENTIAL_SECRET: "s2", AMAZON_PARTNER_TAG: "t-20", AMAZON_CREATORS_VERSION: "2.1" };
    const { fn, calls } = fakeFetch((url) =>
      url.includes("amazoncognito") ? { json: { access_token: "cog-token", expires_in: 3600 } } : { json: { SearchResult: { Items: [] } } },
    );
    await amazon.searchOffers("monitor", env, ctx(fn));
    expect((calls[0].init.headers as Record<string, string>).Authorization).toMatch(/^Basic /);
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe("Bearer cog-token, Version 2.1");
    const pascal = mapAmazonItem(
      { ASIN: "B1", DetailPageURL: "https://www.amazon.com.br/dp/B1", ItemInfo: { Title: { DisplayValue: "TV 55" } }, OffersV2: { Listings: [{ Price: { Money: { Amount: 2000, Currency: "BRL" } }, Condition: { Value: "Used" } }] } },
      NOW.toISOString(),
    );
    expect(pascal[0]).toMatchObject({ price: 2000, condition: "usado" });
  });
});

describe("Awin (feeds)", () => {
  const csv = [
    "aw_product_id,product_name,search_price,aw_deep_link,merchant_name,brand_name,condition,in_stock,delivery_cost,currency,last_updated",
    '1,"Placa de Vídeo Gigabyte RTX 4070 SUPER WINDFORCE OC, 12GB",3799.90,https://www.awin1.com/pclick.php?p=1,KaBuM!,Gigabyte,new,1,0,BRL,2026-12-14 10:00:00',
    '2,"Monitor Gamer AOC 27"" QHD 180Hz",1299.00,https://www.awin1.com/pclick.php?p=2,KaBuM!,AOC,new,0,29.90,BRL,2026-12-14 10:00:00',
    "3,Produto em dólar,10,https://www.awin1.com/pclick.php?p=3,Loja,X,new,1,0,USD,",
  ].join("\n");

  it("lê CSV com aspas, vírgulas e aspas escapadas", () => {
    expect(parseCsv('a,"b,c","d ""e"""\n1,2,3')).toEqual([
      ["a", "b,c", 'd "e"'],
      ["1", "2", "3"],
    ]);
    const rows = rowsFromCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ title: 'Monitor Gamer AOC 27" QHD 180Hz', availability: "indisponivel", shippingCost: 29.9 });
  });

  it("baixa o feed (gzip) uma vez e busca no índice", async () => {
    const { fn, calls } = fakeFetch(() => ({ body: gzipSync(csv) }));
    const env = { AWIN_FEED_URLS: "https://productdata.awin.com/datafeed/teste.csv.gz" };
    const a = await awin.searchOffers("placa de video rtx 4070 super", env, ctx(fn));
    const b = await awin.searchOffers("monitor qhd 27", env, ctx(fn));
    expect(calls).toHaveLength(1);
    expect(a).toEqual([expect.objectContaining({ marketplace: "KaBuM!", price: 3799.9, freeShipping: true, condition: "novo" })]);
    expect(b[0]).toMatchObject({ availability: "indisponivel", freeShipping: false, shippingCost: 29.9 });
  });
});

describe("normalização e comparação de anúncios", () => {
  it("agrupa o mesmo modelo de lojas diferentes e separa variantes", () => {
    expect(modelIdentity("Placa de Vídeo ASUS TUF RTX 4070 Super 12GB", "ASUS")?.key).toBe("gpu:rtx 4070 super 12gb");
    expect(modelIdentity("MSI GeForce RTX4070 SUPER Ventus 2X 12GB OC", null)?.key).toBe("gpu:rtx 4070 super 12gb");
    expect(modelIdentity("RTX 4070 Ti Super 16GB", null)?.key).toBe("gpu:rtx 4070 ti super 16gb");
    expect(modelIdentity("Notebook Gamer Acer Nitro RTX 4060", "Acer")?.key ?? "").not.toMatch(/^gpu:/);
    expect(modelIdentity("Processador AMD Ryzen 7 9800X3D AM5", "AMD")?.key).toBe("cpu:ryzen 7 9800x3d");
  });

  it("detecta acessórios e anúncios com defeito", () => {
    const q = new Set(["rtx", "3080", "ti"]);
    expect(flagsFor("Cooler Fan Para Placa De Video Rtx 3080 Ti", q, ["3080"]).accessory).toBe(true);
    expect(flagsFor("Suporte Placa de Vídeo RTX 3080 Ti", q, ["3080"]).accessory).toBe(true);
    expect(flagsFor("Placa De Vídeo Rtx 3080 Ti 12gb Gigabyte", q, ["3080"]).accessory).toBe(false);
    expect(flagsFor("Rtx 3080 Ti Com Defeito Para Retirada De Peças", q, ["3080"]).defect).toBe(true);
  });

  it("remove duplicados", () => {
    const a = offer({ title: "RTX 4070 Super", price: 3000 });
    const b = { ...a, externalId: "outro" };
    const c = offer({ title: "RTX 4070 Super", price: 3000, url: "https://exemplo.test/outro" });
    expect(dedupe([a, b, c]).duplicates).toBe(2);
  });

  const raw: RawOffer[] = [
    offer({ title: "Placa de Vídeo ASUS Dual RTX 4070 Super 12GB", price: 3899, marketplace: "Mercado Livre" }),
    offer({ title: "MSI GeForce RTX 4070 SUPER Ventus 2X 12GB", price: 3699, source: "awin", marketplace: "KaBuM!" }),
    offer({ title: "Gigabyte RTX 4070 Super Windforce 12GB", price: 2899, condition: "usado" }),
    offer({ title: "Placa de Vídeo RTX 4070 Ti Super 16GB Galax", price: 5200 }),
    offer({ title: "Suporte Para Placa De Vídeo RTX 4070 Super", price: 59 }),
    offer({ title: "Notebook Gamer Acer RTX 4070 Super", price: 9999 }),
    offer({ title: "Placa de Vídeo RTX 4070 12GB", price: 3100 }),
  ];

  it("RTX 4070 Super até R$ 3.000: filtra relevância, acessórios, preço e agrupa", () => {
    const parsed = parseQuery("placa de vídeo RTX 4070 Super até R$ 3.000");
    const r = aggregate(raw, parsed, {});
    expect(r.groups.map((g) => g.key)).toEqual(["gpu:rtx 4070 super 12gb"]);
    expect(r.groups[0].offers.map((o) => o.price)).toEqual([2899]);
    expect(r.hidden.accessories).toBe(1);
    const all = aggregate(raw, parseQuery("placa de vídeo rtx 4070 super"), {});
    const superGroup = all.groups.find((g) => g.key === "gpu:rtx 4070 super 12gb")!;
    expect(superGroup.offers).toHaveLength(3);
    expect(superGroup.sources.sort()).toEqual(["KaBuM!", "Mercado Livre"]);
    expect(all.groups.some((g) => g.name.toLowerCase().includes("notebook"))).toBe(false);
  });

  it("orçamento sem anúncios mostra o mais próximo com aviso", () => {
    const r = aggregate(raw, parseQuery("rtx 4070 ti super até R$ 3.000"), {});
    expect(r.groups[0].best.price).toBe(5200);
    expect(r.notes[0]).toMatch(/Nenhum anúncio encontrado até R\$\s3\.000/);
  });

  it("filtros de condição, marca e especificações", () => {
    const usados = aggregate(raw, parseQuery("placa de vídeo usada"), {});
    expect(usados.groups.flatMap((g) => g.offers).every((o) => o.condition === "usado")).toBe(true);
    const marca = aggregate(raw, parseQuery("rtx 4070 super"), { brand: "MSI" });
    expect(marca.groups.flatMap((g) => g.offers).map((o) => o.price)).toEqual([3699]);
    const monitores = [
      offer({ title: "Monitor Gamer LG UltraGear 27GS75Q 27\" QHD 180Hz", price: 1599, brand: "LG" }),
      offer({ title: "Monitor AOC 27\" QHD 144Hz", price: 1199, brand: "AOC" }),
      offer({ title: "Monitor Samsung Odyssey G5 27 polegadas QHD 165Hz", price: 1399 }),
    ];
    const m = aggregate(monitores, parseQuery("Monitor QHD 27 polegadas 180Hz"), {});
    expect(m.groups.flatMap((g) => g.offers).map((o) => o.price)).toEqual([1599]);
    expect(m.hidden.specs).toBe(2);
    const ui = aggregate(monitores, parseQuery("monitor"), { specs: { refreshHz: 160 } });
    expect(ui.groups.flatMap((g) => g.offers).map((o) => o.price).sort()).toEqual([1399, 1599]);
  });

  it("condição não informada é ocultada quando há filtro de condição", () => {
    const r = aggregate([offer({ title: "RTX 3060 12GB", price: 1500, condition: "nao_informado" })], parseQuery("rtx 3060 nova"), {});
    expect(r.groups).toHaveLength(0);
    expect(r.hidden.unknownCondition).toBe(1);
  });
});

describe("serviço de busca ao vivo", () => {
  beforeEach(() => clearLiveCache());

  it("sem credenciais: nenhuma fonte consultada e status claro", async () => {
    const { fn, calls } = fakeFetch(() => ({ json: {} }));
    const r = await liveSearch("rtx 4070", {}, {}, { fetch: fn, now: () => NOW });
    expect(calls).toHaveLength(0);
    expect(r.activeSources).toBe(0);
    expect(r.sources.find((s) => s.id === "mercado-livre")?.state).toBe("nao_configurada");
    expect(r.sources.find((s) => s.id === "olx")?.state).toBe("aguardando_parceria");
  });

  it("consulta as fontes ativas, reporta erros por fonte e usa cache", async () => {
    const env = { MERCADOLIVRE_ACCESS_TOKEN: "x", SHOPEE_AFFILIATE_APP_ID: "1", SHOPEE_AFFILIATE_SECRET: "s" };
    const { fn, calls } = fakeFetch((url) =>
      url.includes("mercadolibre")
        ? { status: 403, json: { message: "forbidden" } }
        : { json: { data: { productOfferV2: { nodes: [{ itemId: 1, productName: "Placa de Vídeo RTX 3080 Ti 12GB", price: "4299.00", shopName: "Loja", offerLink: "https://s.shopee.com.br/1" }] } } } },
    );
    const r = await liveSearch("RTX 3080 Ti", {}, env, { fetch: fn, now: () => NOW });
    expect(r.sources.find((s) => s.id === "mercado-livre")?.state).toBe("acesso_negado");
    expect(r.sources.find((s) => s.id === "shopee")).toMatchObject({ state: "ok", count: 1 });
    expect(r.groups[0]).toMatchObject({ key: "gpu:rtx 3080 ti 12gb" });
    expect(r.groups[0].best.fetchedAt).toBe(NOW.toISOString());
    const before = calls.length;
    const again = await liveSearch("RTX 3080 Ti", {}, env, { fetch: fn, now: () => NOW });
    expect(calls.length).toBe(before + 1); // Shopee veio do cache; o ML (erro) foi consultado de novo.
    expect(again.sources.find((s) => s.id === "shopee")?.cached).toBe(true);
  });
});

describe("Lomadee", () => {
  beforeEach(() => clearLiveCache());

  it("busca produtos, resolve o nome da loja e gera deep link de afiliado", async () => {
    const { adapter: lomadee, mapLomadeeProduct, lomadeePrice } = await import("@/lib/integrations/adapters/lomadee");
    const { fn, calls } = fakeFetch((url) =>
      url.includes("/affiliate/brands")
        ? { json: { data: [{ id: "org-kabum", name: "KaBuM!" }], pagination: { totalPages: 1 } } }
        : {
            json: {
              data: [
                {
                  id: "p1",
                  organizationId: "org-kabum",
                  name: "Placa de Vídeo Gigabyte RTX 4070 SUPER WINDFORCE OC 12GB",
                  url: "https://www.kabum.com.br/produto/123",
                  available: true,
                  options: [{ available: true, images: [{ url: "http://img.kabum.com.br/1.jpg" }], pricing: [{ price: 3699.9, listPrice: 4299.9 }] }],
                },
                { id: "p2", organizationId: "org-x", name: "Sem preço", url: "https://loja.test/x", options: [{ pricing: [{ price: null }] }] },
              ],
            },
          },
    );
    const env = { LOMADEE_API_KEY: "chave", LOMADEE_CHANNEL_ID: "canal1" };
    const offers = await lomadee.searchOffers("rtx 4070 super", env, ctx(fn));
    const productCall = calls.find((c) => c.url.includes("/affiliate/products"))!;
    expect(productCall.url).toContain("search=rtx+4070+super");
    expect((productCall.init.headers as Record<string, string>)["x-api-key"]).toBe("chave");
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ marketplace: "KaBuM!", price: 3699.9, availability: "disponivel", imageUrl: "https://img.kabum.com.br/1.jpg" });
    expect(offers[0].url).toBe("https://lmdee.link/deep/canal1?mdasc=pcfinder&url=https%3A%2F%2Fwww.kabum.com.br%2Fproduto%2F123");
    expect(lomadeePrice(369990, "centavos")).toBe(3699.9);
    const semCanal = mapLomadeeProduct({ id: "a", name: "x", url: "https://loja.test/a", pricing: [{ price: 10 }] }, {}, new Map(), NOW.toISOString());
    expect(semCanal).toMatchObject({ url: "https://loja.test/a", marketplace: "Loja parceira Lomadee", availability: "nao_informada" });
  });
});

describe("descoberta na web (Brave Search)", () => {
  it("mantém só lojas permitidas e marca o preço como indexado", async () => {
    const { mapBraveResults, searchWeb } = await import("@/lib/live/web-discovery");
    const body = {
      web: {
        results: [
          { title: "Placa de Vídeo <strong>RTX 4070 Super</strong> ASUS | KaBuM!", url: "https://www.kabum.com.br/produto/555", page_age: "2026-12-20T10:00:00", product: { offers: [{ price: "3899.90", priceCurrency: "BRL" }] } },
          { title: "Fórum: vale a pena a RTX 4070 Super?", url: "https://forum.exemplo.com/t/1" },
          { title: "RTX 4070 Super em dólar", url: "https://www.amazon.com.br/dp/X", product: { offers: [{ price: "599", priceCurrency: "USD" }] } },
        ],
      },
    };
    const r = mapBraveResults(body, {}, NOW.toISOString());
    expect(r.map((x) => x.store)).toEqual(["KaBuM!", "Amazon Brasil"]);
    expect(r[0]).toMatchObject({ title: "Placa de Vídeo RTX 4070 Super ASUS | KaBuM!", indexedPrice: 3899.9, pageAge: "2026-12-20T10:00:00" });
    expect(r[1].indexedPrice).toBeNull();
    const { fn, calls } = fakeFetch(() => ({ json: body }));
    await searchWeb("rtx 4070 super", { BRAVE_SEARCH_API_KEY: "k" }, ctx(fn));
    expect((calls[0].init.headers as Record<string, string>)["X-Subscription-Token"]).toBe("k");
    expect(decodeURIComponent(calls[0].url.replace(/\+/g, " "))).toContain("site:kabum.com.br OR site:terabyteshop.com.br");
    expect(calls[0].url).toContain("country=BR");
  });
});

describe("resultados progressivos", () => {
  beforeEach(() => clearLiveCache());

  it("emite um retrato a cada fonte e separa a web da comparação de preços", async () => {
    const { liveSearchStream } = await import("@/lib/live/service");
    const env = { SHOPEE_AFFILIATE_APP_ID: "1", SHOPEE_AFFILIATE_SECRET: "s", BRAVE_SEARCH_API_KEY: "k" };
    const { fn } = fakeFetch((url) =>
      url.includes("brave")
        ? { json: { web: { results: [{ title: "RTX 3080 Ti Zotac | Pichau", url: "https://www.pichau.com.br/rtx-3080-ti", product: { offers: [{ price: "100", priceCurrency: "BRL" }] } }] } } }
        : { json: { data: { productOfferV2: { nodes: [{ itemId: 1, productName: "Placa de Vídeo RTX 3080 Ti 12GB", price: "4299.00", shopName: "Loja", offerLink: "https://s.shopee.com.br/1" }] } } } },
    );
    const snaps: { pending: string[]; groups: number; done: boolean }[] = [];
    const final = await liveSearchStream("RTX 3080 Ti", {}, env, (s) => snaps.push({ pending: s.pending, groups: s.groups.length, done: s.done }), { fetch: fn, now: () => NOW });
    expect(snaps[0]).toMatchObject({ done: false });
    expect(snaps[0].pending.sort()).toEqual(["brave-search", "shopee"]);
    expect(snaps.at(-1)).toMatchObject({ done: true, pending: [] });
    expect(snaps).toHaveLength(3);
    expect(final.web[0]).toMatchObject({ store: "Pichau", indexedPrice: 100 });
    // O preço indexado (R$ 100) não vira "melhor oferta": só ofertas das APIs entram na comparação.
    expect(final.groups.flatMap((g) => g.offers).map((o) => o.price)).toEqual([4299]);
    expect(final.bestOfferId).toBe("shopee:1");
  });

  it("filtro de categoria da interface vale para os anúncios reais", () => {
    const r = aggregate(
      [offer({ title: "Monitor Gamer LG 27 QHD", price: 1500 }), offer({ title: "Placa de Vídeo RTX 3060 12GB", price: 1400 })],
      parseQuery(""),
      { cat: "mon" },
    );
    expect(r.groups.flatMap((g) => g.offers).map((o) => o.price)).toEqual([1500]);
  });
});

describe("links", () => {
  it("deep links diferentes não são tratados como duplicados; rastreio é ignorado", async () => {
    const { urlKey } = await import("@/lib/live/aggregate");
    expect(urlKey("https://lmdee.link/deep/c?mdasc=pcfinder&url=https%3A%2F%2Fa.com%2F1")).not.toBe(urlKey("https://lmdee.link/deep/c?mdasc=pcfinder&url=https%3A%2F%2Fa.com%2F2"));
    expect(urlKey("https://www.amazon.com.br/dp/B1?tag=x-20")).toBe(urlKey("https://amazon.com.br/dp/B1"));
    expect(urlKey("https://www.awin1.com/pclick.php?p=1&a=9")).not.toBe(urlKey("https://www.awin1.com/pclick.php?p=2&a=9"));
  });
});
