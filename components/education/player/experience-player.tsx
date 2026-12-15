"use client";

// Player de experiências: mostra o bloco atual, envia respostas para correção no servidor e
// avança conforme as regras de navegação (decididas no servidor). Retoma de onde o aluno parou.
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, Info, PlayCircle, RotateCcw, XCircle } from "lucide-react";
import { advanceAction, startExperienceAction, submitBlockResponseAction, type PublicEvaluation } from "@/app/actions/education-player";
import type { ClientBlock } from "@/lib/education/engine/blocks";
import { cn } from "@/lib/utils";
import {
  BranchingDecisionView,
  ComparisonSliderView,
  HotspotImageView,
  ImageView,
  MatchingView,
  MultipleChoiceView,
  MultipleResponseView,
  OrderingView,
  ProgressiveRevealView,
  ReferencesView,
  RichTextView,
  SummaryView,
  TimelineView,
  LayeredImageView,
  AnimationView,
  VisualIdentificationView,
  type MediaUrls
} from "./block-views";

/* eslint-disable @typescript-eslint/no-explicit-any */
const expository: Record<string, (args: { props: any; media: MediaUrls }) => React.ReactNode> = {
  richText: ({ props }) => <RichTextView props={props} />,
  image: ({ props, media }) => <ImageView props={props} media={media} />,
  progressiveReveal: ({ props }) => <ProgressiveRevealView props={props} />,
  comparisonSlider: ({ props, media }) => <ComparisonSliderView props={props} media={media} />,
  hotspotImage: ({ props, media }) => <HotspotImageView props={props} media={media} />,
  timeline: ({ props, media }) => <TimelineView props={props} media={media} />,
  references: ({ props }) => <ReferencesView props={props} />,
  summary: ({ props }) => <SummaryView props={props} />,
  layeredImage: ({ props, media }) => <LayeredImageView props={props} media={media} />,
  animation: ({ props, media }) => <AnimationView props={props} media={media} />
};
const interactive: Record<string, (args: any) => React.ReactNode> = {
  multipleChoice: (args) => <MultipleChoiceView {...args} />,
  multipleResponse: (args) => <MultipleResponseView {...args} />,
  ordering: (args) => <OrderingView {...args} />,
  matching: (args) => <MatchingView {...args} />,
  branchingDecision: (args) => <BranchingDecisionView {...args} />,
  visualIdentification: (args) => <VisualIdentificationView {...args} />
};
/* eslint-enable @typescript-eslint/no-explicit-any */

export function BlockView({ block, media, evaluation, disabled, onSubmit }: { block: ClientBlock; media: MediaUrls; evaluation: PublicEvaluation | null; disabled: boolean; onSubmit: (response: unknown) => void }) {
  const render = interactive[block.blockType];
  if (render) return render({ props: block.props, media, evaluation, disabled, onSubmit });
  const view = expository[block.blockType];
  return view ? view({ props: block.props, media }) : <p className="text-sm">Bloco não suportado nesta versão do aplicativo.</p>;
}

function Feedback({ evaluation }: { evaluation: PublicEvaluation }) {
  const explanation = typeof evaluation.reveal.explanation === "string" ? evaluation.reveal.explanation : null;
  const outcome = evaluation.reveal.outcome as string | null | undefined;
  const outcomeLabel = outcome ? { recommended: "Escolha mais indicada", acceptable: "Escolha aceitável, com ressalvas", notRecommended: "Escolha não indicada" }[outcome] : null;
  const icon = evaluation.isCorrect === true ? CheckCircle2 : evaluation.isCorrect === false ? XCircle : Info;
  const Icon = icon;
  return (
    <div role="status" className={cn("mt-5 flex gap-3 rounded-[1rem] p-4 text-sm leading-6", evaluation.isCorrect ? "bg-il-cream" : "bg-white ring-1 ring-il-line")}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="grid gap-2">
        <p className="font-black">
          {outcomeLabel ?? (evaluation.isCorrect === true ? "Resposta correta" : evaluation.isCorrect === false ? (evaluation.canRetry ? "Ainda não. Tente novamente." : "Resposta incorreta") : "Escolha registrada")}
        </p>
        {evaluation.feedback && <p>{evaluation.feedback}</p>}
        {explanation && <p className="text-il-graphite"><strong>Explicação comentada. </strong>{explanation}</p>}
      </div>
    </div>
  );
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
  lastScore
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
}) {
  const [progressId, setProgressId] = useState(initialProgressId);
  const [current, setCurrent] = useState(initialBlockKey);
  const [visited, setVisited] = useState(initialVisited);
  const [evaluation, setEvaluation] = useState<PublicEvaluation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ score: number | null } | null>(null);
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  const block = blocks.find((item) => item.blockKey === current) ?? null;
  // Move o foco para a nova etapa (leitores de tela e teclado), exceto no carregamento.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    heading.current?.focus({ preventScroll: false });
  }, [current, done]);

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

  if (done) {
    return (
      <div ref={heading} tabIndex={-1} className="rounded-[2rem] bg-il-black p-6 text-white outline-none sm:p-8">
        <CheckCircle2 className="h-8 w-8 text-il-gold" aria-hidden />
        <h2 className="mt-4 text-2xl font-black">Experiência concluída</h2>
        {done.score !== null && <p className="mt-2 text-white/80">Aproveitamento nas primeiras tentativas: <strong className="text-white">{done.score}%</strong> (só você vê este resultado).</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/educacao/inicio" className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-gold px-5 text-sm font-bold text-il-black">Voltar ao início</Link>
          <button type="button" onClick={start} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-bold ring-1 ring-white/30 hover:bg-white/10">
            <RotateCcw className="h-4 w-4" aria-hidden /> Refazer
          </button>
        </div>
      </div>
    );
  }

  if (!progressId || !block) {
    return (
      <div className="rounded-[1.5rem] bg-white/85 p-6 ring-1 ring-il-line">
        {error && <p role="alert" className="mb-4 text-sm font-semibold">{error}</p>}
        {lastScore !== undefined && <p className="mb-4 text-sm text-neutral-600">Você já concluiu esta experiência{lastScore !== null ? ` (aproveitamento de ${lastScore}%)` : ""}. Pode refazê-la quando quiser.</p>}
        <button type="button" onClick={start} disabled={pending || !blocks.length} className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full bg-il-black px-6 text-sm font-bold text-white hover:bg-il-graphite disabled:opacity-50">
          <PlayCircle className="h-5 w-5" aria-hidden /> {pending ? "Preparando…" : lastScore !== undefined ? "Refazer experiência" : "Começar experiência"}
        </button>
      </div>
    );
  }

  const total = blocks.length;
  const percent = Math.min(100, Math.round((visited.length / total) * 100));
  const needsAnswer = block.interactive && !evaluation;

  return (
    <section aria-label={title} className="grid gap-5">
      {outdated && (
        <p className="rounded-2xl bg-il-cream p-3 text-sm font-semibold">Existe uma versão mais nova desta experiência. Você continua na versão em que começou.</p>
      )}
      <div className="flex items-center gap-3 text-xs font-semibold text-neutral-600">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-il-line/60" role="progressbar" aria-label="Progresso na experiência" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full rounded-full bg-il-goldDark transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
        <span>{visited.length} etapas</span>
      </div>
      <div ref={heading} tabIndex={-1} className="rounded-[1.5rem] bg-white/90 p-5 outline-none ring-1 ring-white sm:p-7" aria-live="polite">
        <BlockView key={`${block.blockKey}`} block={block} media={media} evaluation={evaluation} disabled={pending} onSubmit={submit} />
        {evaluation && <Feedback evaluation={evaluation} />}
      </div>
      {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
      {!needsAnswer && (
        <div className="flex justify-end">
          <button type="button" onClick={advance} disabled={pending} className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full bg-il-gold px-6 text-sm font-bold text-il-black hover:bg-[#d4b27c] disabled:opacity-50">
            {pending ? "Carregando…" : "Continuar"} <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </section>
  );
}
