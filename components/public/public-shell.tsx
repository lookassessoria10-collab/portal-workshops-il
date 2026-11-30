import Image from "next/image";
import Link from "next/link";
import { AudiencePageView } from "@/components/public/audience-tracker";
import type { AudiencePageType } from "@/lib/audience/classify";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";
import { cn } from "@/lib/utils";

export function PublicShell({
  children,
  audience,
  overlayHeader = false,
  reserveBottomBar = false
}: {
  children: React.ReactNode;
  audience?: { pageType: AudiencePageType; workshopId?: string | null };
  // Na página inicial o cabeçalho de vidro escuro fica sobre a foto de abertura.
  overlayHeader?: boolean;
  // Reserva espaço no rodapé para a barra fixa de inscrição no celular.
  reserveBottomBar?: boolean;
}) {
  const audienceEnabled = isAudienceCollectionEnabled();
  const pageType = audience?.pageType ?? "other";
  const workshopId = audience?.workshopId ?? null;
  const navLink =
    "rounded-full px-4 py-2 transition-colors duration-200 focus-ring motion-reduce:transition-none";
  return (
    <div className="min-h-screen bg-il-cream text-il-black">
      <AudiencePageView
        key={`${pageType}:${workshopId ?? ""}`}
        enabled={audienceEnabled}
        pageType={pageType}
        workshopId={workshopId}
      />
      <header
        className={cn(
          "sticky top-0 z-30 border-b no-print",
          overlayHeader ? "glass-dark text-white" : "glass-light border-il-line/80 text-il-black"
        )}
      >
        <div className="container-page flex min-h-[70px] items-center justify-between gap-4">
          <Link href="/" className="focus-ring flex items-center gap-3 rounded-md">
            <Image
              src={overlayHeader ? "/il-logo-white.png" : "/il-logo-black.png"}
              alt="IL Distribuidora"
              width={454}
              height={566}
              priority
              className="h-10 w-auto sm:h-11"
            />
            <span className="whitespace-nowrap text-base font-black uppercase tracking-tight sm:text-2xl">IL Distribuidora</span>
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1 text-sm font-semibold sm:text-base">
            <Link
              href="/#workshops"
              className={cn(
                navLink,
                overlayHeader
                  ? "bg-white/10 text-il-gold ring-1 ring-il-gold/60 hover:bg-white/20"
                  : "bg-il-cream text-il-goldDark ring-1 ring-il-gold hover:bg-il-gold/25"
              )}
            >
              Workshops
            </Link>
            <Link href="/#como-funciona" className={cn(navLink, "hidden md:inline-flex", overlayHeader ? "hover:bg-white/10" : "hover:bg-il-mist")}>
              Como funciona
            </Link>
            <Link href="/politica-de-privacidade" className={cn(navLink, "hidden md:inline-flex", overlayHeader ? "hover:bg-white/10" : "hover:bg-il-mist")}>
              Contato
            </Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className={cn("mt-16 border-t border-il-line bg-il-black text-white", reserveBottomBar && "pb-24 lg:pb-0")}>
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
