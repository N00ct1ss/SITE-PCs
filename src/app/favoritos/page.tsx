import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import FavoritesView from "@/views/FavoritesView";

export const metadata: Metadata = { title: "Favoritos" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FavoritesView />
    </Suspense>
  );
}
