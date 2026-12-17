import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { DataWarning, ExperienceList } from "@/components/education/experience-list";
import { activeGrants } from "@/lib/education/access";
import { experienceKindLabels } from "@/lib/education/dashboard";
import { loadStudentDashboard } from "@/lib/education/student-page";
import { firstName } from "@/lib/utils";

export const metadata = { title: "Início · IL Educação" };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", timeZone: "America/Bahia" });

export default async function EducationHomePage() {
  const { context, dashboard, grants, failed } = await loadStudentDashboard("/educacao/inicio");
  const { continueItem, featured, recent, summary } = dashboard;
  const current = activeGrants(grants);
  const highlight = continueItem ?? featured;
  return (
    <>
      <DataWarning show={failed} />
      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-[2rem] bg-il-black p-6 text-white sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-il-gold">Olá, {firstName(context.profile.fullName)}</p>
          {highlight ? (
            <>
              <p className="mt-6 text-sm font-semibold text-white/70">
                {continueItem ? "Continue de onde parou" : "Em destaque para você"} · {experienceKindLabels[highlight.kind] ?? highlight.kind}
              </p>
              <h1 className="mt-2 text-3xl font-black leading-tight sm:text-4xl">{highlight.version?.title}</h1>
              {highlight.version?.summary && <p className="mt-3 max-w-xl text-white/80">{highlight.version.summary}</p>}
              <Link
                href={`/educacao/experiencias/${highlight.slug}`}
                className="focus-ring mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-il-gold px-6 text-sm font-bold text-il-black hover:bg-[#d4b27c]"
              >
                {continueItem ? "Continuar" : "Conhecer"} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </>
          ) : (
            <>
              <h1 className="mt-6 text-3xl font-black leading-tight sm:text-4xl">Sua central de estudos está pronta.</h1>
              <p className="mt-3 max-w-xl text-white/80">
                As primeiras experiências estão em revisão técnica e aparecerão aqui assim que forem publicadas.
              </p>
              <Link href="/educacao#demonstracao" className="focus-ring mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-il-gold px-6 text-sm font-bold text-il-black hover:bg-[#d4b27c]">
                <Sparkles className="h-4 w-4" aria-hidden /> Refazer a demonstração
              </Link>
            </>
          )}
        </div>
        <div className="lg-panel-strong rounded-[2rem] p-6 sm:p-8">
          <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-il-goldDark">Seu progresso</h2>
          <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
            {[
              ["Iniciadas", summary.started],
              ["Concluídas", summary.completed],
              ["Disponíveis", summary.available]
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-2xl bg-white/80 p-3 ring-1 ring-il-line">
                <dt className="text-xs font-semibold text-neutral-600">{label}</dt>
                <dd className="mt-1 text-2xl font-black tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs leading-5 text-neutral-500">Indicadores privados: só você vê sua evolução.</p>
          {current.length > 0 && (
            <div className="mt-6 border-t border-il-line pt-4 text-sm">
              <p className="font-bold">Acessos ativos</p>
              <ul className="mt-2 grid gap-1 text-neutral-600">
                {current.map((grant) => (
                  <li key={grant.id}>
                    {grant.scopeType === "allPremium" ? "Conteúdos exclusivos" : "Conteúdo selecionado"}
                    {grant.endsAt ? ` · até ${dateFormat.format(new Date(grant.endsAt))}` : " · sem prazo"}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="text-2xl font-black">Novos conteúdos</h2>
          <Link href="/educacao/experiencias" className="focus-ring rounded text-sm font-semibold underline underline-offset-4">Ver todas</Link>
        </div>
        <ExperienceList items={recent} empty="Nenhum conteúdo novo nos últimos 30 dias." />
      </section>
    </>
  );
}
