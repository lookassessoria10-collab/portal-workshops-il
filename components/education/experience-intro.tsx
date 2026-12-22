import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Cover } from "@/components/education/cover";
import { FavoriteButton } from "@/components/education/favorite-button";
import { difficultyLabels, experienceKindLabels } from "@/lib/education/dashboard";
import type { ExperienceDetail } from "@/lib/education/queries";

// Apresentação da experiência: texto e botão de começar à esquerda, capa à direita.
// Recebe a ação (começar, convite…) em children para que ela apareça sem rolar a página.
export function ExperienceIntro({ item, favorite, children }: { item: ExperienceDetail; favorite: boolean; children?: React.ReactNode }) {
  const version = item.version!;
  const facts = [
    version.estimatedMinutes ? `${version.estimatedMinutes} min` : null,
    difficultyLabels[version.difficulty] ?? version.difficulty,
    version.authorName ? `Autoria: ${version.authorName}` : null,
    item.isSponsored ? "Conteúdo patrocinado" : null
  ].filter(Boolean);
  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4 lg:mb-8">
        <Link href="/educacao/experiencias" className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold hover:text-edu-red">
          <ArrowLeft className="h-5 w-5" aria-hidden /> Explorar
        </Link>
        <FavoriteButton experienceId={item.id} title={version.title} favorite={favorite} withLabel />
      </div>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:gap-14">
        <Cover kind={item.kind} seed={item.slug} className="aspect-[16/9] self-start rounded-3xl xl:sticky xl:top-12 xl:order-last xl:aspect-square" />
        <div>
          <p className="font-semibold text-edu-red">{experienceKindLabels[item.kind] ?? item.kind}</p>
          <h1 className="mt-1 text-4xl font-extrabold leading-[1.05] sm:text-5xl">{version.title}</h1>
          <p className="mt-3 font-medium text-edu-stone">{facts.join(" · ")}</p>
          <div className="mt-6 grid gap-6">
            {version.summary && <p className="text-xl">{version.summary}</p>}
            {version.learningObjective && <p className="text-[1.0625rem]"><strong>Objetivo: </strong>{version.learningObjective}</p>}
            {children}
            {version.isSimulation && (
              <p className="flex gap-3 rounded-2xl bg-edu-warnSoft p-4 text-[0.9375rem]">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-edu-warn" aria-hidden />
                Simulação educacional com situação e paciente fictícios. Não representa caso real nem resultado garantido.
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
