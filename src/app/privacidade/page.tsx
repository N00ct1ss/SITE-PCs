import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import PrivacyView from "@/views/PrivacyView";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PrivacyView />
    </Suspense>
  );
}
