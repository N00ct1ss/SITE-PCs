import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import CategoriesView from "@/views/CategoriesView";

export const metadata: Metadata = { title: "Categorias" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CategoriesView />
    </Suspense>
  );
}
