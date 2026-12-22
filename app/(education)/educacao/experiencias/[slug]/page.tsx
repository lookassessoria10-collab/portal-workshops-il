import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { ExperienceIntro } from "@/components/education/experience-intro";
import { DataWarning } from "@/components/education/experience-list";
import { ExperiencePlayer } from "@/components/education/player/experience-player";
import { evaluateExperienceAccess } from "@/lib/education/access";
import { requireEducationStudent } from "@/lib/education/auth";
import { loadPlayerState } from "@/lib/education/engine/player-data";
import { getExperienceBySlug, getStudentData } from "@/lib/education/queries";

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
  const intro = { item, favorite: student.favorites.some((entry) => entry.experienceId === item.id) };

  if (!player) {
    return (
      <article>
        <ExperienceIntro {...intro}>
        <div className="flex gap-4 rounded-2xl bg-edu-ink p-6 text-white">
          <Lock className="mt-0.5 h-6 w-6 shrink-0" aria-hidden />
          <p className="edu-dark">
            <strong className="block text-lg">Experiência exclusiva</strong>
            O acesso pode ser liberado por convite da equipe da IL.{" "}
            <Link href="/educacao/convite" className="focus-ring rounded font-semibold underline underline-offset-4">Tenho um convite</Link>
          </p>
        </div>
        </ExperienceIntro>
      </article>
    );
  }
  if (!player.blocks.length) {
    return (
      <article>
        <ExperienceIntro {...intro}>
          <p className="rounded-2xl bg-edu-warnSoft p-5 font-semibold">O conteúdo desta experiência não pôde ser carregado agora. Tente novamente em instantes.</p>
        </ExperienceIntro>
      </article>
    );
  }
  return (
    <article>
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
        intro={intro}
      />
    </article>
  );
}
