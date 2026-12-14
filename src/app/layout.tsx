import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppFrame } from "@/components/layout/AppFrame";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PC FINDER — Encontre. Compare. Economize.", template: "%s · PC FINDER" },
  description:
    "Buscador inteligente de produtos de tecnologia: pesquise em linguagem natural, compare preços, ofertas novas e usadas e salve favoritos. Uma plataforma desenvolvida pela THE NOC | TECH.",
  applicationName: "PC FINDER",
  openGraph: {
    title: "PC FINDER — Encontre. Compare. Economize.",
    description: "Compare ofertas de tecnologia em um só lugar.",
    locale: "pt_BR",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#07070b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
        />
      </head>
      <body>
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
