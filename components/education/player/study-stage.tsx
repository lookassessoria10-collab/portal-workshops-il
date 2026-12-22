"use client";

// Palco de estudo: uma etapa por vez, sem menus em volta. Só apresentação — quem corrige e
// decide o próximo passo é o servidor (ExperiencePlayer).
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight, Check, Info, Lightbulb, X } from "lucide-react";
import type { PublicEvaluation } from "@/app/actions/education-player";
import type { ClientBlock } from "@/lib/education/engine/blocks";
import { cn } from "@/lib/utils";
import { BlockView } from "./block-view";
import type { MediaUrls } from "./block-views";

const WIDE = new Set(["comparisonSlider", "hotspotImage", "layeredImage", "timeline", "visualIdentification", "animation", "image"]);

function isWide(block: ClientBlock) {
  return WIDE.has(block.blockType) || Boolean((block.props as { image?: unknown }).image);
}

export function Feedback({ evaluation }: { evaluation: PublicEvaluation }) {
  const explanation = typeof evaluation.reveal.explanation === "string" ? evaluation.reveal.explanation : null;
  const outcome = evaluation.reveal.outcome as string | null | undefined;
  const outcomeLabel = outcome ? { recommended: "Escolha mais indicada", acceptable: "Escolha aceitável, com ressalvas", notRecommended: "Escolha não indicada" }[outcome] : null;
  const good = evaluation.isCorrect === true || outcome === "recommended";
  const neutral = !good && evaluation.isCorrect === null && outcome !== "notRecommended" && outcome !== "acceptable";
  const Icon = good ? Check : neutral ? Info : Lightbulb;
  return (
    <div role="status" className={cn("edu-pop grid grid-cols-[2.25rem_minmax(0,1fr)] gap-4 rounded-2xl p-5", good ? "bg-edu-okSoft" : neutral ? "bg-edu-fog" : "bg-edu-warnSoft")}>
      <span aria-hidden className={cn("grid h-9 w-9 place-items-center rounded-full text-white", good ? "bg-edu-ok" : neutral ? "bg-edu-ink" : "bg-edu-warn")}><Icon className="h-5 w-5" strokeWidth={good ? 3.5 : 2.4} /></span>
      <div className="grid gap-2 text-[1.0625rem]">
        <p className="pt-1 text-lg font-bold leading-snug">
          {outcomeLabel ?? (evaluation.isCorrect === true ? "Resposta correta" : evaluation.isCorrect === false ? (evaluation.canRetry ? "Ainda não. Tente novamente." : "Resposta incorreta") : "Escolha registrada")}
        </p>
        {evaluation.feedback && <p>{evaluation.feedback}</p>}
        {explanation && <p><strong>Por quê: </strong>{explanation}</p>}
      </div>
    </div>
  );
}

export function StudyStage({ title, block, media, evaluation, pending, error, outdated = false, step, percent, exitHref, onSubmit, onAdvance }: {
  title: string;
  block: ClientBlock;
  media: MediaUrls;
  evaluation: PublicEvaluation | null;
  pending: boolean;
  error: string | null;
  outdated?: boolean;
  step: number;
  percent: number;
  exitHref: string;
  onSubmit: (response: unknown) => void;
  onAdvance: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const mounted = useRef(false);
  const needsAnswer = block.interactive && !evaluation;
  const settled = Boolean(evaluation && !evaluation.canRetry);

  // Nova etapa: volta ao topo e leva o foco ao conteúdo (teclado e leitor de tela).
  useEffect(() => {
    if (mounted.current) {
      window.scrollTo({ top: 0, behavior: "instant" });
      stage.current?.focus({ preventScroll: true });
    }
    mounted.current = true;
  }, [block.blockKey]);

  // Resposta definitiva: o botão de responder some, então o foco segue para "Continuar".
  useEffect(() => {
    if (settled) next.current?.focus({ preventScroll: true });
  }, [settled]);

  return (
    <section data-edu-focus aria-label={title} className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-20 border-b border-edu-line bg-white">
        <div className="flex min-h-16 items-center gap-3 px-3 sm:gap-5 sm:px-6">
          <Link href={exitHref} aria-label="Sair e continuar depois" title="Sair e continuar depois" className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-xl hover:bg-edu-fog">
            <X className="h-6 w-6" aria-hidden />
          </Link>
          <p className="min-w-0 flex-1 truncate font-semibold">{title}</p>
          <p className="shrink-0 text-[0.9375rem] font-semibold tabular-nums text-edu-stone">Etapa {step}</p>
        </div>
        <div className="h-1.5 overflow-hidden bg-edu-line" role="progressbar" aria-label="Progresso na experiência" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full origin-left bg-edu-red transition-transform duration-500" style={{ transform: `scaleX(${percent / 100})` }} />
        </div>
      </header>

      <div className="flex flex-1 flex-col px-5 py-8 sm:px-8 lg:py-14">
        <div ref={stage} tabIndex={-1} className={cn("m-auto w-full outline-none", isWide(block) ? "max-w-6xl" : "max-w-[44rem]")}>
          {outdated && <p className="mb-6 rounded-xl bg-edu-fog p-4 text-[0.9375rem]">Existe uma versão mais nova desta experiência. Você continua na versão em que começou.</p>}
          <div key={block.blockKey} className="edu-step-in">
            <BlockView block={block} media={media} evaluation={evaluation} disabled={pending} onSubmit={onSubmit} feedback={evaluation && <Feedback key={evaluation.attemptNumber} evaluation={evaluation} />} />
          </div>
          {error && <p role="alert" className="mt-6 rounded-xl bg-edu-warnSoft p-4 font-semibold">{error}</p>}
        </div>
      </div>

      {!needsAnswer && (
        <div className="sticky bottom-0 z-20 border-t border-edu-line bg-white px-5 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] pt-3.5 sm:px-8">
          <div className={cn("mx-auto flex w-full justify-end", isWide(block) ? "max-w-6xl" : "max-w-[44rem]")}>
            <button ref={next} type="button" onClick={onAdvance} disabled={pending} className="focus-ring edu-btn w-full sm:w-auto sm:min-w-44">
              {pending ? "Carregando…" : "Continuar"} <ArrowRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
