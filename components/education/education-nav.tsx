"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Heart, House, Route, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  { href: "/educacao/inicio", label: "Início", icon: House },
  { href: "/educacao/experiencias", label: "Explorar", icon: Compass },
  { href: "/educacao/meus-estudos", label: "Meus estudos", icon: Route },
  { href: "/educacao/favoritos", label: "Favoritos", icon: Heart },
  { href: "/educacao/perfil", label: "Perfil", icon: UserRound }
];

// Uma navegação só: coluna à esquerda no computador, barra ao alcance do polegar no celular.
export function EducationNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="IL Educação"
      className="edu-chrome fixed inset-x-0 bottom-0 z-30 border-t border-edu-line bg-white pb-[env(safe-area-inset-bottom,0px)] lg:static lg:border-0 lg:pb-0"
    >
      <ul className="grid grid-cols-5 lg:grid-cols-1 lg:gap-1">
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-ring flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-center text-[0.8125rem] font-semibold leading-none transition-colors duration-200 lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-xl lg:px-3.5 lg:text-base",
                  active ? "text-edu-red lg:bg-edu-ink lg:text-white" : "text-edu-stone hover:text-edu-ink lg:hover:bg-edu-fog"
                )}
              >
                <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.6 : 2} aria-hidden />
                <span className="lg:hidden">{label === "Meus estudos" ? "Estudos" : label}</span>
                <span className="hidden lg:inline">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
