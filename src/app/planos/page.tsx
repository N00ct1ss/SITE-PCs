import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import PlansView from "@/views/PlansView";

export const metadata: Metadata = { title: "Planos" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlansView />
    </Suspense>
  );
}
