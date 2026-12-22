import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Lock, ShieldAlert } from "lucide-react";
import { DataWarning } from "@/components/education/experience-list";
import { requireEducationStudent } from "@/lib/education/auth";
import { evaluateExperienceAccess } from "@/lib/education/access";
import { difficultyLabels, experienceKindLabels } from "@/lib/education/dashboard";
import { getExperienceBySlug, getStudentData } from "@/lib/education/queries";
import { loadPlayerState } from "@/lib/education/engine/player-data";
import { ExperiencePlayer } from "@/components/education/player/experience-player";

export const metadata = { title: "Experiência · IL Educação" };

export default async function EducationExperiencePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) notFound();
  const context = await requireEducationStudent({ next: `/educacao/experiencias/${slug}` });
  const [experience, student] = await Promise.all([getExperienceBySlug(slug), getStudentData(context.userId)]);
  if (!experience.failed && (!experience.data || !experience.data.version)) notFound();
  const item = experience.data;
  if (!item?.version) return <DataWarning show />;

  const access = evaluateExperienceAccess(item, { status: context.profile.status }, student.grants);
  const version = item.version;
  const player = access.allowed ? await loadPlayerState(context.userId, item.id, version.id) : null;
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/educacao/experiencias" className="focus-ring inline-flex items-center gap-2 rounded text-sm font-semibold">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Experiências
      </Link>
      <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">{experienceKindLabels[item.kind] ?? item.kind}</p>
      <h1 className="mt-2 text-4xl font-black leading-tight">{version.title}</h1>
      <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-neutral-600">
        {version.estimatedMinutes && <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden />{version.estimatedMinutes} min</span>}
        <span>{difficultyLabels[version.difficulty] ?? version.difficulty}</span>
        {version.authorName && <span>Autoria: {version.authorName}</span>}
        {item.isSponsored && <span className="rounded-full bg-il-cream px-2 py-0.5">Conteúdo patrocinado</span>}
      </div>
      {version.isSimulation && (
        <p className="mt-6 flex gap-3 rounded-2xl bg-il-cream p-4 text-sm leading-6">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          Simulação educacional com situação e paciente fictícios. Não representa caso real nem resultado garantido.
        </p>
      )}
      {version.summary && <p className="mt-6 text-lg leading-8 text-il-graphite">{version.summary}</p>}
      {version.learningObjective && (
        <section className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-il-goldDark">Objetivo educacional</h2>
          <p className="mt-2 leading-7">{version.learningObjective}</p>
        </section>
      )}
      <section className="mt-8">
        {player ? (
          player.blocks.length ? (
            <ExperiencePlayer
              slug={item.slug}
              title={version.title}
              blocks={player.blocks}
              media={player.mediaUrls}
              initialProgressId={player.progress?.id ?? null}
              initialBlockKey={player.progress?.currentBlockKey ?? null}
              initialVisited={player.progress?.visitedBlockKeys ?? []}
              outdated={player.outdated}
              lastScore={player.lastCompleted ? player.lastCompleted.score : undefined}
            />
          ) : (
            <p className="text-sm leading-6">O conteúdo desta experiência não pôde ser carregado agora. Tente novamente em instantes.</p>
          )
        ) : (
          <div className="flex gap-3 rounded-[1.5rem] bg-white/85 p-6 text-sm leading-6 ring-1 ring-il-line">
            <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <p>
              Experiência exclusiva. O acesso pode ser liberado por convite da equipe da IL.{" "}
              <Link href="/educacao/convite" className="font-semibold underline underline-offset-4">Tenho um convite</Link>
            </p>
          </div>
        )}
      </section>
    </article>
  );
}
