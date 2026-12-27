"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Heart, LayoutGrid, Scale, ScanSearch, Tag, User } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { SearchBar } from "@/components/search/SearchBar";
import { buttonClass, cx } from "@/components/ui";
import { CATEGORIES } from "@/lib/categories";
import { ROUTES, searchHref } from "@/lib/routes";
import { useCompare, useFavorites } from "@/lib/store";

export function Logo() {
  return (
    <Link href={ROUTES.home} className="group flex shrink-0 items-center gap-2.5" aria-label="PC FINDER, página inicial">
      <span className="relative grid size-8 place-items-center rounded-md border border-accent/40 bg-gradient-to-b from-accent to-accent-strong text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_4px_16px_-6px_rgb(139_92_246/0.9)]">
        <ScanSearch className="size-[17px]" strokeWidth={2.2} aria-hidden />
      </span>
      <span className="font-display text-[17px] font-semibold tracking-[-0.03em]">
        PC<span className="text-accent-soft">FINDER</span>
      </span>
    </Link>
  );
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return <span className="num absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white ring-2 ring-bg">{n}</span>;
}

export function Header() {
  const pathname = usePathname();
  const favorites = useFavorites();
  const compare = useCompare();
  const { status, user } = useAuth();
  const nav = [
    { href: ROUTES.categories, label: "Categorias", icon: LayoutGrid, count: 0 },
    { href: searchHref({ ordem: "custo-beneficio" }), label: "Ofertas", icon: Tag, count: 0, match: ROUTES.search },
    { href: ROUTES.favorites, label: "Favoritos", icon: Heart, count: favorites.length },
    { href: ROUTES.compare, label: "Comparar", icon: Scale, count: compare.length },
  ];
  const isHome = pathname === ROUTES.home;

  return (
    <header className="pt-safe sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <div className="mx-auto hidden w-full max-w-2xl min-w-0 flex-1 md:block">
          <SearchBar />
        </div>
        <nav aria-label="Principal" className="hidden items-center md:flex">
          {nav.map(({ href, label, icon: Icon, count, match }) => {
            const active = pathname === (match ?? href.split("?")[0]);
            return (
              <Link
                key={label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition",
                  active ? "text-ink" : "text-muted hover:bg-surface-2 hover:text-ink",
                )}
                title={label}
                aria-label={count ? `${label} (${count})` : label}
              >
                <span className="relative">
                  <Icon className="size-[18px]" strokeWidth={1.8} aria-hidden />
                  <Count n={count} />
                </span>
                <span className="hidden 2xl:inline">{label}</span>
                {active && <span className="absolute inset-x-2.5 -bottom-[14px] h-px bg-accent" aria-hidden />}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0 md:border-l md:border-line md:pl-4">
          {status === "authenticated" && user ? (
            <Link href={ROUTES.profile} className="flex h-9 max-w-40 items-center gap-2 rounded-md pl-1 pr-2.5 text-[13px] font-medium text-ink transition hover:bg-surface-2" title="Meu perfil">
              <span className="grid size-7 place-items-center rounded-full bg-accent/15 text-[12px] font-semibold uppercase text-accent-soft ring-1 ring-accent/30">
                {user.name.trim().charAt(0) || <User className="size-3.5" aria-hidden />}
              </span>
              <span className="truncate">{user.name.split(" ")[0]}</span>
            </Link>
          ) : (
            <>
              <Link href={ROUTES.login} className={buttonClass("ghost", "sm")}>
                Entrar
              </Link>
              <Link href={ROUTES.signup} className={buttonClass("primary", "sm", "hidden sm:inline-flex")}>
                Criar conta
              </Link>
            </>
          )}
        </div>
      </div>
      <Suspense fallback={null}>
        <CategoryStrip />
      </Suspense>
      {!isHome && (
        <div className="px-4 pb-3 md:hidden">
          <SearchBar />
        </div>
      )}
    </header>
  );
}

/** Faixa de categorias abaixo do cabeçalho (desktop). */
function CategoryStrip() {
  const pathname = usePathname();
  const params = useSearchParams();
  const current = pathname === ROUTES.search ? params.get("cat") : null;
  return (
    <nav aria-label="Categorias" className="hidden border-t border-line/70 md:block">
      <ul className="scrollbar-none mx-auto flex h-10 max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
        <li>
          <Link href={ROUTES.categories} className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium text-ink hover:bg-surface-2">
            <LayoutGrid className="size-3.5 text-accent-soft" aria-hidden /> Todas
          </Link>
        </li>
        <li aria-hidden className="mx-1 h-4 w-px bg-line" />
        {CATEGORIES.map((c) => (
          <li key={c.id} className="shrink-0">
            <Link
              href={searchHref({ cat: c.id })}
              aria-current={current === c.id ? "page" : undefined}
              className={cx(
                "flex h-7 items-center rounded-md px-2 text-[12.5px] transition",
                current === c.id ? "bg-accent/12 text-accent-soft" : "text-muted hover:bg-surface-2 hover:text-ink",
              )}
            >
              {c.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
