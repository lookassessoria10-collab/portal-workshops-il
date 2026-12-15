import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { educationSignOutAction } from "@/app/actions/education-auth";
import { InternalNavLink } from "@/components/internal/internal-nav-link";
import { firstName } from "@/lib/utils";

const links: Array<[string, string]> = [
  ["/educacao/inicio", "Início"],
  ["/educacao/experiencias", "Experiências"],
  ["/educacao/meus-estudos", "Meus estudos"],
  ["/educacao/favoritos", "Favoritos"],
  ["/educacao/perfil", "Perfil"]
];

// Moldura da área do aluno: mesma identidade (vidro claro, preto e dourado), navegação própria.
export function EducationShell({ children, name }: { children: React.ReactNode; name: string }) {
  return (
    <div className="relative isolate min-h-screen text-il-black">
      <div aria-hidden className="lg-ambient" />
      <a href="#conteudo" className="focus-ring sr-only rounded-full bg-il-black px-4 py-2 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">
        Ir para o conteúdo
      </a>
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-4">
        <div className="lg-panel lg-sheen mx-auto max-w-7xl rounded-[1.75rem]">
          <div className="flex min-h-14 items-center justify-between gap-3 py-1.5 pl-4 pr-2">
            <Link href="/educacao/inicio" className="focus-ring flex items-center gap-3 rounded-full">
              <Image src="/il-logo-black.png" alt="IL Distribuidora" width={454} height={566} className="h-8 w-auto" priority />
              <span className="text-sm font-black uppercase tracking-tight sm:text-base">
                IL <span className="text-il-goldDark">Educação</span>
              </span>
            </Link>
            <nav aria-label="IL Educação" className="hidden items-center gap-1 lg:flex">
              {links.map(([href, label]) => (
                <InternalNavLink key={href} href={href} variant="pill">{label}</InternalNavLink>
              ))}
            </nav>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden rounded-full bg-white/70 px-3 py-1.5 font-semibold ring-1 ring-white sm:block">{firstName(name)}</span>
              <form action={educationSignOutAction}>
                <button className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full px-4 font-bold transition-colors duration-200 hover:bg-white/80 motion-reduce:transition-none">
                  <LogOut className="h-4 w-4" aria-hidden />
                  Sair
                </button>
              </form>
            </div>
          </div>
          <nav aria-label="IL Educação" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:hidden">
            {links.map(([href, label]) => (
              <InternalNavLink key={href} href={href} variant="pill">{label}</InternalNavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="conteudo" className="container-page py-8 lg:py-10">{children}</main>
      <footer className="container-page pb-10 text-xs leading-5 text-neutral-500">
        Ambiente exclusivamente educacional. Simulações usam situações e pacientes fictícios e não substituem formação prática supervisionada.{" "}
        <Link href="/educacao/termos" className="focus-ring rounded underline underline-offset-4">Termos</Link> ·{" "}
        <Link href="/educacao/privacidade" className="focus-ring rounded underline underline-offset-4">Privacidade</Link> ·{" "}
        <Link href="/" className="focus-ring rounded underline underline-offset-4">Workshops</Link>
      </footer>
    </div>
  );
}
