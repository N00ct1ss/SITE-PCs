# PC FINDER

**Encontre. Compare. Economize.**
Buscador inteligente de produtos de tecnologia para o Brasil: pesquisa em linguagem natural, filtros, comparação de até 4 produtos, análise de ofertas, favoritos, alertas e histórico de preços.

> PC FINDER — Uma plataforma desenvolvida pela THE NOC | TECH.

**Duas fontes de dados, sempre separadas na tela:**

- **Anúncios reais na internet** — consultados ao vivo, no servidor, nas lojas com integração autorizada e credenciais configuradas (Mercado Livre, Shopee, Amazon Brasil, KaBuM! via Awin). Cada anúncio mostra loja, vendedor, condição, frete, disponibilidade, horário da consulta e link original.
- **Base demonstrativa** — 34 produtos reais com preços, lojas e vendedores ilustrativos, sempre com o selo **DEMONSTRAÇÃO — PREÇO ILUSTRATIVO** e sem links de compra.

---

## Tecnologias

| Camada | Escolha |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Estilo | Tailwind CSS 4, ícones Lucide |
| Gráficos | Recharts |
| Banco/Auth | Supabase (PostgreSQL + Auth + RLS) — opcional |
| Testes | Vitest |
| Hospedagem | Vercel |

Sem serviços pagos obrigatórios. Sem nenhuma variável de ambiente, tudo funciona em **modo local**.

## Instalação e execução local

Requisitos: **Node.js 20.9+** (recomendado 22 LTS) e npm.

```bash
npm install
npm run dev          # http://localhost:3000
```

Outros comandos:

```bash
npm run build        # build de produção (inclui checagem de tipos)
npm start            # serve o build
npm test             # testes unitários (busca, análise, deduplicação, validação)
npm run typecheck    # TypeScript
npm run seed:generate  # regenera supabase/seed.sql a partir da base demonstrativa (Node 22.18+)
```

Com pnpm ou yarn: `pnpm install && pnpm dev` / `yarn && yarn dev`.

## Publicar na Vercel

1. Suba a pasta do projeto para um repositório no GitHub.
2. Em [vercel.com](https://vercel.com) → **Add New → Project** → importe o repositório. A Vercel detecta Next.js automaticamente (build `next build`, sem configuração extra).
3. (Opcional) Em **Settings → Environment Variables**, cadastre as variáveis do `.env.example` que for usar.
4. **Deploy.** Cada push na branch principal gera um novo deploy.

Pela linha de comando: `npm i -g vercel && vercel` (e `vercel --prod` para produção).

## Páginas

| Rota | Página |
| --- | --- |
| `/` | Início: busca, categorias, ofertas em destaque, menores preços, mais pesquisados, usados, recomendações, como funciona |
| `/busca?q=…` | Resultados com filtros (preço mín./máx., novo/usado, marca, categoria, marketplace) e ordenação |
| `/produto?id=…` | Detalhes, todas as ofertas, **Analisar com PC FINDER**, histórico de preços, alerta |
| `/comparar` | Comparação lado a lado (até 4) com destaque das diferenças |
| `/favoritos` | Favoritos com preço atual |
| `/alertas` | Alertas de preço (produto, preço desejado, novo/usado) |
| `/login`, `/cadastro`, `/perfil` | Conta, preferências, comparações salvas, exportar/excluir dados (LGPD). `/perfil` é protegida |
| `/sobre`, `/contato`, `/privacidade`, `/termos` | Institucional |
| `/planos`, `/integracoes`, `/categorias` | Planos (preços experimentais), status das integrações, categorias |

APIs (servidor): `GET /api/ofertas` (anúncios reais), `GET /api/search` (base demonstrativa), `GET /api/integrations` (status; `?testar=1` faz uma consulta real em cada loja), `POST /api/analyze`, `DELETE /api/account`.

## Arquitetura

```
src/
  app/                 rotas (páginas finas) e /api
  views/               telas (componentes cliente)
  components/          layout, produto, busca, UI
  data/demo-catalog.ts base demonstrativa (34 produtos, 102 ofertas)
  lib/
    search/parser.ts   interpretação de linguagem natural (QueryInterpreter)
    search/engine.ts   filtros estruturados, busca textual, relevância
    analysis/          análise por regras (OfferAnalyzer)
    catalog/           repositório do catálogo + dedupe (modelos iguais)
    integrations/      camada por marketplace (um adaptador por arquivo) + http/OAuth
    live/              busca ao vivo: normalização, deduplicação, agrupamento, cache
    store/             persistência local (localStorage, com validação)
    auth/              conta local (PBKDF2) — Supabase em components/providers
    supabase/          cliente do navegador
    plans.ts, links.ts, validation.ts
supabase/schema.sql    tabelas, índices, gatilho de perfil, RLS
supabase/seed.sql      base demonstrativa para o banco
```

### Busca inteligente (sem IA paga)

`parseQuery()` extrai categoria, marca, modelo, faixa de preço ("até", "abaixo de", "tenho R$", "entre X e Y", "2 mil"), condição ("usado", "novo", "aceito usados" = ambos), especificações (QHD/4K/Full HD, Hz, polegadas, GB/TB), uso (jogos, trabalho) e preferência ("barato", "custo-benefício"). Tolera erros de digitação (distância de Levenshtein, nunca em números) e variações ("rtx4060ti", "i5-12400f"). O motor aplica filtros, pontua relevância e, se nada atender, relaxa especificações → preço → condição, avisando o usuário e sugerindo um alerta.

Para usar IA no futuro: implemente `QueryInterpreter` e/ou `OfferAnalyzer` com o provedor escolhido **no servidor** (rotas `/api/search` e `/api/analyze`), mantendo as regras locais como fallback.

### Produtos × ofertas

Um produto tem várias ofertas. `lib/catalog/dedupe.ts` vincula anúncios vindos de integrações ao produto existente (tokens de modelo + qualificadores como Ti/Super/XT) e `fingerprint` (marca|modelo) é `unique` no banco para impedir duplicação.

### Análise de ofertas

Classificações: Excelente oportunidade, Bom custo-benefício, Preço normal, Preço elevado, Informações insuficientes. "Excelente" só com 3+ ofertas novas comparáveis; ofertas usadas nunca recebem "Excelente". Não usa benchmarks nem avaliações inventadas e sempre avisa que a análise não garante a segurança do anúncio.

## Supabase (opcional)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. **SQL Editor** → cole e execute `supabase/schema.sql`; depois, se quiser a base demo no banco, `supabase/seed.sql`.
3. **Project Settings → API**: copie a URL e a chave pública para `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`; a chave secreta (service role) vai em `SUPABASE_SERVICE_ROLE_KEY` (só servidor).
4. **Authentication → URL Configuration**: em *Site URL*, coloque o domínio da Vercel.
5. Reinicie/redeploy. O app passa a usar Supabase Auth (login, cadastro com confirmação por e-mail), o formulário de contato grava em `contact_messages` e a exclusão de conta usa `/api/account`.

Já funciona com Supabase: login/cadastro, contato, exclusão de conta. Favoritos, alertas, comparações e histórico continuam no navegador nesta versão (como pedido para a v1); as tabelas `favorites`, `price_alerts`, `comparisons` e `price_history` com RLS já estão prontas para a sincronização.

O schema e o seed foram validados em PostgreSQL (incluindo o isolamento por usuário das políticas RLS).

## Busca de anúncios reais

Quando o usuário pesquisa, a página chama `GET /api/ofertas`. No servidor, o PC FINDER:

1. interpreta a consulta (preço, condição, especificações, marca) e monta a busca enviada às lojas;
2. consulta **em paralelo** todas as lojas com credenciais (tempo limite por loja, cache de 10 min por consulta, limite de 30 buscas/min por visitante);
3. normaliza os anúncios (preço em R$, condição, vendedor, frete, disponibilidade, horário da consulta);
4. descarta duplicados (mesmo id, mesmo link ou mesmo vendedor/título/preço), acessórios ("suporte para RTX…"), peças e anúncios com defeito, e itens que contradizem a especificação pedida (ex.: 144Hz quando pediu 180Hz);
5. agrupa o **mesmo modelo de lojas diferentes** (ex.: ASUS, MSI e Gigabyte "RTX 4070 Super 12GB" viram um produto com 5 ofertas) e classifica cada oferta contra as demais;
6. aplica os filtros da tela (novo/usado, preço, marca, loja, resolução, Hz mínimo, tamanho de tela).

Nenhum anúncio é inventado: sem loja configurada, a seção mostra claramente "Nenhuma loja conectada" e só a base demonstrativa aparece.

### Situação de cada marketplace (dezembro de 2026)

| Loja | Como integra | Situação |
| --- | --- | --- |
| **Mercado Livre** | API oficial, OAuth client_credentials, `GET /sites/MLB/search` | Implementado. **Bloqueio conhecido:** desde 2025 o ML responde **403** a esse endpoint para apps não certificados, mesmo com token válido. O PC FINDER mostra esse motivo na tela. Depende de certificação do app pelo ML |
| **Shopee** | Affiliate Open API (GraphQL `productOfferV2`, assinatura SHA256) | Implementado. Depende de aprovação no programa de afiliados (App ID + Secret) |
| **Amazon Brasil** | Creators API (OAuth 2.0; a PA-API 5 foi aposentada em maio/2026) | Implementado (credenciais v3.1 e v2.1). Depende de conta aprovada no Programa de Associados e credencial da Creators API |
| **KaBuM!** (e outras lojas da Awin) | Feed de produtos da Awin (CSV/gzip), indexado no servidor | Implementado. Depende de aprovação na Awin e no programa do KaBuM! |
| TerabyteShop | Afiliados via Lomadee (API com token, 10 req/min) | Aguardando acesso: a documentação técnica da API não é pública |
| Pichau | — | Sem programa público com feed/API encontrado; depende de parceria |
| OLX | — | Sem API pública de busca de anúncios; depende de parceria |

### Como configurar

Cadastre as variáveis do `.env.example` na Vercel (Settings → Environment Variables) e faça um novo deploy. Depois, abra **/integracoes** e clique em **Testar conexões**: o servidor faz uma busca real em cada loja e mostra o resultado (conectada, credenciais recusadas, acesso negado, limite atingido…).

- **Mercado Livre:** crie o app em developers.mercadolivre.com.br, habilite *Client Credentials*, cadastre `MERCADOLIVRE_CLIENT_ID` e `MERCADOLIVRE_CLIENT_SECRET` e solicite a liberação/certificação do app para busca de itens.
- **Shopee:** cadastro em affiliate.shopee.com.br → após aprovação, *Open API* → `SHOPEE_AFFILIATE_APP_ID` e `SHOPEE_AFFILIATE_SECRET`.
- **Amazon:** associados.amazon.com.br → Associates Central → Creators API → gere a credencial → `AMAZON_CREATORS_CREDENTIAL_ID`, `AMAZON_CREATORS_CREDENTIAL_SECRET`, `AMAZON_CREATORS_VERSION` (versão mostrada na criação) e `AMAZON_PARTNER_TAG`.
- **KaBuM! (Awin):** cadastro de afiliado na Awin Brasil → solicitar o programa "Kabum BR" → *Create-a-Feed* (CSV) → cole a URL em `AWIN_FEED_URLS` (a URL contém sua chave: só no servidor). Em hospedagem serverless, o feed é baixado na primeira busca de cada instância e renovado a cada `AWIN_FEED_TTL_HOURS`.

### Adicionar uma nova loja

1. Crie `src/lib/integrations/adapters/<loja>.ts` implementando `MarketplaceAdapter` (`status` e `searchOffers`, devolvendo `RawOffer[]`).
2. Registre em `src/lib/integrations/registry.ts` e descreva em `src/lib/integrations/info.ts` (variáveis e passos).
3. Use `requestJson`/`cachedToken` de `integrations/http.ts` para tempo limite, erros padronizados e tokens.

Regras: nada de scraping não autorizado, nada de burlar proteções, nenhuma oferta inventada. Links externos usam `rel="noopener noreferrer nofollow sponsored"` e só `https`.

## Segurança e LGPD

- Nenhuma chave secreta no frontend; integrações e chave de serviço só nas rotas `/api`.
- RLS em todas as tabelas; cada usuário só acessa os próprios dados.
- Validação e sanitização de entradas; parâmetros de URL por lista branca; redirecionamentos só internos.
- Conta local: senha com PBKDF2-SHA256 (120 mil iterações, sal aleatório).
- Cabeçalhos de segurança (HSTS, nosniff, frame, referrer, permissions) em `next.config.ts`.
- Coleta mínima (nome e e-mail); exportação e exclusão de dados no perfil; páginas de privacidade e termos (revise com assessoria jurídica antes do lançamento comercial).

## Planos e monetização

Gratuito, PRO (R$ 14,90/mês) e PREMIUM (R$ 24,90/mês) — **preços experimentais, sem cobrança**. Os limites já são aplicados via `getPlanLimits()` (ex.: comparação de 4 no gratuito e 8 no PRO). Para ativar pagamentos, conecte um provedor (Stripe, Mercado Pago, etc.) por rota de servidor + webhook que atualiza `profiles.plan`. Afiliados: `lib/links.ts`.

## Testes realizados

- **45 testes unitários** (Vitest): 27 da v1 (busca, análise, deduplicação, validação) + **18 das integrações reais**: OAuth do Mercado Livre e tratamento do 403, assinatura da Shopee conferida byte a byte, token e cabeçalhos da Amazon (v3.1 e v2.1, respostas em camelCase e PascalCase), leitura de feed CSV/gzip da Awin, agrupamento, acessórios, defeitos, filtros e cache.
- **Ponta a ponta com simulador:** um servidor local reproduzindo o formato documentado de cada API (que exige token/assinatura válidos) foi ligado ao app. A busca "RTX 4070 Super" retornou 5 ofertas de 4 lojas agrupadas em um único produto; filtros, orçamento, acessórios, defeitos e "Testar conexões" foram verificados no navegador (24/24).
- **Regressão da v1:** 100/100 verificações no navegador (desktop e celular), console sem erros.
- **Limite honesto:** nenhuma API real foi chamada com credenciais verdadeiras (não havia credenciais, e o ambiente de desenvolvimento não acessa domínios externos). O funcionamento real deve ser confirmado em **/integracoes → Testar conexões** após configurar as chaves.

## Próximos passos sugeridos

1. Solicitar as aprovações: Shopee Afiliados, Awin (programa KaBuM!), Amazon Associados + Creators API e certificação do app no Mercado Livre.
2. Configurar as variáveis na Vercel e rodar **Testar conexões**.
3. Gravar as ofertas reais no Supabase (tabelas `offers` e `price_history` já existem) com um coletor agendado (Vercel Cron), para histórico real de preços e alertas automáticos.
4. Sincronizar favoritos e alertas com o Supabase.
