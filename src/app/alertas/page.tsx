import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import AlertsView from "@/views/AlertsView";

export const metadata: Metadata = { title: "Alertas de preço" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AlertsView />
    </Suspense>
  );
}
