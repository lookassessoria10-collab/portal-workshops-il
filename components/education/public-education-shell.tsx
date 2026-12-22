import Link from "next/link";
import { AudiencePageView } from "@/components/public/audience-tracker";
import { EduBrand } from "@/components/education/brand";
import { EduRoot } from "@/components/education/edu-root";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";

// Moldura das páginas abertas da IL Educação (apresentação e conta).
export function PublicEducationShell({ children, trackAudience = false, showSignIn = true }: { children: React.ReactNode; trackAudience?: boolean; showSignIn?: boolean }) {
  return (
    <EduRoot className="flex flex-col">
      <AudiencePageView key="other:" enabled={trackAudience && isAudienceCollectionEnabled()} pageType="other" workshopId={null} />
      <a href="#conteudo" className="focus-ring sr-only rounded-lg bg-edu-ink px-4 py-2 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">
        Ir para o conteúdo
      </a>
      <header className="sticky top-0 z-30 border-b border-edu-line bg-white">
        <div className="edu-gutter flex min-h-[4.5rem] items-center justify-between gap-4">
          <EduBrand href="/educacao" />
          <nav aria-label="Principal" className="flex items-center gap-1 text-[0.9375rem] font-semibold sm:gap-2">
            <Link href="/educacao#formatos" className="focus-ring hidden min-h-11 items-center rounded-lg px-3 hover:text-edu-red md:inline-flex">Formatos</Link>
            <Link href="/educacao#acesso" className="focus-ring hidden min-h-11 items-center rounded-lg px-3 hover:text-edu-red md:inline-flex">Como acessar</Link>
            <Link href="/" className="focus-ring hidden min-h-11 items-center rounded-lg px-3 min-[380px]:inline-flex hover:text-edu-red">Workshops</Link>
            {showSignIn && <Link href="/educacao/entrar" className="focus-ring edu-btn !min-h-11">Entrar</Link>}
          </nav>
        </div>
      </header>
      <main id="conteudo" className="flex-1">{children}</main>
      <footer className="edu-dark bg-edu-ink text-white">
        <div className="edu-gutter flex flex-col gap-8 py-12 md:flex-row md:items-end md:justify-between">
          <div>
            <EduBrand href="/educacao" dark />
            <p className="mt-4 max-w-md text-[0.9375rem] text-white/75">Ambiente educacional da IL Distribuidora para profissionais e estudantes da estética.</p>
          </div>
          <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-3 text-[0.9375rem] font-semibold">
            <Link href="/" className="focus-ring rounded hover:underline">Workshops</Link>
            <Link href="/educacao/termos" className="focus-ring rounded hover:underline">Termos de uso</Link>
            <Link href="/educacao/privacidade" className="focus-ring rounded hover:underline">Privacidade</Link>
          </nav>
        </div>
      </footer>
    </EduRoot>
  );
}
