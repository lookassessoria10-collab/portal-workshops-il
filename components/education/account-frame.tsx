import Link from "next/link";
import { PublicShell } from "@/components/public/public-shell";

// Moldura das páginas de conta da IL Educação (fora da audiência do portal e sem despedida).
export function AccountFrame({
  eyebrow = "IL Educação",
  title,
  intro,
  children,
  aside
}: {
  eyebrow?: string;
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <PublicShell trackAudience={false} showExitIntent={false}>
      <main className="container-page grid gap-8 py-10 lg:grid-cols-[minmax(0,32rem)_1fr] lg:py-16">
        <section className="lg-panel-strong rounded-[2rem] p-6 sm:p-8">
          <Link href="/educacao" className="focus-ring rounded text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">
            {eyebrow}
          </Link>
          <h1 className="mt-2 text-3xl font-black leading-tight">{title}</h1>
          {intro && <div className="mt-3 text-sm leading-6 text-neutral-600">{intro}</div>}
          <div className="mt-6">{children}</div>
        </section>
        {aside && <aside className="self-start text-sm leading-6 text-il-graphite lg:pt-8">{aside}</aside>}
      </main>
    </PublicShell>
  );
}

export function LegalText({ content, pending }: { content: string; pending: boolean }) {
  return (
    <div className="grid gap-4">
      {pending && (
        <p className="rounded-2xl bg-il-cream p-3 text-sm font-semibold">
          Versão preliminar, pendente de aprovação jurídica.
        </p>
      )}
      {content.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index} className="text-sm leading-7 text-il-graphite">{paragraph}</p>
      ))}
    </div>
  );
}
