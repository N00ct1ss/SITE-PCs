/**
 * BASE DEMONSTRATIVA — PREÇOS ILUSTRATIVOS.
 *
 * Produtos reais com especificações públicas; preços, lojas ("Loja A", "Loja B",
 * "Marketplace C") e vendedores são fictícios e servem apenas para demonstrar o
 * funcionamento da plataforma. Nenhuma oferta possui link de compra.
 *
 * Este arquivo só importa tipos, para que scripts/generate-seed.mjs consiga lê-lo
 * diretamente com Node 22.18+ (remoção de tipos nativa).
 */
import type { CategoryId, Condition, Marketplace, Offer, Product, ProductAttrs, SpecEntry } from "../lib/types";

export const DEMO_DATE = "2026-12-14T09:00:00-03:00";

export const DEMO_MARKETPLACES: Marketplace[] = [
  { id: "loja-a", name: "Loja A", demo: true },
  { id: "loja-b", name: "Loja B", demo: true },
  { id: "marketplace-c", name: "Marketplace C", demo: true },
];

const MARKET_CODE: Record<string, string> = { A: "loja-a", B: "loja-b", C: "marketplace-c" };

/** slug, nome, marca, modelo, categoria, especificações, atributos, palavras-chave, ofertas ("n1899A" = novo, R$ 1.899, Loja A). */
type Row = [string, string, string, string, CategoryId, SpecEntry[], ProductAttrs, string, string];

const ROWS: Row[] = [
  ["geforce-rtx-4060-8gb", "GeForce RTX 4060 8GB", "NVIDIA", "RTX 4060", "gpu",
    [["Memória", "8GB GDDR6"], ["Barramento", "128-bit"]], {}, "geforce,gamer", "n1899A n1799B u1450C"],
  ["geforce-rtx-4060-ti-8gb", "GeForce RTX 4060 Ti 8GB", "NVIDIA", "RTX 4060 Ti", "gpu",
    [["Memória", "8GB GDDR6"], ["Barramento", "128-bit"]], {}, "geforce,gamer", "n2399A n2299B u1850C"],
  ["geforce-rtx-4070-12gb", "GeForce RTX 4070 12GB", "NVIDIA", "RTX 4070", "gpu",
    [["Memória", "12GB GDDR6X"], ["Barramento", "192-bit"]], {}, "geforce,gamer", "n3599A n3399B u2700C"],
  ["geforce-rtx-3070-8gb", "GeForce RTX 3070 8GB", "NVIDIA", "RTX 3070", "gpu",
    [["Memória", "8GB GDDR6"], ["Barramento", "256-bit"]], {}, "geforce,gamer", "n2799A u1700B u1599C"],
  ["radeon-rx-7700-xt-12gb", "Radeon RX 7700 XT 12GB", "AMD", "RX 7700 XT", "gpu",
    [["Memória", "12GB GDDR6"], ["Barramento", "192-bit"]], {}, "radeon,gamer", "n2799A n2699B u2100C"],
  ["geforce-gtx-1660-super-6gb", "GeForce GTX 1660 Super 6GB", "NVIDIA", "GTX 1660 Super", "gpu",
    [["Memória", "6GB GDDR6"], ["Barramento", "192-bit"]], {}, "geforce,gamer", "n1199A n1149B u750C"],
  ["ryzen-5-5600", "Ryzen 5 5600", "AMD", "Ryzen 5 5600", "cpu",
    [["Núcleos / threads", "6 / 12"], ["Soquete", "AM4"]], {}, "", "n599A n549B u420C"],
  ["ryzen-7-7800x3d", "Ryzen 7 7800X3D", "AMD", "Ryzen 7 7800X3D", "cpu",
    [["Núcleos / threads", "8 / 16"], ["Soquete", "AM5"]], {}, "gamer", "n2099A n1999B u1700C"],
  ["core-i5-12400f", "Core i5-12400F", "Intel", "Core i5-12400F", "cpu",
    [["Núcleos / threads", "6 / 12"], ["Soquete", "LGA1700"]], {}, "", "n699A n649B u480C"],
  ["kingston-fury-beast-16gb-ddr4-3200", "Kingston Fury Beast 16GB DDR4 3200MHz", "Kingston", "Fury Beast DDR4", "ram",
    [["Capacidade", "16GB"], ["Tipo", "DDR4"], ["Frequência", "3200MHz"]], {}, "memoria", "n179A n159B u110C"],
  ["corsair-vengeance-32gb-ddr5-6000", "Corsair Vengeance 32GB (2x16GB) DDR5 6000MHz", "Corsair", "Vengeance DDR5", "ram",
    [["Capacidade", "32GB (2x16GB)"], ["Tipo", "DDR5"], ["Frequência", "6000MHz"]], {}, "memoria,32gb,16gb", "n699A n649B u480C"],
  ["samsung-980-pro-1tb", "Samsung 980 PRO 1TB NVMe", "Samsung", "980 PRO", "ssd",
    [["Capacidade", "1TB"], ["Interface", "NVMe PCIe 4.0"]], {}, "m.2", "n599A n549B u380C"],
  ["kingston-nv2-500gb", "Kingston NV2 500GB NVMe", "Kingston", "NV2", "ssd",
    [["Capacidade", "500GB"], ["Interface", "NVMe PCIe 4.0"]], {}, "m.2", "n219A n199B u140C"],
  ["monitor-alienware-aw2723df", "Monitor Alienware 27\" QHD 280Hz", "Alienware", "AW2723DF", "mon",
    [["Tela", "27 pol"], ["Resolução", "QHD (2560x1440)"], ["Taxa de atualização", "280Hz"]],
    { sizeIn: 27, resolution: "qhd", refreshHz: 280 }, "gamer,dell", "n2499A n2399B u2100C"],
  ["monitor-lg-ultragear-27gs75q", "Monitor LG UltraGear 27\" QHD 180Hz", "LG", "27GS75Q-B", "mon",
    [["Tela", "27 pol"], ["Resolução", "QHD (2560x1440)"], ["Taxa de atualização", "180Hz"]],
    { sizeIn: 27, resolution: "qhd", refreshHz: 180 }, "gamer,ultragear", "n1699A n1599B u1200C"],
  ["monitor-aoc-24g2", "Monitor AOC 24\" Full HD 144Hz", "AOC", "24G2", "mon",
    [["Tela", "24 pol"], ["Resolução", "Full HD (1920x1080)"], ["Taxa de atualização", "144Hz"]],
    { sizeIn: 24, resolution: "fhd", refreshHz: 144 }, "gamer", "n699A n649B u480C"],
  ["notebook-acer-nitro-5-rtx-4060", "Notebook Acer Nitro 5 RTX 4060", "Acer", "Nitro 5 AN515-58", "nb",
    [["Placa de vídeo", "RTX 4060"], ["Memória RAM", "16GB"], ["Armazenamento", "SSD 512GB"], ["Tela", "15,6 pol"]],
    { sizeIn: 15.6 }, "gamer,geforce", "n5999A n5699B u4300C"],
  ["notebook-lenovo-ideapad-15-i5", "Notebook Lenovo IdeaPad 15 Core i5", "Lenovo", "IdeaPad 15", "nb",
    [["Processador", "Intel Core i5"], ["Memória RAM", "8GB"], ["Armazenamento", "SSD 512GB"], ["Tela", "15,6 pol"]],
    { sizeIn: 15.6 }, "escritorio,estudo,trabalho,intel", "n2899A n2699B u1900C"],
  ["apple-mac-mini-m4", "Apple Mac mini M4 16GB 256GB", "Apple", "Mac mini (M4, 2024)", "pc",
    [["Chip", "Apple M4"], ["Memória unificada", "16GB"], ["Armazenamento", "SSD 256GB"]],
    {}, "mac,desktop,trabalho,estudo", "n5499A n5299B u4200C"],
  ["samsung-galaxy-a55-256gb", "Samsung Galaxy A55 5G 256GB", "Samsung", "Galaxy A55 5G", "cel",
    [["Armazenamento", "256GB"], ["Memória RAM", "8GB"], ["Conectividade", "5G"]], {}, "smartphone,android", "n1999A n1899B u1400C"],
  ["xiaomi-redmi-note-13-256gb", "Xiaomi Redmi Note 13 256GB", "Xiaomi", "Redmi Note 13", "cel",
    [["Armazenamento", "256GB"], ["Memória RAM", "8GB"]], {}, "smartphone,android", "n1199A n1099B u800C"],
  ["apple-iphone-13-128gb", "Apple iPhone 13 128GB", "Apple", "iPhone 13", "cel",
    [["Armazenamento", "128GB"], ["Tela", "6,1 pol"], ["Conectividade", "5G"]], { sizeIn: 6.1 }, "smartphone,ios", "n3299A n3099B u2300C"],
  ["apple-ipad-10-64gb", "Apple iPad 10ª geração 64GB Wi-Fi", "Apple", "iPad (10ª geração)", "tab",
    [["Tela", "10,9 pol"], ["Chip", "A14 Bionic"], ["Armazenamento", "64GB"], ["Conectividade", "Wi-Fi"]],
    { sizeIn: 10.9 }, "ipados,estudo", "n2999A n2849B u2100C"],
  ["samsung-galaxy-tab-s9-fe-128gb", "Samsung Galaxy Tab S9 FE 128GB", "Samsung", "Galaxy Tab S9 FE", "tab",
    [["Tela", "10,9 pol"], ["Memória RAM", "6GB"], ["Armazenamento", "128GB"]], { sizeIn: 10.9 }, "android,estudo", "n2299A n2199B u1600C"],
  ["playstation-5-slim-1tb", "PlayStation 5 Slim 1TB com leitor de disco", "Sony", "PS5 Slim", "con",
    [["Armazenamento", "SSD 1TB"], ["Mídia física", "Com leitor de disco"]], {}, "ps5,playstation 5,videogame,gamer", "n3799A n3599B u2900C"],
  ["xbox-series-s-512gb", "Xbox Series S 512GB", "Microsoft", "Xbox Series S", "con",
    [["Armazenamento", "SSD 512GB"], ["Mídia física", "Somente digital"]], {}, "videogame,gamer", "n2199A n1999B u1500C"],
  ["smart-tv-samsung-55-4k", "Smart TV Samsung 55\" 4K Crystal UHD", "Samsung", "Crystal UHD 55\"", "tv",
    [["Tela", "55 pol"], ["Resolução", "4K UHD"], ["Smart TV", "Sim"]], { sizeIn: 55, resolution: "4k" }, "televisao", "n2699A n2499B u1800C"],
  ["smart-tv-lg-50-4k", "Smart TV LG 50\" 4K UHD", "LG", "UHD 50\"", "tv",
    [["Tela", "50 pol"], ["Resolução", "4K UHD"], ["Smart TV", "Sim"]], { sizeIn: 50, resolution: "4k" }, "televisao", "n2199A n1999B u1500C"],
  ["mouse-logitech-g203", "Mouse Gamer Logitech G203 LIGHTSYNC", "Logitech", "G203", "per",
    [["Tipo", "Mouse gamer"], ["Conexão", "USB"], ["Sensibilidade", "Até 8000 DPI"]], {}, "gamer", "n159A n139B u90C"],
  ["teclado-redragon-kumara", "Teclado Mecânico Redragon Kumara", "Redragon", "K552", "per",
    [["Tipo", "Teclado mecânico"], ["Formato", "TKL"]], {}, "gamer,mecanico", "n219A n199B u140C"],
  ["fone-jbl-tune-520bt", "Fone de Ouvido JBL Tune 520BT", "JBL", "Tune 520BT", "aud",
    [["Tipo", "Fone on-ear sem fio"], ["Conexão", "Bluetooth 5.3"], ["Bateria", "Até 57 h"]], {}, "bluetooth,headphone,sem fio", "n299A n279B u180C"],
  ["caixa-de-som-jbl-flip-6", "Caixa de Som JBL Flip 6", "JBL", "Flip 6", "aud",
    [["Tipo", "Caixa de som portátil"], ["Conexão", "Bluetooth"], ["Resistência", "IP67"], ["Bateria", "Até 12 h"]], {}, "bluetooth,portatil", "n799A n749B u520C"],
  ["kindle-11-geracao-16gb", "Kindle 11ª geração 16GB", "Amazon", "Kindle (11ª geração)", "out",
    [["Tela", "6 pol, 300 ppi"], ["Armazenamento", "16GB"]], { sizeIn: 6 }, "leitor digital,ebook,e-reader", "n549A n499B u350C"],
  ["raspberry-pi-5-8gb", "Raspberry Pi 5 8GB", "Raspberry Pi", "Raspberry Pi 5", "out",
    [["Processador", "Broadcom BCM2712 (4 núcleos, 2,4GHz)"], ["Memória RAM", "8GB"]], {}, "placa,maker,computador de placa unica", "n899A n849B u650C"],
];

export const DEMO_PRODUCTS: Product[] = ROWS.map(([slug, name, brand, model, category, specs, attrs, keywords]) => ({
  id: slug,
  slug,
  name,
  brand,
  model,
  category,
  specs,
  attrs,
  keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean),
  createdAt: DEMO_DATE,
  source: "demo",
}));

export const DEMO_OFFERS: Offer[] = ROWS.flatMap((row) =>
  row[8].split(" ").map((code): Offer => {
    const condition: Condition = code[0] === "n" ? "novo" : "usado";
    const marketplaceId = MARKET_CODE[code.slice(-1)];
    return {
      id: `${row[0]}--${marketplaceId}-${condition}`,
      productId: row[0],
      price: Number(code.slice(1, -1)),
      condition,
      marketplaceId,
      seller: marketplaceId === "marketplace-c" ? "Vendedor de exemplo" : null,
      url: null,
      updatedAt: DEMO_DATE,
      availability: "disponivel",
      source: "demo",
    };
  }),
);

/** Ordem dos produtos na versão anterior (HTML único), usada para migrar favoritos salvos. */
export const LEGACY_PRODUCT_ORDER: string[] = [
  "geforce-rtx-4060-8gb", "geforce-rtx-4060-ti-8gb", "geforce-rtx-4070-12gb", "geforce-rtx-3070-8gb",
  "radeon-rx-7700-xt-12gb", "ryzen-5-5600", "ryzen-7-7800x3d", "core-i5-12400f",
  "kingston-fury-beast-16gb-ddr4-3200", "corsair-vengeance-32gb-ddr5-6000", "samsung-980-pro-1tb",
  "kingston-nv2-500gb", "monitor-alienware-aw2723df", "monitor-lg-ultragear-27gs75q", "monitor-aoc-24g2",
  "notebook-acer-nitro-5-rtx-4060", "notebook-lenovo-ideapad-15-i5", "samsung-galaxy-a55-256gb",
  "xiaomi-redmi-note-13-256gb", "apple-iphone-13-128gb", "playstation-5-slim-1tb", "xbox-series-s-512gb",
  "smart-tv-samsung-55-4k", "smart-tv-lg-50-4k", "mouse-logitech-g203", "teclado-redragon-kumara",
];
