import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import LoginView from "@/views/LoginView";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoginView />
    </Suspense>
  );
}
