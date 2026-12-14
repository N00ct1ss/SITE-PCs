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
        <Search className={cx("pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint", hero ? "size-5" : "size-4")} aria-hidden />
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
            "w-full rounded-xl border border-line bg-surface-2 text-base text-ink placeholder:text-faint transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25",
            hero ? "h-14 pl-11 pr-4 sm:text-[17px]" : "h-11 pl-10 pr-3 sm:text-[15px]",
          )}
        />
      </label>
      <button type="submit" className={buttonClass("primary", hero ? "lg" : "md", hero ? "h-14 px-6" : "px-3.5 md:px-4")} aria-label="Buscar ofertas">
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
