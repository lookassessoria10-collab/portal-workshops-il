import Image from "next/image";
import Link from "next/link";
import { AudiencePageView } from "@/components/public/audience-tracker";
import { ExitIntent, type ExitContext } from "@/components/public/exit-intent";
import type { AudiencePageType } from "@/lib/audience/classify";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";
import { cn } from "@/lib/utils";

// Altura total do cabeçalho flutuante (margem superior + pílula). A página inicial usa esse
// valor para posicionar a foto de abertura por baixo do vidro.
export const PUBLIC_HEADER_OFFSET = "76px";

export function PublicShell({
  children,
  audience,
  overlayHeader = false,
  reserveBottomBar = false,
  exitContext,
  trackAudience = true,
  showExitIntent = true
}: {
  children: React.ReactNode;
  audience?: { pageType: AudiencePageType; workshopId?: string | null };
  // Na página inicial o cabeçalho de vidro escuro fica sobre a foto de abertura.
  overlayHeader?: boolean;
  // Reserva espaço no rodapé para a barra fixa de inscrição no celular.
  reserveBottomBar?: boolean;
  // Contexto da despedida ("já garantiu sua vaga?") na página de um workshop.
  exitContext?: ExitContext;
  // Páginas de conta (entrar, cadastro, convite) não entram na audiência do portal.
  trackAudience?: boolean;
  // A despedida fala de inscrição em workshops; a área educacional não a exibe.
  showExitIntent?: boolean;
}) {
  const audienceEnabled = trackAudience && isAudienceCollectionEnabled();
  const pageType = audience?.pageType ?? "other";
  const workshopId = audience?.workshopId ?? null;
  const navLink =
    "focus-ring inline-flex min-h-10 items-center rounded-full px-4 transition-colors duration-200 motion-reduce:transition-none";
  return (
    <div className="relative isolate min-h-screen text-il-black">
      <div aria-hidden className="lg-ambient" />
      <AudiencePageView
        key={`${pageType}:${workshopId ?? ""}`}
        enabled={audienceEnabled}
        pageType={pageType}
        workshopId={workshopId}
      />
      {showExitIntent && <ExitIntent context={exitContext} />}
      <header className="sticky top-0 z-30 px-3 pt-3 no-print sm:px-4">
        <div
          className={cn(
            "mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 rounded-full py-2 pl-3 pr-2 sm:pl-5",
            overlayHeader ? "lg-dark lg-sheen bg-[rgba(12,12,12,0.72)]" : "lg-panel lg-sheen"
          )}
        >
          <Link href="/" className="focus-ring flex min-w-0 items-center gap-3 rounded-full">
            <Image
              src={overlayHeader ? "/il-logo-white.png" : "/il-logo-black.png"}
              alt="IL Distribuidora"
              width={454}
              height={566}
              priority
              className="h-9 w-auto sm:h-10"
            />
            <span className="hidden truncate text-base font-black uppercase tracking-tight min-[420px]:inline sm:text-xl">IL Distribuidora</span>
          </Link>
          <nav aria-label="Principal" className="flex shrink-0 items-center gap-1 text-sm font-semibold">
            <Link href="/#como-funciona" className={cn(navLink, "hidden md:inline-flex", overlayHeader ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-il-graphite hover:bg-white/70")}>
              Como funciona
            </Link>
            <Link href="/politica-de-privacidade" className={cn(navLink, "hidden md:inline-flex", overlayHeader ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-il-graphite hover:bg-white/70")}>
              Contato
            </Link>
            <Link
              href="/educacao"
              className={cn(navLink, "px-3 sm:px-4", overlayHeader ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-il-graphite hover:bg-white/70")}
            >
              <span className="sm:hidden">Educação</span>
              <span className="hidden sm:inline">IL Educação</span>
            </Link>
            <Link
              href="/#workshops"
              className={cn(
                navLink,
                "bg-il-gold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] hover:bg-[#d4b27c]"
              )}
            >
              Workshops
            </Link>
          </nav>
        </div>
      </header>
      {children}
      <footer className={cn("mt-20 rounded-t-[2rem] bg-il-black text-white", reserveBottomBar && "pb-24 lg:pb-0")}>
        <div className="container-page grid gap-8 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="mb-4 flex items-center gap-4">
              <Image
                src="/il-logo-white.png"
                alt="IL Distribuidora"
                width={454}
                height={566}
                className="h-16 w-auto"
              />
              <strong className="text-lg uppercase tracking-wide">IL Distribuidora</strong>
            </div>
            <p className="max-w-xl text-sm leading-6 text-neutral-300">
              Portal oficial para divulgação, inscrições e acompanhamento de workshops. A vaga é
              confirmada somente após contato da equipe pelo WhatsApp informado.
            </p>
          </div>
          <div className="lg-dark rounded-lg p-5 text-sm">
            <strong>Canais oficiais</strong>
            <p className="mt-2 text-neutral-300">Atendimento por unidade e WhatsApp conforme cadastro interno.</p>
          </div>
          <div className="lg-dark rounded-lg p-5 text-sm">
            <strong>Links</strong>
            <div className="mt-2 grid gap-2 text-neutral-300">
              <Link href="/#workshops" className="focus-ring rounded hover:text-il-gold">Workshops</Link>
              <Link href="/educacao" className="focus-ring rounded hover:text-il-gold">IL Educação</Link>
              <Link href="/politica-de-privacidade" className="focus-ring rounded hover:text-il-gold">Política de privacidade</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
