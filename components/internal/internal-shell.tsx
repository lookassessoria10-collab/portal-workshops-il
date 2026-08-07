import Link from "next/link";
import { BarChart3, CalendarDays, LogOut, Settings, UsersRound } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import type { Profile } from "@/lib/supabase/types";

export function InternalShell({ children, profile }: { children: React.ReactNode; profile: Profile }) {
  return (
    <div className="min-h-screen bg-il-paper">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-il-graphite bg-il-black text-white lg:block">
        <Link href="/painel" className="block px-7 py-9 text-2xl font-black uppercase tracking-tight">
          IL Distribuidora
        </Link>
        <nav className="grid gap-2 text-base font-semibold">
          <Nav href="/painel" icon={<BarChart3 />} label="Painel" />
          <Nav href="/painel/workshops" icon={<CalendarDays />} label="Workshops" />
          <Nav href="/painel/inscricoes" icon={<UsersRound />} label="Inscrições" />
          <Nav href="/painel/inscricoes" icon={<CalendarDays />} label="Check-in" />
          <Nav href="/painel/relatorios" icon={<BarChart3 />} label="Relatórios" />
          <Nav href="/painel/configuracoes" icon={<Settings />} label="Configurações" />
        </nav>
        <div className="absolute inset-x-0 bottom-0 border-t border-white/10 p-5 text-sm">
          <p className="font-bold">Administrador</p>
          <p className="mt-1 truncate text-neutral-400">{profile.email}</p>
        </div>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-il-line bg-white">
          <div className="flex min-h-16 items-center justify-between px-4 lg:px-8">
            <div className="lg:hidden font-black">IL Distribuidora</div>
            <div className="ml-auto flex items-center gap-3 text-sm">
              <span className="hidden sm:block">
                {profile.fullName} · {profile.role}
              </span>
              <form action={logoutAction}>
                <button className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-md px-3 font-bold">
                  <LogOut className="h-4 w-4" />
                  Sair
                </button>
              </form>
            </div>
          </div>
        </header>
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

function Nav({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link href={href} className="flex items-center gap-4 border-l-4 border-transparent px-6 py-4 text-neutral-200 hover:border-il-accent hover:bg-white/10 hover:text-il-accent">
      <span className="[&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      {label}
    </Link>
  );
}
