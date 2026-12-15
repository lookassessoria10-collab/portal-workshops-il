import Image from "next/image";
import Link from "next/link";
import { BarChart3, CalendarDays, ClipboardCheck, FileBarChart, GraduationCap, LogOut, Megaphone, Settings, UsersRound } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { InternalNavLink } from "@/components/internal/internal-nav-link";
import { roleLabels } from "@/lib/constants";
import type { Profile } from "@/lib/supabase/types";

const mobileLinks: Array<[string, string]> = [
  ["/painel", "Painel"],
  ["/painel/workshops", "Workshops"],
  ["/painel/inscricoes", "Inscrições"],
  ["/painel/relatorios", "Relatórios"],
  ["/painel/anuncios", "Anúncios"],
  ["/painel/educacao", "IL Educação"],
  ["/painel/configuracoes", "Configurações"]
];

export function InternalShell({ children, profile }: { children: React.ReactNode; profile: Profile }) {
  return (
    <div className="relative isolate min-h-screen">
      <div aria-hidden className="lg-ambient" />
      {/* Barra lateral flutuante: vidro escuro com a marca da IL. */}
      <aside className="lg-dark lg-sheen fixed inset-y-3 left-3 z-30 hidden w-60 flex-col overflow-hidden rounded-[2rem] bg-il-black/90 lg:flex">
        <Image
          src="/il-logo-white.png"
          alt=""
          width={454}
          height={566}
          className="pointer-events-none absolute -right-16 top-32 h-52 w-auto opacity-[0.04]"
        />
        <Link href="/painel" className="focus-ring relative mx-3 mt-3 block rounded-[1.5rem] px-4 py-6">
          <Image src="/il-logo-white.png" alt="IL Distribuidora" width={454} height={566} priority className="h-16 w-auto" />
        </Link>
        <nav aria-label="Painel" className="relative grid gap-1 px-3">
          <InternalNavLink href="/painel" variant="sidebar"><BarChart3 aria-hidden />Painel</InternalNavLink>
          <InternalNavLink href="/painel/workshops" variant="sidebar"><CalendarDays aria-hidden />Workshops</InternalNavLink>
          <InternalNavLink href="/painel/inscricoes" variant="sidebar"><UsersRound aria-hidden />Inscrições</InternalNavLink>
          <InternalNavLink href="/painel/inscricoes" variant="sidebar" highlight={false}><ClipboardCheck aria-hidden />Check-in</InternalNavLink>
          <InternalNavLink href="/painel/relatorios" variant="sidebar"><FileBarChart aria-hidden />Relatórios</InternalNavLink>
          <InternalNavLink href="/painel/anuncios" variant="sidebar"><Megaphone aria-hidden />Anúncios</InternalNavLink>
          <InternalNavLink href="/painel/educacao" variant="sidebar"><GraduationCap aria-hidden />IL Educação</InternalNavLink>
          <InternalNavLink href="/painel/configuracoes" variant="sidebar"><Settings aria-hidden />Configurações</InternalNavLink>
        </nav>
        <div className="relative mx-3 mb-3 mt-auto rounded-[1.5rem] bg-white/[0.06] p-4 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          <p className="font-bold">{roleLabels[profile.role] ?? "Equipe"}</p>
          <p className="mt-1 truncate text-neutral-400">{profile.email}</p>
        </div>
      </aside>
      <div className="lg:pl-[16.5rem]">
        <header className="sticky top-0 z-20 px-3 pt-3 lg:px-6">
          <div className="lg-panel lg-sheen rounded-[1.75rem]">
            <div className="flex min-h-14 items-center justify-between gap-3 py-1.5 pl-4 pr-2">
              <Link href="/painel" className="focus-ring flex items-center gap-3 rounded-full font-black lg:hidden">
                <Image src="/il-logo-black.png" alt="IL Distribuidora" width={454} height={566} className="h-8 w-auto" />
                <span className="hidden sm:inline">IL Distribuidora</span>
              </Link>
              <div className="ml-auto flex items-center gap-2 text-sm">
                <span className="hidden rounded-full bg-white/70 px-3 py-1.5 font-semibold ring-1 ring-white sm:block">
                  {profile.fullName} · {roleLabels[profile.role] ?? profile.role}
                </span>
                <form action={logoutAction}>
                  <button className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full px-4 font-bold transition-colors duration-200 hover:bg-white/80 motion-reduce:transition-none">
                    <LogOut className="h-4 w-4" aria-hidden />
                    Sair
                  </button>
                </form>
              </div>
            </div>
            {/* Navegação no celular e tablet (a lateral só aparece a partir de 1024px). */}
            <nav aria-label="Painel" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:hidden">
              {mobileLinks.map(([href, label]) => (
                <InternalNavLink key={href} href={href} variant="pill">
                  {label}
                </InternalNavLink>
              ))}
            </nav>
          </div>
        </header>
        <main className="p-4 lg:px-8 lg:py-6">{children}</main>
      </div>
    </div>
  );
}
