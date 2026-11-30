import type { Metadata } from "next";
import "./globals.css";

function getMetadataBase() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  try {
    return new URL(siteUrl);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: {
    default: "Portal de Workshops da IL Distribuidora",
    template: "%s | IL Distribuidora"
  },
  description:
    "Encontre workshops da IL Distribuidora, faça sua inscrição e acompanhe a confirmação pela equipe.",
  openGraph: {
    title: "Portal de Workshops da IL Distribuidora",
    description:
      "Workshops, inscrições e confirmação humana pelo WhatsApp em um só portal.",
    type: "website",
    locale: "pt_BR"
  },
  robots: {
    index: true,
    follow: true
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
