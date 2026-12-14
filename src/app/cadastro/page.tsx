import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import SignupView from "@/views/SignupView";

export const metadata: Metadata = { title: "Criar conta" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SignupView />
    </Suspense>
  );
}
