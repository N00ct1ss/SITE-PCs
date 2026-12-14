"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Check, Compass, ExternalLink } from "lucide-react";
import { CATEGORY_ICON } from "@/components/product/CategoryIcon";
import { Badge, Button, EmptyState, LinkButton, Notice, PageTitle, Panel, cx } from "@/components/ui";
import { countByCategory } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/categories";
import { INTEGRATIONS, type IntegrationStatus } from "@/lib/integrations/info";
import { currentPlanId, PLANS } from "@/lib/plans";
import { ROUTES, searchHref } from "@/lib/routes";

const STATIC_PREVIEW = process.env.NEXT_PUBLIC_STATIC_PREVIEW === "1";

function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-3xl space-y-6 pb-6 leading-relaxed text-ink/90 [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_li]:text-muted [&_p]:text-muted [&_ul]:space-y-1.5">
      {children}
    </div>
  );
}

export function AboutView() {
  return (
    <div className="space-y-5 pb-6">
      <PageTitle title="Sobre nós" />
      <Panel className="p-6">
        <p className="text-lg leading-relaxed text-ink/90">
          O PC FINDER é um buscador inteligente de produtos de tecnologia para todo o Brasil. Reunimos ofertas de diferentes lojas e
          marketplaces em um só lugar para você pesquisar do seu jeito, comparar preços, encontrar produtos novos e usados e descobrir quais
          ofertas valem a pena.
        </p>
      </Panel>
      <Panel className="p-6">
        <h2 className="mb-3 font-display text-2xl font-semibold">Conheça a THE NOC</h2>
        <p className="leading-relaxed text-muted">
          O PC FINDER nasceu de uma iniciativa da THE NOC | TECH, com o propósito de facilitar a busca por produtos tecnológicos, reunir
          ofertas de diferentes lojas e ajudar consumidores a encontrar as melhores oportunidades de compra.
        </p>
        <p className="mt-4 font-display text-lg italic text-accent-soft">Uma ideia THE NOC.</p>
      </Panel>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Independente", "O PC FINDER não é uma loja: não vendemos produtos, mostramos ofertas de terceiros."],
          ["Transparente", "Dados de demonstração são sempre identificados. Não inventamos preços, links ou avaliações."],
          ["Responsável", "Integrações apenas por APIs, feeds ou programas de afiliados autorizados. Sem scraping."],
        ].map(([t, d]) => (
          <Panel key={t} className="p-5">
            <p className="font-display font-semibold">{t}</p>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </Panel>
        ))}
      </div>
      <Notice tone="warn" title="Versão de demonstração">
        Produtos e preços são ilustrativos e não vêm de lojas reais. Os links de compra ficam desativados até existirem integrações
        autorizadas.
      </Notice>
    </div>
  );
}

export function PrivacyView() {
  return (
    <Prose>
      <PageTitle title="Política de privacidade" subtitle="Como o PC FINDER trata dados pessoais, em conformidade com a LGPD (Lei nº 13.709/2018)." />
      <Notice>Documento-base desta versão. Antes do lançamento comercial, revise-o com assessoria jurídica e inclua os dados do controlador.</Notice>
      <h2>1. Quem somos</h2>
      <p>O PC FINDER é uma plataforma desenvolvida pela THE NOC | TECH para busca e comparação de ofertas de tecnologia.</p>
      <h2>2. Quais dados tratamos</h2>
      <ul>
        <li>Cadastro: nome, e-mail e senha (armazenada apenas como hash).</li>
        <li>Uso da plataforma: favoritos, comparações, alertas de preço, preferências e histórico de pesquisas.</li>
        <li>Contato: nome, e-mail e mensagem, quando você nos escreve.</li>
      </ul>
      <p>Não coletamos CPF, endereço, dados de pagamento ou localização, e não usamos cookies de publicidade.</p>
      <h2>3. Onde os dados ficam</h2>
      <p>
        Nesta versão, conta, favoritos, alertas e pesquisas ficam salvos apenas no seu navegador (armazenamento local). Quando o login online
        estiver ativo, esses dados passam a ser guardados em banco de dados protegido por controle de acesso por usuário.
      </p>
      <h2>4. Para que usamos</h2>
      <ul>
        <li>Permitir login e manter suas listas e preferências.</li>
        <li>Personalizar recomendações com base nas categorias de seu interesse.</li>
        <li>Responder mensagens de contato.</li>
      </ul>
      <h2>5. Compartilhamento</h2>
      <p>
        Não vendemos dados pessoais. Ao clicar em uma oferta de um marketplace parceiro, você é levado ao site dele, que tem política própria.
        Links de afiliado podem identificar que a visita veio do PC FINDER, sem enviar seus dados pessoais.
      </p>
      <h2>6. Seus direitos</h2>
      <p>
        Você pode acessar, corrigir, exportar e excluir seus dados a qualquer momento no{" "}
        <Link href={ROUTES.profile} className="text-accent-soft hover:underline">
          seu perfil
        </Link>
        , ou solicitar pela página de{" "}
        <Link href={ROUTES.contact} className="text-accent-soft hover:underline">
          contato
        </Link>
        .
      </p>
      <h2>7. Segurança</h2>
      <p>Senhas com hash, conexões seguras (HTTPS), nenhuma chave secreta no navegador e acesso ao banco restrito por usuário.</p>
    </Prose>
  );
}

export function TermsView() {
  return (
    <Prose>
      <PageTitle title="Termos de uso" subtitle="Regras para usar o PC FINDER." />
      <Notice>Documento-base desta versão. Revise com assessoria jurídica antes do lançamento comercial.</Notice>
      <h2>1. O serviço</h2>
      <p>
        O PC FINDER é um buscador e comparador de ofertas de tecnologia. Não somos loja e não vendemos produtos: as compras acontecem nos sites
        dos vendedores, sob as condições deles.
      </p>
      <h2>2. Preços e disponibilidade</h2>
      <p>
        Preços, estoque e condições podem mudar a qualquer momento nas lojas. Confirme sempre as informações no anúncio original antes de
        comprar. Nesta versão de demonstração, todos os preços são ilustrativos.
      </p>
      <h2>3. Análises automatizadas</h2>
      <p>
        A função “Analisar com PC FINDER” usa regras automáticas e as informações disponíveis. Ela não garante que um anúncio seja seguro, não
        substitui sua verificação e não usa benchmarks nesta versão.
      </p>
      <h2>4. Conta</h2>
      <ul>
        <li>Você é responsável por manter sua senha em sigilo.</li>
        <li>É proibido usar a plataforma para fins ilícitos, automatizar acessos abusivos ou tentar burlar a segurança.</li>
      </ul>
      <h2>5. Planos</h2>
      <p>Os planos pagos exibidos têm preços experimentais e ainda não estão disponíveis. Nenhuma cobrança é realizada nesta versão.</p>
      <h2>6. Links e afiliados</h2>
      <p>Alguns links poderão ser de afiliados: o PC FINDER pode receber comissão sem custo adicional para você.</p>
      <h2>7. Alterações</h2>
      <p>Estes termos podem ser atualizados; mudanças relevantes serão informadas na plataforma.</p>
    </Prose>
  );
}

export function PlansView() {
  const current = currentPlanId();
  return (
    <div className="pb-6">
      <PageTitle title="Planos" subtitle="Preços experimentais. Pagamentos ainda não estão ativos — nenhuma cobrança é feita nesta versão." />
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => {
          const isCurrent = p.id === current;
          return (
            <Panel key={p.id} className={cx("flex flex-col p-6", p.id === "pro" && "border-accent/60 shadow-[0_20px_60px_-30px_rgb(139_92_246/0.8)]")}>
              <div className="mb-4 flex items-center justify-between">
                <p className="font-display text-xl font-bold">{p.name}</p>
                {isCurrent && <Badge tone="ok">Plano atual</Badge>}
              </div>
              <p className="font-display text-4xl font-bold tracking-tight">
                {p.monthlyPrice ? `R$ ${p.monthlyPrice.toFixed(2).replace(".", ",")}` : "R$ 0"}
                <span className="text-base font-normal text-muted">/mês</span>
              </p>
              <ul className="my-6 flex-1 space-y-2">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2 text-sm text-muted">
                    <Check className="mt-0.5 size-4 shrink-0 text-accent-soft" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
              <Button variant={isCurrent ? "secondary" : "primary"} disabled title={isCurrent ? undefined : "Pagamentos ainda não disponíveis"}>
                {isCurrent ? "Você está neste plano" : "Em breve"}
              </Button>
            </Panel>
          );
        })}
      </div>
      <p className="mt-4 text-sm text-muted">
        A plataforma também está preparada para monetização por links de afiliados e parcerias comerciais com lojas, sempre identificados.
      </p>
    </div>
  );
}

const STATUS_LABEL: Record<IntegrationStatus, { label: string; tone: "ok" | "warn" | "neutral" }> = {
  ativa: { label: "Credenciais configuradas", tone: "ok" },
  nao_configurada: { label: "Não configurada", tone: "warn" },
  aguardando_parceria: { label: "Sem acesso autorizado", tone: "neutral" },
};

interface Check {
  id: string;
  result: string;
  message: string;
  ms: number | null;
  checkedAt: string;
}

const RESULT_TONE: Record<string, "ok" | "warn" | "bad" | "neutral"> = {
  ok: "ok",
  sem_resultados: "neutral",
  nao_testada: "neutral",
  limite_de_requisicoes: "warn",
};

export function IntegrationsView() {
  const [statuses, setStatuses] = useState<Record<string, IntegrationStatus> | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "offline">(STATIC_PREVIEW ? "offline" : "loading");
  const [checks, setChecks] = useState<Record<string, Check> | null>(null);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  useEffect(() => {
    if (STATIC_PREVIEW) return;
    const ctrl = new AbortController();
    fetch("/api/integrations", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { integrations: { id: string; status: IntegrationStatus }[] }) => {
        setStatuses(Object.fromEntries(d.integrations.map((i) => [i.id, i.status])));
        setState("ok");
      })
      .catch(() => !ctrl.signal.aborted && setState("offline"));
    return () => ctrl.abort();
  }, []);

  const runTest = async () => {
    setTesting(true);
    setTestError(null);
    try {
      const r = await fetch("/api/integrations?testar=1");
      const body = (await r.json().catch(() => ({}))) as { checks?: Check[]; error?: string };
      if (!r.ok || !body.checks) throw new Error(body.error ?? `Erro ${r.status}`);
      setChecks(Object.fromEntries(body.checks.map((c) => [c.id, c])));
    } catch (e) {
      setTestError(e instanceof Error ? e.message : "Falha ao testar.");
    } finally {
      setTesting(false);
    }
  };

  const active = statuses ? Object.values(statuses).filter((s) => s === "ativa").length : 0;

  return (
    <div className="space-y-5 pb-6">
      <PageTitle
        title="Integrações com marketplaces"
        subtitle="Cada loja tem uma camada de integração independente. Usamos apenas APIs, feeds e programas de afiliados autorizados — sem scraping."
      >
        {!STATIC_PREVIEW && state === "ok" && (
          <Button variant="primary" onClick={runTest} loading={testing}>
            {testing ? "Testando…" : "Testar conexões"}
          </Button>
        )}
      </PageTitle>
      {state === "offline" && (
        <Notice tone="warn" title={STATIC_PREVIEW ? "Pré-visualização estática" : "Servidor indisponível"}>
          {STATIC_PREVIEW
            ? "Nesta pré-visualização não há servidor: nenhuma integração está ativa e os produtos exibidos são demonstrativos."
            : "Não foi possível consultar o status no servidor. Tente novamente mais tarde."}
        </Notice>
      )}
      {state === "ok" && (
        <Notice tone={active ? "info" : "warn"} title={active ? `${active} integração(ões) com credenciais no servidor` : "Nenhuma integração configurada"}>
          {active
            ? "“Credenciais configuradas” não garante funcionamento: use “Testar conexões” para fazer uma consulta real em cada loja."
            : "Sem credenciais, a busca mostra apenas a base demonstrativa. Siga os passos de cada loja abaixo."}
        </Notice>
      )}
      {testError && <Notice tone="warn">{testError}</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        {INTEGRATIONS.map((i) => {
          const st = statuses?.[i.id] ?? (i.implemented ? "nao_configurada" : "aguardando_parceria");
          const badge = STATUS_LABEL[st];
          const check = checks?.[i.id];
          return (
            <Panel key={i.id} className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold">{i.name}</p>
                  <p className="text-sm text-muted">{i.access}</p>
                </div>
                {state === "loading" ? <Badge>Verificando…</Badge> : <Badge tone={badge.tone}>{badge.label}</Badge>}
              </div>
              {check && (
                <p className={cx("rounded-xl border px-3 py-2 text-sm", RESULT_TONE[check.result] === "ok" ? "border-ok/30 text-ok" : RESULT_TONE[check.result] === "neutral" ? "border-line text-muted" : "border-bad/30 text-bad")}>
                  Teste: {check.message}
                  {check.ms != null ? ` (${check.ms} ms)` : ""}
                </p>
              )}
              <p className="text-sm text-muted">{i.notes}</p>
              {i.requiredEnv.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-faint">
                  Variáveis:
                  {i.requiredEnv.flatMap((spec) => spec.split("|").map((alt) => alt.trim())).map((e, idx) => (
                    <code key={e} className="rounded-md bg-surface-3 px-2 py-0.5 text-accent-soft">
                      {idx > 0 && i.requiredEnv.length === 1 ? "ou " : ""}
                      {e}
                    </code>
                  ))}
                </div>
              )}
              <details className="text-sm">
                <summary className="cursor-pointer font-medium text-ink/90">Como configurar</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
                  {i.setup.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </details>
              {i.docsUrl && (
                <a href={i.docsUrl} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex w-fit items-center gap-1 text-sm text-accent-soft hover:underline">
                  Documentação oficial <ExternalLink className="size-3.5" aria-hidden />
                </a>
              )}
            </Panel>
          );
        })}
      </div>
      <Notice title="Segurança">
        As credenciais ficam apenas no servidor (Vercel → Settings → Environment Variables) e nunca são enviadas ao navegador. O passo a passo
        completo está no README do projeto.
      </Notice>
    </div>
  );
}

export function CategoriesView() {
  const counts = countByCategory();
  return (
    <div className="pb-6">
      <PageTitle title="Categorias" subtitle="Escolha uma categoria para ver todos os produtos e ofertas." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CATEGORIES.map(({ id, label }) => {
          const Icon = CATEGORY_ICON[id];
          const n = counts[id] ?? 0;
          return (
            <Link
              key={id}
              href={searchHref({ cat: id })}
              className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-accent/50"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent-soft transition group-hover:bg-accent group-hover:text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block font-medium leading-tight">{label}</span>
                <span className="text-xs text-faint">{n ? `${n} produto${n > 1 ? "s" : ""}` : "Em breve"}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function NotFoundView() {
  return (
    <EmptyState
      icon={Compass}
      title="Página não encontrada"
      text="O endereço pode estar errado ou a página mudou de lugar."
      action={
        <>
          <LinkButton href={ROUTES.home} variant="primary">
            Ir para o início
          </LinkButton>
          <LinkButton href={ROUTES.search}>Buscar produtos</LinkButton>
        </>
      }
    />
  );
}

