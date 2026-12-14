"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, House, Scale, Search, User } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { cx } from "@/components/ui";
import { ROUTES } from "@/lib/routes";
import { useCompare, useFavorites } from "@/lib/store";

export function MobileNav() {
  const pathname = usePathname();
  const favorites = useFavorites();
  const compare = useCompare();
  const { status } = useAuth();
  const items = [
    { href: ROUTES.home, label: "Início", icon: House, count: 0 },
    { href: ROUTES.search, label: "Buscar", icon: Search, count: 0 },
    { href: ROUTES.favorites, label: "Favoritos", icon: Heart, count: favorites.length },
    { href: ROUTES.compare, label: "Comparar", icon: Scale, count: compare.length },
    { href: status === "authenticated" ? ROUTES.profile : ROUTES.login, label: "Conta", icon: User, count: 0, also: [ROUTES.profile, ROUTES.login, ROUTES.signup] },
  ];
  return (
    <nav aria-label="Navegação inferior" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/92 backdrop-blur-xl md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {items.map(({ href, label, icon: Icon, count, also }) => {
          const active = pathname === href || Boolean(also?.includes(pathname as never));
          return (
            <li key={label}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-accent-soft" : "text-muted")}
              >
                <Icon className={cx("size-5", active && "fill-accent/20")} aria-hidden />
                {label}
                {count > 0 && (
                  <span className="absolute right-[calc(50%-20px)] top-2 rounded-full bg-accent px-1.5 text-[10px] font-semibold leading-4 text-white">{count}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
