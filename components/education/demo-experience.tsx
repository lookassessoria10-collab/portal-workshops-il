"use client";

// Experiência demonstrativa pública da landing /educacao.
// Conteúdo NEUTRO: gotas ilustrativas geradas por IA, sem relação com produtos, materiais,
// pacientes ou resultados clínicos. Serve apenas para mostrar a dinâmica
// (observar → decidir → receber explicação comentada). Nas experiências reais, as respostas
// são corrigidas no servidor e o gabarito não é enviado ao navegador antes da resposta.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Lightbulb, RotateCcw } from "lucide-react";
import { CompareFrame } from "@/components/education/compare-frame";
import { cn } from "@/lib/utils";

type Option = { id: "a" | "b" | "c"; label: string; feedback: string; correct: boolean };

const options: Option[] = [
  {
    id: "a",
    label: "Amostra A",
    correct: true,
    feedback:
      "Resposta correta. Na amostra A, as gotas formam fileiras e o espaço entre elas se repete."
  },
  {
    id: "b",
    label: "Amostra B",
    correct: false,
    feedback:
      "Observe os grupos de gotas em B. Entre eles há espaços maiores. Compare com as fileiras da amostra A."
  },
  {
    id: "c",
    label: "Não é possível afirmar",
    correct: false,
    feedback:
      "Experimente seguir uma fileira de gotas de cada vez. Em qual amostra o intervalo se repete?"
  }
];

/** As duas amostras ocupam sempre o quadro inteiro; só o recorte do comparador se move. */
function Sample({ kind }: { kind: "a" | "b" }) {
  return (
    <Image
      src={`/images/educacao/demonstracao/amostra-${kind}.webp`}
      alt={`Amostra ${kind.toUpperCase()}: gotas transparentes sobre fundo escuro.`}
      fill
      sizes="(min-width: 1312px) 644px, (min-width: 1024px) 50vw, 100vw"
      className="object-cover"
      draggable={false}
    />
  );
}

const steps = ["Observe", "Decida", "Entenda"] as const;

const lessons = [
  ["Observe uma fileira", "Escolha duas gotas vizinhas e repare no intervalo entre elas."],
  ["Compare os intervalos", "Em A, os espaços se repetem ao longo da fileira. Em B, algumas gotas quase se tocam e outras ficam afastadas."],
  ["Explique sua escolha", "Foi a regularidade do espaçamento que permitiu identificar a amostra A."]
];

export function DemoExperience({ signupOpen = false }: { signupOpen?: boolean }) {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<Option["id"] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const mounted = useRef(false);
  const selected = options.find((option) => option.id === choice) ?? null;
  const progress = ((step + (step === 2 && revealed >= 2 ? 1 : 0)) / steps.length) * 100;

  // Ao trocar de etapa, leva o foco (teclado e leitor de tela) para o título, sem rolar a página.
  useEffect(() => {
    if (mounted.current) heading.current?.focus({ preventScroll: true });
    mounted.current = true;
  }, [step]);

  // O botão "Revelar" some no último ponto: o foco passa para "Recomeçar" em vez de se perder.
  useEffect(() => {
    if (revealed === lessons.length - 1) again.current?.focus({ preventScroll: true });
  }, [revealed]);

  function restart() {
    setAttempt((value) => value + 1);
    setStep(0);
    setChoice(null);
    setRevealed(0);
  }

  const title = "text-2xl font-bold leading-tight outline-none sm:text-3xl";
  return (
    <div className="overflow-hidden rounded-[1.25rem] border border-[#d9d6d0] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-edu-line px-5 py-4 sm:px-8">
        <ol className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-semibold sm:gap-6 sm:text-[0.9375rem]" aria-label="Etapas da demonstração">
          {steps.map((name, index) => (
            <li key={name} aria-current={index === step ? "step" : undefined} className={cn("flex items-center gap-1.5 sm:gap-2", index === step ? "text-edu-ink" : "text-edu-stone")}>
              <span aria-hidden className={cn("grid h-6 w-6 place-items-center rounded-full border text-sm sm:h-7 sm:w-7 font-bold transition-colors duration-200", index <= step ? "border-edu-ink bg-edu-ink text-[#ffedc7]" : "border-edu-line")}>
                {index < step ? <Check className="h-3.5 w-3.5" strokeWidth={3.5} /> : index + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
        <p className="hidden text-sm text-edu-stone sm:block">Exercício de percepção visual</p>
      </div>
      <div className="h-[3px] bg-edu-line" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full origin-left bg-[#c9a46a] transition-transform duration-500" style={{ transform: `scaleX(${progress / 100})` }} />
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="border-b border-edu-line p-5 sm:p-8 lg:border-b-0 lg:border-r">
          <CompareFrame
            key={attempt}
            tone="gold"
            className="aspect-[5/3]"
            before={<Sample kind="a" />}
            after={<Sample kind="b" />}
            beforeLabel="A"
            afterLabel="B"
            label="Arraste a divisória ou use as setas para comparar A e B."
          />
        </div>

        <div key={step} className="edu-step-in flex flex-col p-5 sm:p-8 lg:min-h-[30rem]">
          {step === 0 && (
            <>
              <h3 ref={heading} tabIndex={-1} className={title}>Duas amostras, um olhar atento</h3>
              <p className="mt-4 text-lg text-edu-stone">Compare as gotas nas amostras A e B. O espaço entre as gotas vizinhas se repete ou varia?</p>
              <div className="mt-auto pt-8">
                <button type="button" onClick={() => setStep(1)} className="focus-ring edu-btn w-full sm:w-auto">Já observei <ArrowRight className="h-5 w-5" aria-hidden /></button>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h3 ref={heading} tabIndex={-1} className={title}>Qual amostra tem o espaçamento mais uniforme?</h3>
              <fieldset className="mt-5 grid gap-2.5">
                <legend className="sr-only">Escolha uma alternativa</legend>
                {options.map((option) => {
                  const isSelected = choice === option.id;
                  return (
                    <label
                      key={option.id}
                      className={cn(
                        "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 font-semibold transition-colors duration-200 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-edu-ink",
                        !isSelected ? "border-edu-line hover:border-edu-ink" : option.correct ? "border-edu-ink bg-[#fbf6ec]" : "border-[#906937] bg-[#fbf6ec]"
                      )}
                    >
                      <input type="radio" name="demo-choice" value={option.id} checked={isSelected} onChange={() => setChoice(option.id)} className="h-5 w-5 accent-edu-ink outline-none" />
                      {option.label}
                    </label>
                  );
                })}
              </fieldset>
              <div role="status">
                {selected && (
                  <div key={selected.id} className="edu-pop mt-5 flex gap-3">
                    {selected.correct ? <Check className="mt-0.5 h-6 w-6 shrink-0" strokeWidth={3} aria-hidden /> : <Lightbulb className="mt-0.5 h-6 w-6 shrink-0 text-[#775725]" aria-hidden />}
                    <p>{!selected.correct && <span className="sr-only">Ainda não. </span>}{selected.feedback}</p>
                  </div>
                )}
              </div>
              <div className="mt-auto flex flex-wrap justify-between gap-3 pt-8">
                <button type="button" onClick={() => setStep(0)} className="focus-ring edu-btn edu-btn-quiet"><ArrowLeft className="h-5 w-5" aria-hidden /> Voltar</button>
                <button type="button" onClick={() => setStep(2)} disabled={!selected?.correct} className="focus-ring edu-btn">Continuar <ArrowRight className="h-5 w-5" aria-hidden /></button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h3 ref={heading} tabIndex={-1} className={title}>Como reconhecer o padrão</h3>
              <ol className="mt-5 grid gap-5" aria-live="polite">
                {lessons.slice(0, revealed + 1).map(([name, text]) => (
                  <li key={name} className="edu-pop">
                    <p className="text-lg font-bold">{name}</p>
                    <p className="text-edu-stone">{text}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-auto flex flex-wrap justify-between gap-3 pt-8">
                <button ref={again} type="button" onClick={restart} className="focus-ring edu-btn edu-btn-quiet"><RotateCcw className="h-5 w-5" aria-hidden /> Recomeçar</button>
                {revealed < 2 ? (
                  <button type="button" onClick={() => setRevealed((value) => value + 1)} className="focus-ring edu-btn">Revelar próximo ponto <ArrowRight className="h-5 w-5" aria-hidden /></button>
                ) : (
                  signupOpen && <Link href="/educacao/cadastro" className="focus-ring edu-btn">Criar minha conta gratuita</Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <p className="border-t border-edu-line px-5 py-4 text-sm text-edu-stone sm:px-8">
        O retrato e as gotas são imagens ilustrativas geradas por IA. Os símbolos fazem parte do exercício. As imagens não representam diagnósticos, produtos ou resultados clínicos.
      </p>
    </div>
  );
}
