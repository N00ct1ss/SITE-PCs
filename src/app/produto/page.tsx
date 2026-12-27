import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import ProductView from "@/views/ProductView";

export const metadata: Metadata = { title: "Detalhes do produto" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductView />
    </Suspense>
  );
}
