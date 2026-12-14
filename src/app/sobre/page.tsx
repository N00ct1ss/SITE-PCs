import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import AboutView from "@/views/AboutView";

export const metadata: Metadata = { title: "Sobre nós" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AboutView />
    </Suspense>
  );
}
