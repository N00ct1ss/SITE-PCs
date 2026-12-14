import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { Logo } from "./Header";

const LINKS = [
  { href: ROUTES.about, label: "Sobre nós" },
  { href: ROUTES.contact, label: "Contato" },
  { href: ROUTES.privacy, label: "Privacidade" },
  { href: ROUTES.terms, label: "Termos de uso" },
  { href: ROUTES.plans, label: "Planos" },
  { href: ROUTES.integrations, label: "Integrações" },
  { href: ROUTES.alerts, label: "Alertas de preço" },
  { href: ROUTES.categories, label: "Categorias" },
];

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-surface/60 pb-24 md:pb-0">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.2fr_2fr]">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-muted">Encontre. Compare. Economize.</p>
        </div>
        <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-4">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-muted hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-sm text-muted sm:flex-row sm:justify-between">
          <p>PC FINDER — Uma plataforma desenvolvida pela THE NOC | TECH.</p>
          <p className="text-faint">Versão de demonstração: produtos com preços ilustrativos.</p>
        </div>
      </div>
    </footer>
  );
}
