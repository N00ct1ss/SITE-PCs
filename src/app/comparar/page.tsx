import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import CompareView from "@/views/CompareView";

export const metadata: Metadata = { title: "Comparar produtos" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompareView />
    </Suspense>
  );
}
