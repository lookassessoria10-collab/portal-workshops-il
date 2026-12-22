"use client";

// Player de experiências: mostra o bloco atual, envia respostas para correção no servidor e
// avança conforme as regras de navegação (decididas no servidor). Retoma de onde o aluno parou.
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { advanceAction, startExperienceAction, submitBlockResponseAction, type PublicEvaluation } from "@/app/actions/education-player";
import { ExperienceIntro } from "@/components/education/experience-intro";
import type { ClientBlock } from "@/lib/education/engine/blocks";
import type { ExperienceDetail } from "@/lib/education/queries";
import type { MediaUrls } from "./block-views";
import { StudyStage } from "./study-stage";

export { BlockView } from "./block-view";

// O que a pessoa vai fazer, em poucas palavras, a partir dos tipos de etapa.
const activityLabels: Record<string, string> = {
  richText: "leitura", progressiveReveal: "leitura", references: "leitura", image: "observação de imagens", comparisonSlider: "comparação",
  hotspotImage: "exploração de imagem", layeredImage: "exploração em camadas", timeline: "linha do tempo", animation: "animação",
  multipleChoice: "perguntas", multipleResponse: "perguntas", ordering: "ordenação", matching: "associação",
  branchingDecision: "decisões que mudam o caminho", visualIdentification: "identificação visual"
};

export function describeActivities(blocks: Array<{ blockType: string }>) {
  return [...new Set(blocks.map((block) => activityLabels[block.blockType]).filter(Boolean))];
}

/** Avanço estimado: caminhos ramificados pulam etapas, então vale a posição da etapa atual. */
export function progressPercent(blocks: Array<{ blockKey: string }>, current: string, visited: string[]) {
  const position = blocks.findIndex((block) => block.blockKey === current) + 1;
  return blocks.length ? Math.min(100, Math.round((Math.max(position, visited.length) / blocks.length) * 100)) : 0;
}

export function ExperiencePlayer({
  slug,
  title,
  blocks,
  media,
  initialProgressId,
  initialBlockKey,
  initialVisited,
  outdated,
  lastScore,
  intro
}: {
  slug: string;
  title: string;
  blocks: ClientBlock[];
  media: MediaUrls;
  initialProgressId: string | null;
  initialBlockKey: string | null;
  initialVisited: string[];
  outdated: boolean;
  lastScore: number | null | undefined;
  // Dados da apresentação, que some quando o estudo começa.
  intro: { item: ExperienceDetail; favorite: boolean };
}) {
  const [progressId, setProgressId] = useState(initialProgressId);
  const [current, setCurrent] = useState(initialBlockKey);
  const [visited, setVisited] = useState(initialVisited);
  const [evaluation, setEvaluation] = useState<PublicEvaluation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ score: number | null } | null>(null);
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLDivElement>(null);

  const block = blocks.find((item) => item.blockKey === current) ?? null;
  // Ao concluir, leva o foco ao resultado. A troca de etapas é cuidada pelo StudyStage.
  useEffect(() => {
    if (!done) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [done]);

  function start() {
    setError(null);
    startTransition(async () => {
      const result = await startExperienceAction(slug);
      if (!result.ok) return setError(result.error);
      setProgressId(result.progressId);
      setCurrent(result.currentBlockKey);
      setVisited((value) => (value.includes(result.currentBlockKey) ? value : [...value, result.currentBlockKey]));
      setDone(null);
    });
  }

  function submit(response: unknown) {
    if (!progressId || !current) return;
    setError(null);
    startTransition(async () => {
      const result = await submitBlockResponseAction(progressId, current, response);
      if (!result.ok) return setError(result.error);
      setEvaluation(result.evaluation);
    });
  }

  function advance() {
    if (!progressId || !current) return;
    setError(null);
    startTransition(async () => {
      const result = await advanceAction(progressId, current);
      if (!result.ok) return setError(result.error);
      setEvaluation(null);
      if (result.completed) {
        setDone({ score: result.score });
        setProgressId(null);
        setCurrent(null);
        return;
      }
      setCurrent(result.nextBlockKey);
      setVisited((value) => (result.nextBlockKey && !value.includes(result.nextBlockKey) ? [...value, result.nextBlockKey] : value));
    });
  }

  if (done) return <CompletedView ref={heading} title={title} score={done.score} pending={pending} error={error} onRestart={start} />;

  if (!progressId || !block) {
    const activities = describeActivities(blocks);
    return (
      <ExperienceIntro {...intro}>
          {activities.length > 0 && <p className="text-[1.0625rem]"><strong>O que tem aqui: </strong>{activities.join(", ")}.</p>}
          {error && <p role="alert" className="rounded-xl bg-edu-warnSoft p-4 font-semibold">{error}</p>}
          {lastScore !== undefined && <p className="text-edu-stone">Você já concluiu esta experiência{lastScore !== null ? ` (aproveitamento de ${lastScore}%)` : ""}. Pode refazê-la quando quiser.</p>}
          <button type="button" onClick={start} disabled={pending || !blocks.length} className="focus-ring edu-btn edu-btn-red w-full sm:w-fit">
            {pending ? "Preparando…" : lastScore !== undefined ? "Refazer experiência" : "Começar experiência"} <ArrowRight className="h-5 w-5" aria-hidden />
          </button>
      </ExperienceIntro>
    );
  }

  return (
    <StudyStage
      title={title}
      block={block}
      media={media}
      evaluation={evaluation}
      pending={pending}
      error={error}
      outdated={outdated}
      step={Math.max(1, visited.length)}
      percent={progressPercent(blocks, block.blockKey, visited)}
      exitHref="/educacao/inicio"
      onSubmit={submit}
      onAdvance={advance}
    />
  );
}

export function CompletedView({ ref, title, score, pending, error, onRestart }: { ref?: React.Ref<HTMLDivElement>; title: string; score: number | null; pending: boolean; error: string | null; onRestart: () => void }) {
  return (
    <div data-edu-focus ref={ref} tabIndex={-1} className="edu-dark flex min-h-dvh flex-col justify-center bg-edu-red px-5 py-16 text-white outline-none sm:px-8">
      <div className="edu-step-in mx-auto w-full max-w-4xl">
        <p className="text-lg font-semibold">{title}</p>
        <h2 className="mt-3 text-[clamp(2.75rem,8vw,5.5rem)] font-extrabold leading-[0.98] !tracking-[-0.04em]">Experiência concluída</h2>
        {score !== null && (
          <p className="mt-8 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <strong className="text-6xl font-extrabold tabular-nums tracking-tight">{score}%</strong>
            <span className="text-lg">de aproveitamento nas primeiras tentativas. Só você vê este resultado.</span>
          </p>
        )}
        {error && <p role="alert" className="mt-6 font-semibold">{error}</p>}
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/educacao/experiencias" className="focus-ring edu-btn hover:!bg-edu-ink">Escolher a próxima <ArrowRight className="h-5 w-5" aria-hidden /></Link>
          <Link href="/educacao/inicio" className="focus-ring edu-btn edu-btn-line hover:!bg-edu-ink">Voltar ao início</Link>
          <button type="button" onClick={onRestart} disabled={pending} className="focus-ring edu-btn edu-btn-quiet hover:!bg-edu-ink"><RotateCcw className="h-5 w-5" aria-hidden /> Refazer</button>
        </div>
      </div>
    </div>
  );
}
