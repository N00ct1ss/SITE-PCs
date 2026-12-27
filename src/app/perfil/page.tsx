import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui";
import ProfileView from "@/views/ProfileView";

export const metadata: Metadata = { title: "Meu perfil" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfileView />
    </Suspense>
  );
}
