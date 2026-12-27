import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import ContactView from "@/views/ContactView";

export const metadata: Metadata = { title: "Contato" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ContactView />
    </Suspense>
  );
}
