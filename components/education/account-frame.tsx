import { Cover } from "@/components/education/cover";
import { PublicEducationShell } from "@/components/education/public-education-shell";

// Moldura das páginas de conta da IL Educação (fora da audiência do portal e sem despedida).
export function AccountFrame({ title, intro, children, aside }: { title: string; intro?: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <PublicEducationShell showSignIn={false}>
      <div className="grid lg:min-h-[calc(100dvh-4.5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="mx-auto w-full max-w-[36rem] px-5 py-12 sm:px-8 lg:py-20">
          <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">{title}</h1>
          {intro && <div className="mt-4 text-lg text-edu-stone">{intro}</div>}
          <div className="mt-8">{children}</div>
          {aside && <aside className="mt-10 border-t border-edu-line pt-6 text-edu-stone">{aside}</aside>}
        </section>
        <Cover kind="visualChallenge" seed="conta-il-5" className="hidden lg:sticky lg:top-[4.5rem] lg:block lg:h-[calc(100dvh-4.5rem)]" />
      </div>
    </PublicEducationShell>
  );
}

export function LegalText({ content, pending }: { content: string; pending: boolean }) {
  return (
    <div className="grid gap-5">
      {pending && <p className="rounded-xl bg-edu-warnSoft p-4 font-semibold">Versão preliminar, pendente de aprovação jurídica.</p>}
      {content.split(/\n{2,}/).map((paragraph, index) => <p key={index} className="text-[1.0625rem]">{paragraph}</p>)}
    </div>
  );
}
