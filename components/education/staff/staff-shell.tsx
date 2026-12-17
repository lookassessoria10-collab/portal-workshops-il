import Image from "next/image";
import Link from "next/link";
import { ClipboardCheck, GraduationCap, Images, LayoutDashboard, LogOut, Shapes } from "lucide-react";
import { educationSignOutAction } from "@/app/actions/education-auth";
import { InternalNavLink } from "@/components/internal/internal-nav-link";
import { educationRoleLabels, type EducationStaffRole } from "@/lib/education/permissions";

// Moldura do painel educacional. Não depende de "profiles": revisores técnicos externos
// entram aqui sem acesso ao restante do painel do portal.
export function EducationStaffShell({ children, roles, email, isInternal }: { children: React.ReactNode; roles: EducationStaffRole[]; email: string | null; isInternal: boolean }) {
  const links: Array<[string, string, React.ReactNode]> = [
    ["/painel/educacao", "Visão geral", <LayoutDashboard key="d" aria-hidden />],
    ["/painel/educacao/experiencias", "Experiências", <Shapes key="e" aria-hidden />],
    ["/painel/educacao/revisoes", "Revisões", <ClipboardCheck key="r" aria-hidden />],
    ["/painel/educacao/midias", "Mídias", <Images key="m" aria-hidden />]
  ];
  return (
    <div className="relative isolate min-h-screen">
      <div aria-hidden className="lg-ambient" />
      <aside className="lg-dark lg-sheen fixed inset-y-3 left-3 z-30 hidden w-60 flex-col overflow-hidden rounded-[2rem] bg-il-black/90 lg:flex">
        <Link href="/painel/educacao" className="focus-ring mx-3 mt-3 flex items-center gap-3 rounded-[1.5rem] px-4 py-6 text-white">
          <Image src="/il-logo-white.png" alt="IL Distribuidora" width={454} height={566} className="h-12 w-auto" />
          <span className="text-sm font-black uppercase leading-tight">IL<br /><span className="text-il-gold">Educação</span></span>
        </Link>
        <nav aria-label="Painel educacional" className="grid gap-1 px-3">
          {links.map(([href, label, icon]) => (
            <InternalNavLink key={href} href={href} variant="sidebar">{icon}{label}</InternalNavLink>
          ))}
          {isInternal && <InternalNavLink href="/painel" variant="sidebar" highlight={false}><GraduationCap aria-hidden />Painel do portal</InternalNavLink>}
        </nav>
        <div className="mx-3 mb-3 mt-auto rounded-[1.5rem] bg-white/[0.06] p-4 text-sm text-white">
          <p className="font-bold">{roles.map((role) => educationRoleLabels[role]).join(" · ")}</p>
          <p className="mt-1 truncate text-neutral-400">{email}</p>
        </div>
      </aside>
      <div className="lg:pl-[16.5rem]">
        <header className="sticky top-0 z-20 px-3 pt-3 lg:px-6">
          <div className="lg-panel lg-sheen rounded-[1.75rem]">
            <div className="flex min-h-14 items-center justify-between gap-3 py-1.5 pl-4 pr-2">
              <span className="font-black lg:hidden">IL Educação · Painel</span>
              <form action={educationSignOutAction} className="ml-auto">
                <button className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold hover:bg-white/80"><LogOut className="h-4 w-4" aria-hidden />Sair</button>
              </form>
            </div>
            <nav aria-label="Painel educacional" className="flex gap-1 overflow-x-auto px-2 pb-2 lg:hidden">
              {links.map(([href, label]) => <InternalNavLink key={href} href={href} variant="pill">{label}</InternalNavLink>)}
            </nav>
          </div>
        </header>
        <main className="p-4 lg:px-8 lg:py-6">{children}</main>
      </div>
    </div>
  );
}
