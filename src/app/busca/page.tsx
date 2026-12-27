import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import SearchView from "@/views/SearchView";

export const metadata: Metadata = { title: "Resultados de pesquisa" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SearchView />
    </Suspense>
  );
}
