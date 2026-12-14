/**
 * Planos (preços experimentais). Nenhuma cobrança é feita nesta versão.
 * Os limites abaixo já são aplicados pelo app; ao integrar um provedor de pagamentos,
 * basta definir o plano do usuário (ex.: coluna profiles.plan no Supabase) e
 * getPlanLimits() passa a devolver os limites correspondentes.
 */

export type PlanId = "gratuito" | "pro" | "premium";

export interface PlanLimits {
  compareMax: number;
  alertsMax: number;
  automaticAlerts: boolean;
  advancedAnalysis: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  monthlyPrice: number;
  features: string[];
  limits: PlanLimits;
}

export const PLANS: Plan[] = [
  {
    id: "gratuito",
    name: "Gratuito",
    monthlyPrice: 0,
    features: ["Pesquisas básicas", "Resultados e filtros", "Favoritos", "Comparação de até 4 produtos"],
    limits: { compareMax: 4, alertsMax: 20, automaticAlerts: false, advancedAnalysis: false },
  },
  {
    id: "pro",
    name: "PRO",
    monthlyPrice: 14.9,
    features: ["Mais pesquisas", "Análise avançada", "Comparação ampliada (até 8 produtos)", "Filtros personalizados"],
    limits: { compareMax: 8, alertsMax: 50, automaticAlerts: false, advancedAnalysis: true },
  },
  {
    id: "premium",
    name: "PREMIUM",
    monthlyPrice: 24.9,
    features: ["Tudo do PRO", "Alertas automáticos", "Monitoramento de preços", "Histórico avançado"],
    limits: { compareMax: 8, alertsMax: 200, automaticAlerts: true, advancedAnalysis: true },
  },
];

/** Plano ativo. Sem sistema de pagamentos, todos os usuários estão no plano gratuito. */
export function currentPlanId(): PlanId {
  return "gratuito";
}

export function getPlanLimits(plan: PlanId = currentPlanId()): PlanLimits {
  return (PLANS.find((p) => p.id === plan) ?? PLANS[0]).limits;
}
