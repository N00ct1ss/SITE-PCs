/**
 * Metadados públicos das integrações (sem segredos). Usados pela página
 * /integracoes, pelos filtros e pelos adaptadores do servidor.
 */
export type IntegrationStatus = "ativa" | "nao_configurada" | "aguardando_parceria";

export interface IntegrationInfo {
  id: string;
  name: string;
  access: string;
  /** Variáveis de ambiente (somente servidor). "A|B" = qualquer uma das alternativas. */
  requiredEnv: string[];
  docsUrl: string | null;
  notes: string;
  /** Passos para ativar a integração. */
  setup: string[];
  /** true quando o adaptador tem a chamada à API implementada e só depende de credenciais/aprovação. */
  implemented: boolean;
}

export const INTEGRATIONS: IntegrationInfo[] = [
  {
    id: "mercado-livre",
    name: "Mercado Livre",
    access: "API oficial (OAuth 2.0)",
    requiredEnv: ["MERCADOLIVRE_CLIENT_ID + MERCADOLIVRE_CLIENT_SECRET | MERCADOLIVRE_ACCESS_TOKEN"],
    docsUrl: "https://developers.mercadolivre.com.br/",
    notes:
      "Desde 2025 o Mercado Livre bloqueia a busca de anúncios (/sites/MLB/search) com erro 403 para apps não certificados, mesmo com token válido. O adaptador está pronto e informa esse bloqueio; anúncios reais dependem da certificação do app.",
    setup: [
      "Crie uma aplicação em developers.mercadolivre.com.br (Minhas aplicações).",
      "Habilite o fluxo Client Credentials e os escopos de leitura.",
      "Cadastre MERCADOLIVRE_CLIENT_ID e MERCADOLIVRE_CLIENT_SECRET no servidor (Vercel).",
      "Solicite ao Mercado Livre a liberação/certificação do app para a busca de itens.",
      "Use “Testar conexões” nesta página para confirmar.",
    ],
    implemented: true,
  },
  {
    id: "shopee",
    name: "Shopee",
    access: "Shopee Affiliate Open API (GraphQL)",
    requiredEnv: ["SHOPEE_AFFILIATE_APP_ID", "SHOPEE_AFFILIATE_SECRET"],
    docsUrl: "https://affiliate.shopee.com.br/",
    notes: "Busca de ofertas por palavra-chave (productOfferV2) com link de afiliado. Requer aprovação no programa de afiliados.",
    setup: [
      "Cadastre-se em affiliate.shopee.com.br e aguarde a aprovação.",
      "No painel de afiliado, abra Open API e copie o App ID e o Secret.",
      "Cadastre SHOPEE_AFFILIATE_APP_ID e SHOPEE_AFFILIATE_SECRET no servidor.",
      "Use “Testar conexões” nesta página para confirmar.",
    ],
    implemented: true,
  },
  {
    id: "amazon-br",
    name: "Amazon Brasil",
    access: "Creators API (sucessora da PA-API 5)",
    requiredEnv: ["AMAZON_CREATORS_CREDENTIAL_ID", "AMAZON_CREATORS_CREDENTIAL_SECRET", "AMAZON_PARTNER_TAG"],
    docsUrl: "https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction",
    notes:
      "A PA-API 5 foi aposentada em maio de 2026; o adaptador usa a Creators API (OAuth 2.0) no marketplace www.amazon.com.br. Requer conta aprovada no Programa de Associados da Amazon Brasil.",
    setup: [
      "Tenha uma conta aprovada em associados.amazon.com.br.",
      "No Associates Central, registre-se na Creators API e gere uma credencial (ID, Secret e versão).",
      "Cadastre AMAZON_CREATORS_CREDENTIAL_ID, AMAZON_CREATORS_CREDENTIAL_SECRET, AMAZON_CREATORS_VERSION (ex.: 3.1) e AMAZON_PARTNER_TAG.",
      "Use “Testar conexões” nesta página para confirmar.",
    ],
    implemented: true,
  },
  {
    id: "awin",
    name: "KaBuM! e lojas Awin",
    access: "Feed de produtos da rede de afiliados Awin",
    requiredEnv: ["AWIN_FEED_URLS"],
    docsUrl: "https://ui.awin.com/merchant-profile/17729",
    notes:
      "O KaBuM! oferece seu programa de afiliados pela Awin, com feed de produtos (preço, link, disponibilidade, frete). Serve também para outras lojas da Awin que liberem feed.",
    setup: [
      "Cadastre-se como afiliado na Awin Brasil e solicite participação no programa do KaBuM!.",
      "Após aprovado, gere o feed em Ferramentas → Create-a-Feed (formato CSV, de preferência compactado).",
      "Cadastre a URL do feed em AWIN_FEED_URLS (separe várias URLs por vírgula). A URL contém sua chave: mantenha só no servidor.",
      "Use “Testar conexões” nesta página para confirmar.",
    ],
    implemented: true,
  },
  {
    id: "lomadee",
    name: "Lomadee (KaBuM!, Magalu, Americanas, Casas Bahia, Terabyte…)",
    access: "API de produtos da rede de afiliados Lomadee",
    requiredEnv: ["LOMADEE_API_KEY"],
    docsUrl: "https://docs.lomadee.com.br/api-reference/introduction",
    notes:
      "Busca produtos nas lojas parceiras da Lomadee às quais você está afiliado (preço, imagem, disponibilidade e link). Limite da API: 10 buscas de produtos por minuto; o cache do PC FINDER reduz o consumo.",
    setup: [
      "Cadastre-se como afiliado em lomadee.com.br e solicite as lojas de informática (KaBuM!, Terabyte, Magalu…).",
      "No painel, gere uma chave de API com acesso a produtos e marcas (brands).",
      "Cadastre LOMADEE_API_KEY no servidor. Opcional: LOMADEE_CHANNEL_ID para links de afiliado rastreados.",
      "Use “Testar conexões” e confira se os preços aparecem corretos (LOMADEE_PRICE_UNIT=reais ou centavos).",
    ],
    implemented: true,
  },
  {
    id: "brave-search",
    name: "Brave Search (busca na web)",
    access: "Brave Search API (pago, US$ 5 de crédito mensal)",
    requiredEnv: ["BRAVE_SEARCH_API_KEY"],
    docsUrl: "https://api-dashboard.search.brave.com/",
    notes:
      "Encontra páginas de produto em lojas brasileiras de informática pela web. Preços vindos do índice do buscador podem estar desatualizados, por isso aparecem à parte, com a data de indexação, e nunca entram na comparação como preço atual.",
    setup: [
      "Crie uma conta em api-dashboard.search.brave.com e assine o plano Search (cartão exigido; há crédito mensal grátis).",
      "Gere a chave e cadastre BRAVE_SEARCH_API_KEY no servidor.",
      "Opcional: BRAVE_SEARCH_DOMAINS para escolher as lojas (lista separada por vírgula).",
    ],
    implemented: true,
  },
  {
    id: "pichau",
    name: "Pichau",
    access: "Parceria / afiliados",
    requiredEnv: [],
    docsUrl: null,
    notes: "Não foi encontrado programa de afiliados com feed ou API pública. Integração depende de parceria direta com a loja.",
    setup: ["Contato comercial com a Pichau para feed de produtos autorizado."],
    implemented: false,
  },
  {
    id: "olx",
    name: "OLX",
    access: "Parceria comercial",
    requiredEnv: [],
    docsUrl: null,
    notes: "A OLX não oferece API pública de busca de anúncios (as APIs existentes são para anunciantes publicarem). Sem parceria, não há integração autorizada.",
    setup: ["Contato comercial com a OLX para acesso autorizado a dados de anúncios."],
    implemented: false,
  },
];

export const INTEGRATION_NAME: Record<string, string> = Object.fromEntries(INTEGRATIONS.map((i) => [i.id, i.name]));
