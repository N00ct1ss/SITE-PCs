"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Bell, Copy, Download, Heart, LogOut, Scale, Search, Trash2, UserRound } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Badge, Button, Dialog, Field, LinkButton, PageSkeleton, Panel, cx, inputClass } from "@/components/ui";
import { getProduct } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/categories";
import { formatDate } from "@/lib/format";
import { currentPlanId, PLANS } from "@/lib/plans";
import { ROUTES, searchHref } from "@/lib/routes";
import {
  comparisonsStore,
  compareStore,
  exportLocalData,
  preferencesStore,
  searchesStore,
  useAlerts,
  useComparisons,
  useFavorites,
  usePreferences,
  useSearches,
} from "@/lib/store";
import type { ConditionFilter } from "@/lib/types";
import { validateName } from "@/lib/validation";

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <Panel className={cx("p-5", className)}>
      <h2 className="mb-4 font-display text-lg font-semibold">{title}</h2>
      {children}
    </Panel>
  );
}

export default function ProfileView() {
  const { status, user, mode, signOut, updateName, deleteAccount } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const favorites = useFavorites();
  const alerts = useAlerts();
  const comparisons = useComparisons();
  const searches = useSearches();
  const prefs = usePreferences();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (status === "anonymous") router.replace(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.profile)}`);
  }, [status, router]);
  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  if (status !== "authenticated" || !user) return <PageSkeleton />;

  const plan = PLANS.find((p) => p.id === currentPlanId())!;
  const exported = JSON.stringify({ conta: { ...user, modo: mode }, dados: exportLocalData() }, null, 2);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateName(name);
    setNameError(err);
    if (err) return;
    const r = await updateName(name);
    toast(r.ok ? "Nome atualizado" : (r.message ?? "Erro ao salvar"), r.ok ? "ok" : "warn");
  };

  const toggleCategory = (id: (typeof CATEGORIES)[number]["id"]) => {
    preferencesStore.update((p) => ({
      ...p,
      categories: p.categories.includes(id) ? p.categories.filter((c) => c !== id) : [...p.categories, id],
    }));
  };

  return (
    <div className="space-y-5 pb-6">
      <Panel className="flex flex-wrap items-center gap-4 p-5">
        <span className="grid size-14 place-items-center rounded-2xl bg-accent font-display text-2xl font-bold text-white">
          {user.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl font-bold">{user.name}</h1>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone="accent">{mode === "local" ? "Conta local (este navegador)" : "Conta Supabase"}</Badge>
            <Badge>Plano {plan.name}</Badge>
            <Badge>Desde {formatDate(user.createdAt)}</Badge>
          </div>
        </div>
        <Button
          variant="ghost"
          onClick={async () => {
            await signOut();
            toast("Você saiu da conta", "info");
            router.push(ROUTES.home);
          }}
        >
          <LogOut className="size-4" aria-hidden /> Sair
        </Button>
      </Panel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { href: ROUTES.favorites, icon: Heart, label: "Favoritos", n: favorites.length },
          { href: ROUTES.alerts, icon: Bell, label: "Alertas", n: alerts.length },
          { href: ROUTES.compare, icon: Scale, label: "Comparações salvas", n: comparisons.length },
          { href: ROUTES.search, icon: Search, label: "Pesquisas", n: searches.length },
        ].map(({ href, icon: Icon, label, n }) => (
          <Link key={label} href={href} className="rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/50">
            <Icon className="mb-2 size-5 text-accent-soft" aria-hidden />
            <p className="font-display text-2xl font-bold">{n}</p>
            <p className="text-sm text-muted">{label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Dados da conta">
          <form onSubmit={saveName} className="grid gap-3">
            <Field label="Nome" error={nameError}>
              {(a) => <input {...a} className={inputClass} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label="E-mail">{(a) => <input {...a} className={cx(inputClass, "opacity-70")} value={user.email} readOnly />}</Field>
            <Button type="submit" variant="primary" className="w-fit">
              Salvar nome
            </Button>
          </form>
        </Section>

        <Section title="Preferências">
          <p className="mb-2 text-sm text-muted">Categorias de interesse (usadas nas recomendações da página inicial):</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => {
              const on = prefs.categories.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCategory(c.id)}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-sm transition",
                    on ? "border-accent bg-accent/15 text-accent-soft" : "border-line text-muted hover:text-ink",
                  )}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Condição preferida</span>
            <select
              className={inputClass}
              value={prefs.condition}
              onChange={(e) => {
                preferencesStore.update((p) => ({ ...p, condition: e.target.value as ConditionFilter }));
                toast("Preferência salva");
              }}
            >
              <option value="qualquer">Novo ou usado</option>
              <option value="novo">Somente novo</option>
              <option value="usado">Somente usado</option>
            </select>
          </label>
        </Section>

        <Section title="Comparações salvas">
          {comparisons.length ? (
            <ul className="space-y-2">
              {comparisons.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 p-3">
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-medium">{c.productIds.map((id) => getProduct(id)?.name).join(" × ")}</p>
                    <p className="text-xs text-faint">{formatDate(c.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      onClick={() => {
                        compareStore.set(c.productIds);
                        router.push(ROUTES.compare);
                      }}
                    >
                      Abrir
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Excluir comparação"
                      onClick={() => comparisonsStore.update((l) => l.filter((x) => x.id !== c.id))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              Nenhuma comparação salva. Use “Salvar” na página{" "}
              <Link href={ROUTES.compare} className="text-accent-soft hover:underline">
                Comparar
              </Link>
              .
            </p>
          )}
        </Section>

        <Section title="Pesquisas recentes">
          {searches.length ? (
            <>
              <div className="mb-3 flex flex-wrap gap-2">
                {searches.slice(0, 10).map((s, i) => (
                  <Link key={`${s.q}-${i}`} href={searchHref({ q: s.q })} className="rounded-full border border-line px-3 py-1 text-sm text-muted hover:text-ink">
                    {s.q}
                  </Link>
                ))}
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  searchesStore.set([]);
                  toast("Histórico de pesquisas apagado", "info");
                }}
              >
                Limpar histórico
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted">Nenhuma pesquisa registrada.</p>
          )}
        </Section>
      </div>

      <Section title="Plano">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            Você está no plano <strong className="text-ink">{plan.name}</strong>. Planos pagos ainda não estão disponíveis — nenhuma cobrança é feita.
          </p>
          <LinkButton href={ROUTES.plans} size="sm">
            Ver planos
          </LinkButton>
        </div>
      </Section>

      <Section title="Privacidade e seus dados (LGPD)">
        <p className="mb-4 text-sm text-muted">
          Você pode exportar ou excluir seus dados a qualquer momento.{" "}
          <Link href={ROUTES.privacy} className="text-accent-soft hover:underline">
            Saiba como tratamos dados
          </Link>
          .
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setExportOpen(true)}>
            <Download className="size-4" aria-hidden /> Exportar meus dados
          </Button>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" aria-hidden /> Excluir conta e dados
          </Button>
        </div>
      </Section>

      <Dialog open={exportOpen} onClose={() => setExportOpen(false)} title="Seus dados">
        <p className="mb-3 text-sm text-muted">Cópia de tudo o que o PC FINDER guarda sobre você neste navegador (sem senha).</p>
        <pre className="max-h-72 overflow-auto rounded-xl bg-surface-2 p-3 text-xs">{exported}</pre>
        <Button
          variant="primary"
          className="mt-3 w-full"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(exported);
              toast("Dados copiados");
            } catch {
              toast("Não foi possível copiar. Selecione o texto manualmente.", "warn");
            }
          }}
        >
          <Copy className="size-4" aria-hidden /> Copiar
        </Button>
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Excluir conta">
        <div className="mb-4 flex gap-3 text-sm text-muted">
          <UserRound className="size-5 shrink-0 text-bad" aria-hidden />
          <p>
            Isso apaga sua conta, favoritos, alertas, comparações, pesquisas e preferências salvos neste navegador. Esta ação não pode ser
            desfeita.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => setDeleteOpen(false)}>Cancelar</Button>
          <Button
            variant="danger"
            loading={deleting}
            onClick={async () => {
              setDeleting(true);
              const r = await deleteAccount();
              setDeleting(false);
              if (!r.ok) return toast(r.message ?? "Erro ao excluir", "warn");
              setDeleteOpen(false);
              toast("Conta e dados excluídos", "info");
              router.push(ROUTES.home);
            }}
          >
            Excluir definitivamente
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
