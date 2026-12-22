import Link from "next/link";
import { LogOut } from "lucide-react";
import { educationSignOutAction } from "@/app/actions/education-auth";
import { EduBrand } from "@/components/education/brand";
import { EducationNav } from "@/components/education/education-nav";
import { EduRoot } from "@/components/education/edu-root";
import { firstName } from "@/lib/utils";

function SignOut({ compact = false }: { compact?: boolean }) {
  return (
    <form action={educationSignOutAction}>
      <button className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold text-edu-stone transition-colors duration-200 hover:bg-edu-fog hover:text-edu-ink">
        <LogOut className="h-5 w-5" aria-hidden />
        <span className={compact ? "sr-only" : undefined}>Sair</span>
      </button>
    </form>
  );
}

// Moldura da área do aluno. Durante uma experiência (data-edu-focus) a moldura some.
export function EducationShell({ children, name }: { children: React.ReactNode; name: string }) {
  return (
    <EduRoot className="edu-shell">
      <a href="#conteudo" className="focus-ring sr-only rounded-lg bg-edu-ink px-4 py-2 text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">
        Ir para o conteúdo
      </a>
      <div className="edu-chrome lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-edu-line lg:bg-white lg:p-5">
        <header className="flex min-h-16 items-center justify-between border-b border-edu-line px-5 lg:mb-6 lg:min-h-12 lg:border-0 lg:px-2">
          <EduBrand href="/educacao/inicio" />
          <div className="-mr-3 lg:hidden"><SignOut compact /></div>
        </header>
        <EducationNav />
        <div className="mt-auto hidden items-center justify-between border-t border-edu-line pl-2 pt-4 lg:flex">
          <span className="truncate font-semibold">{firstName(name)}</span>
          <SignOut />
        </div>
      </div>
      <div className="edu-main pb-20 lg:ml-64 lg:pb-0">
        <main id="conteudo" className="mx-auto w-full max-w-[76rem] px-5 py-8 lg:px-10 lg:py-12">{children}</main>
        <footer className="edu-chrome mx-auto w-full max-w-[76rem] px-5 pb-10 text-sm text-edu-stone lg:px-10">
          <p className="max-w-3xl border-t border-edu-line pt-6">
            Ambiente exclusivamente educacional. Simulações usam situações e pacientes fictícios e não substituem formação prática supervisionada.{" "}
            <Link href="/educacao/termos" className="focus-ring rounded underline underline-offset-4">Termos</Link>,{" "}
            <Link href="/educacao/privacidade" className="focus-ring rounded underline underline-offset-4">privacidade</Link> e{" "}
            <Link href="/" className="focus-ring rounded underline underline-offset-4">workshops</Link>.
          </p>
        </footer>
      </div>
    </EduRoot>
  );
}
