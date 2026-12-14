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
    id: "terabyteshop",
    name: "TerabyteShop",
    access: "Afiliados via Lomadee",
    requiredEnv: [],
    docsUrl: "https://www.lomadee.com.br/en/brands/terabyte",
    notes:
      "A Terabyte tem programa de afiliados na Lomadee, que oferece API de produtos com token (limite de 10 requisições por minuto). A documentação técnica atual da API não é pública; o adaptador será implementado com o acesso de afiliado.",
    setup: ["Cadastre-se na Lomadee e solicite o programa da TerabyteShop.", "Envie a documentação da API de produtos da sua conta para implementação."],
    implemented: false,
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
