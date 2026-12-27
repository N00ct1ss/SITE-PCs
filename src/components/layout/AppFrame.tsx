"use client";

import type { ReactNode } from "react";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { MobileNav } from "./MobileNav";

/** Estrutura comum a todas as páginas: provedores, cabeçalho, conteúdo, rodapé e navegação móvel. */
export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <div className="flex min-h-dvh flex-col">
          <a
            href="#conteudo"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2"
          >
            Pular para o conteúdo
          </a>
          <Header />
          <main id="conteudo" className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6 sm:pt-8">
            {children}
          </main>
          <Footer />
          <MobileNav />
        </div>
      </ToastProvider>
    </AuthProvider>
  );
}
