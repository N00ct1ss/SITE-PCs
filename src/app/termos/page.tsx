import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import TermsView from "@/views/TermsView";

export const metadata: Metadata = { title: "Termos de uso" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TermsView />
    </Suspense>
  );
}
