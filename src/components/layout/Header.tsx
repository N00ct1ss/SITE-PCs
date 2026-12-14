"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, LayoutGrid, Scale, ScanSearch, Tag, User } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { SearchBar } from "@/components/search/SearchBar";
import { buttonClass, cx } from "@/components/ui";
import { ROUTES, searchHref } from "@/lib/routes";
import { useCompare, useFavorites } from "@/lib/store";

export function Logo() {
  return (
    <Link href={ROUTES.home} className="flex shrink-0 items-center gap-2 font-display text-lg font-bold tracking-tight" aria-label="PC FINDER, página inicial">
      <span className="grid size-8 place-items-center rounded-lg bg-accent text-white shadow-[0_6px_18px_-6px_rgb(139_92_246/0.9)]">
        <ScanSearch className="size-[18px]" aria-hidden />
      </span>
      <span>
        PC <span className="text-accent-soft">FINDER</span>
      </span>
    </Link>
  );
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return <span className="ml-0.5 rounded-full bg-accent px-1.5 text-[11px] font-semibold leading-[18px] text-white">{n}</span>;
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
    <header className="pt-safe sticky top-0 z-40 border-b border-line/80 bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Logo />
        <div className={cx("min-w-0 flex-1", "hidden md:block")}>
          <SearchBar />
        </div>
        <nav aria-label="Principal" className="ml-auto hidden items-center gap-0.5 md:flex">
          {nav.map(({ href, label, icon: Icon, count, match }) => {
            const active = pathname === (match ?? href.split("?")[0]);
            return (
              <Link
                key={label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition",
                  active ? "bg-surface-2 text-ink" : "text-muted hover:bg-surface-2 hover:text-ink",
                )}
                title={label}
              >
                <Icon className="size-4" aria-hidden />
                <span className="hidden lg:inline">{label}</span>
                <Count n={count} />
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-1">
          {status === "authenticated" && user ? (
            <Link href={ROUTES.profile} className={buttonClass("secondary", "sm", "max-w-40")} title="Meu perfil">
              <User className="size-4" aria-hidden />
              <span className="truncate">{user.name.split(" ")[0]}</span>
            </Link>
          ) : (
            <>
              <Link href={ROUTES.login} className={buttonClass("ghost", "sm")}>
                Entrar
              </Link>
              <Link href={ROUTES.signup} className={buttonClass("primary", "sm")}>
                Cadastrar
              </Link>
            </>
          )}
        </div>
      </div>
      {!isHome && (
        <div className="px-4 pb-3 md:hidden">
          <SearchBar />
        </div>
      )}
    </header>
  );
}
