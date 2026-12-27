"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { buttonClass, cx } from "@/components/ui";
import { searchHref } from "@/lib/routes";
import { sanitizeInput } from "@/lib/text";
import { LIMITS } from "@/lib/validation";

export const SEARCH_PLACEHOLDER = "Ex.: RTX 4070 até R$ 2.000 ou monitor QHD 180Hz...";

function SearchForm({ hero, initial }: { hero?: boolean; initial: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  useEffect(() => setValue(initial), [initial]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = sanitizeInput(value, LIMITS.query);
    (document.activeElement as HTMLElement | null)?.blur?.();
    router.push(searchHref({ q }));
  };

  return (
    <form role="search" onSubmit={submit} className={cx("flex w-full gap-2", hero && "flex-col sm:flex-row")}>
      <label className="relative flex-1">
        <span className="sr-only">Pesquisar produtos</span>
        <Search className={cx("pointer-events-none absolute top-1/2 -translate-y-1/2 text-faint", hero ? "left-4 size-5" : "left-3.5 size-4")} aria-hidden />
        <input
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={LIMITS.query}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={SEARCH_PLACEHOLDER}
          className={cx(
            "w-full border text-base text-ink placeholder:text-faint transition focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15",
            hero
              ? "h-14 rounded-lg border-line-strong bg-surface pl-12 pr-4 shadow-[0_1px_0_rgb(255_255_255/0.04)_inset,0_20px_50px_-30px_rgb(139_92_246/0.6)] sm:text-[16px]"
              : "h-10 rounded-md border-line bg-surface-2 pl-10 pr-3 hover:border-line-strong sm:text-sm",
          )}
        />
      </label>
      <button type="submit" className={buttonClass("primary", hero ? "lg" : "md", hero ? "h-14 px-7" : "px-3.5 md:px-4")} aria-label="Buscar ofertas">
        {hero ? (
          "Buscar ofertas"
        ) : (
          <>
            <Search className="size-4 lg:hidden" aria-hidden />
            <span className="hidden lg:inline">Buscar ofertas</span>
          </>
        )}
      </button>
    </form>
  );
}

function SearchFormWithParams({ hero }: { hero?: boolean }) {
  const params = useSearchParams();
  return <SearchForm hero={hero} initial={params.get("q") ?? ""} />;
}

export function SearchBar({ hero }: { hero?: boolean }) {
  return (
    <Suspense fallback={<SearchForm hero={hero} initial="" />}>
      <SearchFormWithParams hero={hero} />
    </Suspense>
  );
}
