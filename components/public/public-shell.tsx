import Image from "next/image";
import Link from "next/link";
import { AudiencePageView } from "@/components/public/audience-tracker";
import type { AudiencePageType } from "@/lib/audience/classify";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";

export function PublicShell({
  children,
  audience
}: {
  children: React.ReactNode;
  audience?: { pageType: AudiencePageType; workshopId?: string | null };
}) {
  const audienceEnabled = isAudienceCollectionEnabled();
  const pageType = audience?.pageType ?? "other";
  const workshopId = audience?.workshopId ?? null;
  return (
    <div className="min-h-screen bg-il-cream text-il-black">
      <AudiencePageView
        key={`${pageType}:${workshopId ?? ""}`}
        enabled={audienceEnabled}
        pageType={pageType}
        workshopId={workshopId}
      />
      <header className="sticky top-0 z-30 border-b border-il-line bg-white/95 backdrop-blur no-print">
        <div className="container-page flex min-h-[70px] items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/il-logo-black.png"
              alt="IL Distribuidora"
              width={454}
              height={566}
              priority
              className="h-11 w-auto"
            />
            <span className="text-xl font-black uppercase tracking-tight sm:text-2xl">IL Distribuidora</span>
          </Link>
          <nav className="hidden items-center gap-12 text-base font-semibold md:flex">
            <Link href="/#workshops" className="border-b-4 border-il-gold py-6 text-il-goldDark">Workshops</Link>
            <Link href="/#como-funciona" className="py-6">Como funciona</Link>
            <Link href="/politica-de-privacidade" className="py-6">Contato</Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className="mt-16 border-t border-il-line bg-il-black text-white">
        <div className="container-page grid gap-8 py-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="mb-4 flex items-center gap-4">
              <Image
                src="/il-logo-white.png"
                alt="IL Distribuidora"
                width={454}
                height={566}
                className="h-20 w-auto"
              />
              <strong className="text-lg uppercase tracking-wide">IL Distribuidora</strong>
            </div>
            <p className="max-w-xl text-sm text-neutral-300">
              Portal oficial para divulgação, inscrições e acompanhamento de workshops. A vaga é
              confirmada somente após contato da equipe pelo WhatsApp informado.
            </p>
          </div>
          <div className="text-sm">
            <strong>Canais oficiais</strong>
            <p className="mt-2 text-neutral-300">Atendimento por unidade e WhatsApp conforme cadastro interno.</p>
          </div>
          <div className="text-sm">
            <strong>Links</strong>
            <div className="mt-2 grid gap-2 text-neutral-300">
              <Link href="/#workshops">Workshops</Link>
              <Link href="/politica-de-privacidade">Política de privacidade</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
