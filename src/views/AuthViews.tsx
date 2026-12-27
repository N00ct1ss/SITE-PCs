"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button, Field, Notice, PageSkeleton, Panel, inputClass } from "@/components/ui";
import { ROUTES, safeNext } from "@/lib/routes";
import { LIMITS, validateEmail, validateName, validatePassword } from "@/lib/validation";

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  const { mode } = useAuth();
  return (
    <div className="mx-auto max-w-md pb-6">
      <div className="mb-6 text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-accent/12 text-accent-soft">
          <LockKeyhole className="size-6" aria-hidden />
        </span>
        <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-muted">{subtitle}</p>
      </div>
      <Panel className="p-5 sm:p-6">{children}</Panel>
      <p className="mt-4 text-center text-sm text-muted">{footer}</p>
      {mode === "local" ? (
        <Notice className="mt-5" title="Conta local">
          O login online (Supabase) ainda não foi configurado. Sua conta fica salva apenas neste navegador, com a senha protegida por hash, e
          nenhum dado é enviado a servidores.
        </Notice>
      ) : (
        <Notice className="mt-5" title="Conta protegida">
          Autenticação pelo Supabase. Coletamos apenas nome e e-mail — veja a{" "}
          <Link href={ROUTES.privacy} className="text-accent-soft hover:underline">
            Política de privacidade
          </Link>
          .
        </Notice>
      )}
    </div>
  );
}

function useRedirectIfLoggedIn() {
  const { status } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  useEffect(() => {
    if (status === "authenticated") router.replace(next);
  }, [status, next, router]);
  return { status, next };
}

export function LoginView() {
  const { signIn } = useAuth();
  const toast = useToast();
  const { status, next } = useRedirectIfLoggedIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (status !== "anonymous") return <PageSkeleton />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const emailError = validateEmail(email);
    if (emailError || !password) return setError(emailError ?? "Informe sua senha.");
    setLoading(true);
    const r = await signIn({ email, password });
    setLoading(false);
    if (!r.ok) return setError(r.message ?? "Não foi possível entrar.");
    toast("Bem-vindo de volta!");
  };

  return (
    <AuthShell
      title="Entrar"
      subtitle="Acesse seus favoritos, alertas e comparações."
      footer={
        <>
          Ainda não tem conta?{" "}
          <Link href={`${ROUTES.signup}${next !== ROUTES.profile ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-accent-soft hover:underline">
            Cadastre-se
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="E-mail">
          {(a) => <input {...a} type="email" autoComplete="email" className={inputClass} maxLength={LIMITS.email} value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Senha">
          {(a) => (
            <input {...a} type="password" autoComplete="current-password" className={inputClass} maxLength={LIMITS.password} value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        {error && (
          <p className="text-sm text-bad" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" size="lg" loading={loading}>
          Entrar
        </Button>
      </form>
    </AuthShell>
  );
}

export function SignupView() {
  const { signUp } = useAuth();
  const toast = useToast();
  const { status, next } = useRedirectIfLoggedIn();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (status !== "anonymous") return <PageSkeleton />;

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
      confirm: form.confirm !== form.password ? "As senhas não coincidem." : null,
      consent: consent ? null : "É preciso aceitar os termos e a política de privacidade.",
      form: null as string | null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setLoading(true);
    const r = await signUp({ name: form.name, email: form.email, password: form.password });
    setLoading(false);
    if (!r.ok) return setErrors({ form: r.message ?? "Não foi possível criar a conta." });
    if (r.message) setInfo(r.message);
    else toast("Conta criada!");
  };

  return (
    <AuthShell
      title="Criar conta"
      subtitle="Salve favoritos, comparações e alertas de preço."
      footer={
        <>
          Já tem conta?{" "}
          <Link href={`${ROUTES.login}${next !== ROUTES.profile ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-accent-soft hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      {info ? (
        <Notice title="Quase lá">{info}</Notice>
      ) : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="Nome" error={errors.name}>
            {(a) => <input {...a} autoComplete="name" className={inputClass} maxLength={LIMITS.name} value={form.name} onChange={set("name")} />}
          </Field>
          <Field label="E-mail" error={errors.email}>
            {(a) => <input {...a} type="email" autoComplete="email" className={inputClass} maxLength={LIMITS.email} value={form.email} onChange={set("email")} />}
          </Field>
          <Field label="Senha" error={errors.password} hint="Mínimo de 8 caracteres, com letras e números.">
            {(a) => <input {...a} type="password" autoComplete="new-password" className={inputClass} maxLength={LIMITS.password} value={form.password} onChange={set("password")} />}
          </Field>
          <Field label="Confirmar senha" error={errors.confirm}>
            {(a) => <input {...a} type="password" autoComplete="new-password" className={inputClass} maxLength={LIMITS.password} value={form.confirm} onChange={set("confirm")} />}
          </Field>
          <label className="flex items-start gap-3 text-sm text-muted">
            <input type="checkbox" className="mt-0.5 size-4 accent-[#8b5cf6]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              Li e aceito os{" "}
              <Link href={ROUTES.terms} className="text-accent-soft hover:underline">
                Termos de uso
              </Link>{" "}
              e a{" "}
              <Link href={ROUTES.privacy} className="text-accent-soft hover:underline">
                Política de privacidade
              </Link>
              .
            </span>
          </label>
          {errors.consent && <p className="-mt-2 text-sm text-bad">{errors.consent}</p>}
          {errors.form && (
            <p className="text-sm text-bad" role="alert">
              {errors.form}
            </p>
          )}
          <Button type="submit" variant="primary" size="lg" loading={loading}>
            Criar conta
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
