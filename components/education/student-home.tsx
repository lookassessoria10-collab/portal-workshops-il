import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Cover } from "@/components/education/cover";
import { DataWarning, ExperienceGrid, experienceMeta } from "@/components/education/experience-list";
import { LensField } from "@/components/education/lens-field";
import type { AccessGrant } from "@/lib/education/access";
import { experienceKindLabels, type buildDashboard, type DashboardItem } from "@/lib/education/dashboard";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", timeZone: "America/Bahia" });

function Highlight({ item, resuming }: { item: DashboardItem; resuming: boolean }) {
  return (
    <section aria-labelledby="destaque" className="edu-card edu-dark relative grid overflow-hidden rounded-3xl text-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Cover kind={item.kind} seed={item.slug} className="aspect-[16/9] lg:order-last lg:aspect-auto lg:min-h-[24rem]" />
      <div className="flex flex-col justify-center bg-edu-ink p-6 sm:p-10">
        <p className="font-semibold text-white/75">{resuming ? "Continue de onde parou" : "Sugestão para agora"}</p>
        <h2 id="destaque" className="mt-2 text-3xl font-extrabold leading-[1.08] sm:text-4xl">{item.version?.title}</h2>
        {item.version?.summary && <p className="mt-4 max-w-lg text-lg text-white/80">{item.version.summary}</p>}
        <p className="mt-4 text-[0.9375rem] font-medium text-white/75">{[experienceKindLabels[item.kind] ?? item.kind, ...experienceMeta(item)].join(" · ")}</p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link href={`/educacao/experiencias/${item.slug}`} className="focus-ring edu-btn">
            {resuming ? "Continuar estudo" : "Conhecer"} <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
          {resuming && item.visitedSteps > 0 && <span className="text-[0.9375rem] text-white/75">{item.visitedSteps === 1 ? "1 etapa vista" : `${item.visitedSteps} etapas vistas`}</span>}
        </div>
      </div>
    </section>
  );
}

function WarmUp() {
  return (
    <section aria-labelledby="aquecimento" className="grid overflow-hidden rounded-3xl border-2 border-edu-ink lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div className="flex flex-col justify-center p-6 sm:p-10">
        <h2 id="aquecimento" className="text-3xl font-extrabold leading-[1.08] sm:text-4xl">Enquanto isso, aqueça o olhar</h2>
        <p className="mt-4 max-w-md text-lg text-edu-stone">
          As primeiras experiências estão em revisão técnica e aparecem aqui assim que forem publicadas. Até lá, encontre os três elementos fora do padrão.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/educacao#demonstracao" className="focus-ring edu-btn">Refazer a demonstração</Link>
          <Link href="/educacao/perfil" className="focus-ring edu-btn edu-btn-line">Escolher assuntos</Link>
        </div>
      </div>
      <LensField className="h-[28rem] lg:h-auto lg:min-h-[32rem]" />
    </section>
  );
}

export function StudentHome({ name, dashboard, grants, failed }: { name: string; dashboard: ReturnType<typeof buildDashboard>; grants: AccessGrant[]; failed: boolean }) {
  const { continueItem, featured, recent, summary } = dashboard;
  const highlight = continueItem ?? featured;
  const fresh = recent.filter((item) => item.id !== highlight?.id && item.status === "new");
  const others = fresh.slice(0, fresh.length >= 6 ? 6 : 3);
  const share = summary.total ? Math.round((summary.completed / summary.total) * 100) : 0;
  return (
    <>
      <DataWarning show={failed} />
      <h1 className="mb-6 text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:mb-8">Olá, {name}</h1>

      {highlight ? <Highlight item={highlight} resuming={Boolean(continueItem)} /> : <WarmUp />}

      {summary.total > 0 && (
        <section aria-labelledby="progresso" className="mt-12 grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center">
          <div>
            <h2 id="progresso" className="text-2xl font-bold">{summary.completed === summary.total ? "Você concluiu tudo que está publicado" : `${summary.completed} de ${summary.total} concluídas`}</h2>
            <p className="mt-1 text-edu-stone">Só você vê sua evolução.</p>
          </div>
          <div>
            <div aria-hidden className="flex h-4 gap-1">
              {dashboard.items.length <= 24 ? (
                [...dashboard.items]
                  .sort((a, b) => ["completed", "inProgress", "new"].indexOf(a.status) - ["completed", "inProgress", "new"].indexOf(b.status))
                  .map((item) => <span key={item.id} className={`flex-1 rounded-full ${item.status === "completed" ? "bg-edu-red" : item.status === "inProgress" ? "bg-edu-gold" : "bg-edu-line"}`} />)
              ) : (
                <span className="flex-1 overflow-hidden rounded-full bg-edu-line"><span className="block h-full rounded-full bg-edu-red" style={{ width: `${share}%` }} /></span>
              )}
            </div>
            <p className="mt-3 text-[0.9375rem] text-edu-stone">
              Concluídas: {summary.completed} · Em andamento: {summary.started - summary.completed} · Para começar: {summary.total - summary.started}
            </p>
          </div>
        </section>
      )}

      {grants.length > 0 && (
        <section aria-labelledby="acessos" className="mt-12">
          <h2 id="acessos" className="text-2xl font-bold">Seus acessos</h2>
          <ul className="mt-3 divide-y divide-edu-line border-y border-edu-line">
            {grants.map((grant) => (
              <li key={grant.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                <span className="font-semibold">{grant.scopeType === "allPremium" ? "Todos os conteúdos exclusivos" : "Conteúdo selecionado"}</span>
                <span className="text-edu-stone">{grant.endsAt ? `até ${dateFormat.format(new Date(grant.endsAt))}` : "sem prazo"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section className="mt-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="text-3xl font-extrabold">Chegou há pouco</h2>
            <Link href="/educacao/experiencias" className="focus-ring rounded font-semibold underline underline-offset-4 hover:text-edu-red">Ver todas</Link>
          </div>
          <ExperienceGrid items={others} empty={null} />
        </section>
      )}
    </>
  );
}
