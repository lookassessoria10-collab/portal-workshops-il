"use client";

// Prévia da experiência no editor: usa o mesmo motor (correção e navegação) localmente, sem
// gravar progresso. A equipe já tem acesso ao gabarito, então corrigir no navegador aqui é seguro.
import { useMemo, useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import type { PublicEvaluation } from "@/app/actions/education-player";
import { BlockView } from "@/components/education/player/experience-player";
import { evaluateBlock, toClientBlock, type StoredBlock } from "@/lib/education/engine/blocks";
import { entryKey, resolveNext } from "@/lib/education/engine/graph";

export function LocalPreview({ blocks, secrets, entryBlockKey, media }: { blocks: StoredBlock[]; secrets: Record<string, unknown>; entryBlockKey: string | null; media: Record<string, string> }) {
  const start = entryKey(blocks, entryBlockKey);
  const [current, setCurrent] = useState<string | null>(start);
  const [evaluation, setEvaluation] = useState<PublicEvaluation | null>(null);
  const [choice, setChoice] = useState<string | undefined>();
  const [path, setPath] = useState<string[]>(start ? [start] : []);
  const [attempts, setAttempts] = useState(0);
  const block = blocks.find((item) => item.blockKey === current) ?? null;
  const client = useMemo(() => (block ? toClientBlock(block) : null), [block]);

  const restart = () => {
    setCurrent(start);
    setEvaluation(null);
    setChoice(undefined);
    setPath(start ? [start] : []);
    setAttempts(0);
  };

  if (!current) {
    return (
      <div className="grid gap-3 rounded-2xl bg-il-black p-5 text-white">
        <p className="font-black">Fim da experiência na prévia.</p>
        <p className="text-sm text-white/70">Caminho percorrido: {path.join(" → ")}</p>
        <button type="button" onClick={restart} className="focus-ring inline-flex w-fit items-center gap-2 rounded-full bg-il-gold px-4 py-2 text-sm font-bold text-il-black"><RotateCcw className="h-4 w-4" aria-hidden /> Recomeçar</button>
      </div>
    );
  }
  if (!block || !client) {
    return <p role="alert" className="text-sm font-semibold">O bloco “{current}” tem campos inválidos e não pode ser exibido. Corrija-o no editor.</p>;
  }

  return (
    <div className="grid gap-3">
      <p className="text-xs font-semibold text-neutral-600">Prévia · etapa “{block.blockKey}” · caminho: {path.join(" → ")}</p>
      <div className="rounded-[1.25rem] bg-white p-5 ring-1 ring-il-line">
        <BlockView
          key={block.blockKey + attempts}
          block={client}
          media={media}
          evaluation={evaluation}
          disabled={false}
          onSubmit={(response) => {
            const result = evaluateBlock(block, secrets[block.blockKey], response);
            if (!result.ok) return setEvaluation({ isCorrect: null, feedback: result.error, reveal: {}, attemptNumber: 1, canRetry: true });
            setChoice(result.evaluation.choice);
            setEvaluation({ isCorrect: result.evaluation.isCorrect, feedback: result.evaluation.feedback, reveal: result.evaluation.reveal, attemptNumber: 1, canRetry: false });
          }}
        />
        {evaluation && (
          <div className="mt-4 rounded-xl bg-il-cream p-3 text-sm">
            <p className="font-bold">{evaluation.isCorrect === true ? "Correta" : evaluation.isCorrect === false ? "Incorreta" : "Registrada"}</p>
            {evaluation.feedback && <p>{evaluation.feedback}</p>}
            {typeof evaluation.reveal.explanation === "string" && <p className="mt-1">{evaluation.reveal.explanation}</p>}
          </div>
        )}
      </div>
      <div className="flex justify-between">
        <button type="button" onClick={restart} className="focus-ring inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold"><RotateCcw className="h-4 w-4" aria-hidden /> Recomeçar</button>
        <button
          type="button"
          disabled={client.interactive && !evaluation}
          onClick={() => {
            const next = resolveNext(block, blocks, choice);
            setCurrent(next);
            setEvaluation(null);
            setChoice(undefined);
            setAttempts((value) => value + 1);
            if (next) setPath((value) => [...value, next]);
          }}
          className="focus-ring inline-flex items-center gap-2 rounded-full bg-il-black px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
        >
          Continuar <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
