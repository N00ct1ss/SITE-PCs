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

const GROUPS: { title: string; links: typeof LINKS }[] = [
  { title: "Produto", links: [LINKS[7], LINKS[6], LINKS[4], LINKS[5]] },
  { title: "Empresa", links: [LINKS[0], LINKS[1]] },
  { title: "Legal", links: [LINKS[2], LINKS[3]] },
];

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line pb-24 md:pb-0">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 grid-cols-3 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="col-span-3 space-y-3 md:col-span-1">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-muted">Compare preços de hardware e tecnologia em várias lojas, em um só lugar.</p>
        </div>
        {GROUPS.map((g) => (
          <nav key={g.title} aria-label={g.title} className="text-sm">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{g.title}</p>
            <ul className="space-y-2">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-muted transition hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 text-xs text-faint sm:flex-row sm:justify-between sm:px-6">
          <p>
            PC FINDER — Uma plataforma desenvolvida pela <span className="text-muted">THE NOC | TECH</span>.
          </p>
          <p>Versão de demonstração: produtos com preços ilustrativos.</p>
        </div>
      </div>
    </footer>
  );
}
