"use client";

import { useState, type FormEvent } from "react";
import { Mail, Send } from "lucide-react";
import { Button, Field, Notice, PageTitle, Panel, inputClass, textareaClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase/client";
import { sanitizeInput } from "@/lib/text";
import { LIMITS, validateEmail, validateName } from "@/lib/validation";

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
const SUBJECTS = ["Dúvida", "Sugestão", "Parceria ou integração", "Privacidade (LGPD)", "Outro"];

type Channel = "supabase" | "email" | "none";

export default function ContactView() {
  const channel: Channel = getSupabase() ? "supabase" : CONTACT_EMAIL ? "email" : "none";
  const [form, setForm] = useState({ name: "", email: "", subject: SUBJECTS[0], message: "" });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<null | "sent" | "mailto">(null);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const message = sanitizeInput(form.message, LIMITS.message);
    const next = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      message: message.length < 10 ? "Escreva pelo menos 10 caracteres." : null,
      consent: consent ? null : "Autorize o uso dos dados para responder sua mensagem.",
      form: null as string | null,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const payload = { name: sanitizeInput(form.name, LIMITS.name), email: form.email.trim(), subject: form.subject, message };
    if (channel === "supabase") {
      setSending(true);
      const { error } = await getSupabase()!.from("contact_messages").insert(payload);
      setSending(false);
      if (error) return setErrors({ form: "Não foi possível enviar agora. Tente novamente em instantes." });
      setDone("sent");
    } else if (channel === "email") {
      const href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`[PC FINDER] ${payload.subject}`)}&body=${encodeURIComponent(
        `${payload.message}\n\n— ${payload.name} (${payload.email})`,
      )}`;
      window.location.href = href;
      setDone("mailto");
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-6">
      <PageTitle title="Contato" subtitle="Dúvidas, sugestões, parcerias com lojas ou pedidos sobre seus dados." />
      {channel === "none" && (
        <Notice tone="warn" title="Canal de mensagens ainda não configurado">
          Nesta versão o envio está desativado: nenhuma mensagem seria entregue. Ele é ativado ao configurar o Supabase (tabela
          contact_messages) ou um e-mail de contato (NEXT_PUBLIC_CONTACT_EMAIL).
        </Notice>
      )}
      {channel === "email" && (
        <Notice title="Envio pelo seu e-mail">
          Ao enviar, abriremos seu aplicativo de e-mail com a mensagem pronta para <strong className="text-ink">{CONTACT_EMAIL}</strong>.
        </Notice>
      )}
      <Panel className="p-5 sm:p-6">
        {done === "sent" ? (
          <div className="py-6 text-center">
            <Send className="mx-auto mb-3 size-8 text-ok" aria-hidden />
            <p className="font-display text-lg font-semibold">Mensagem enviada</p>
            <p className="mt-1 text-sm text-muted">Recebemos sua mensagem e responderemos no e-mail informado.</p>
          </div>
        ) : done === "mailto" ? (
          <div className="py-6 text-center">
            <Mail className="mx-auto mb-3 size-8 text-accent-soft" aria-hidden />
            <p className="font-display text-lg font-semibold">Abrimos seu aplicativo de e-mail</p>
            <p className="mt-1 text-sm text-muted">
              Confira e envie por lá. Se nada abriu, escreva para <strong className="text-ink">{CONTACT_EMAIL}</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" error={errors.name}>
                {(a) => <input {...a} autoComplete="name" className={inputClass} maxLength={LIMITS.name} value={form.name} onChange={set("name")} />}
              </Field>
              <Field label="E-mail" error={errors.email}>
                {(a) => <input {...a} type="email" autoComplete="email" className={inputClass} maxLength={LIMITS.email} value={form.email} onChange={set("email")} />}
              </Field>
            </div>
            <Field label="Assunto">
              {(a) => (
                <select {...a} className={inputClass} value={form.subject} onChange={set("subject")}>
                  {SUBJECTS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Mensagem" error={errors.message} hint={`${form.message.length}/${LIMITS.message}`}>
              {(a) => <textarea {...a} className={textareaClass} maxLength={LIMITS.message} value={form.message} onChange={set("message")} />}
            </Field>
            <label className="flex items-start gap-3 text-sm text-muted">
              <input type="checkbox" className="mt-0.5 size-4 accent-[#8b5cf6]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              Autorizo o uso do meu nome e e-mail apenas para responder esta mensagem.
            </label>
            {errors.consent && <p className="-mt-2 text-sm text-bad">{errors.consent}</p>}
            {errors.form && (
              <p className="text-sm text-bad" role="alert">
                {errors.form}
              </p>
            )}
            <Button type="submit" variant="primary" size="lg" loading={sending} disabled={channel === "none"}>
              <Send className="size-4" aria-hidden /> {channel === "none" ? "Envio indisponível nesta versão" : "Enviar mensagem"}
            </Button>
          </form>
        )}
      </Panel>
    </div>
  );
}
