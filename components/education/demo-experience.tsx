"use client";

// Experiência demonstrativa pública da landing /educacao.
// Conteúdo NEUTRO: padrões gráficos sintéticos ("amostras demonstrativas"), sem relação com
// produtos, materiais, pacientes ou resultados clínicos. Serve apenas para mostrar a dinâmica
// (observar → decidir → receber explicação comentada). Nas experiências reais, as respostas
// são corrigidas no servidor e o gabarito não é enviado ao navegador antes da resposta.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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
      "Isso. Na amostra A os pontos seguem uma grade regular: a distância entre vizinhos se repete. Observar padrão, espaçamento e exceções antes de concluir é o raciocínio que as experiências treinam."
  },
  {
    id: "b",
    label: "Amostra B",
    correct: false,
    feedback:
      "Não desta vez. Na amostra B há regiões com pontos agrupados e áreas vazias. Volte ao comparador e arraste devagar sobre a linha divisória para notar a diferença de espaçamento."
  },
  {
    id: "c",
    label: "Não é possível afirmar",
    correct: false,
    feedback:
      "Cautela é uma boa atitude, mas aqui a imagem traz informação suficiente: compare o espaçamento entre os pontos vizinhos nas duas metades do comparador."
  }
];

// Gerador determinístico para a amostra irregular (mesmo desenho no servidor e no cliente).
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function SamplePattern({ kind }: { kind: "a" | "b" }) {
  const dots = useMemo(() => {
    if (kind === "a") {
      const list: Array<[number, number]> = [];
      for (let x = 20; x < 400; x += 32) for (let y = 20; y < 240; y += 32) list.push([x, y]);
      return list;
    }
    const random = seeded(7);
    const list: Array<[number, number]> = [];
    for (let i = 0; i < 84; i += 1) {
      const cluster = i % 3 === 0;
      const x = cluster ? 70 + random() * 90 : random() * 400;
      const y = cluster ? 50 + random() * 80 : random() * 240;
      list.push([x, y]);
    }
    return list;
  }, [kind]);
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className="block h-full w-full" aria-hidden>
      <rect width="400" height="240" fill={kind === "a" ? "#f1e6d4" : "#f5f4f2"} />
      {dots.map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r={6} fill={kind === "a" ? "#a8772c" : "#151515"} />
      ))}
    </svg>
  );
}

const steps = ["Observe", "Decida", "Entenda"] as const;

const lessons = [
  ["Observação guiada", "Imagens, comparadores, camadas e pontos clicáveis para explorar no seu ritmo."],
  ["Decisão com explicação", "Cada escolha recebe um comentário próprio. Em casos simulados, escolhas diferentes levam a caminhos diferentes."],
  ["Progresso guardado", "Com uma conta, você retoma de onde parou e acompanha sua evolução, de forma privada."]
];

export function DemoExperience({ signupOpen = false }: { signupOpen?: boolean }) {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<Option["id"] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  const selected = options.find((option) => option.id === choice) ?? null;
  const progress = ((step + (step === 2 && revealed >= 2 ? 1 : 0)) / steps.length) * 100;

  // Ao trocar de etapa, leva o foco (teclado e leitor de tela) para o título, sem rolar a página.
  useEffect(() => {
    if (mounted.current) heading.current?.focus({ preventScroll: true });
    mounted.current = true;
  }, [step]);

  function restart() {
    setStep(0);
    setChoice(null);
    setRevealed(0);
  }

  const title = "text-2xl font-bold leading-tight outline-none sm:text-3xl";
  return (
    <div className="overflow-hidden rounded-3xl border-2 border-edu-ink bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-edu-line px-5 py-4 sm:px-8">
        <ol className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.9375rem] font-semibold sm:gap-6" aria-label="Etapas da demonstração">
          {steps.map((name, index) => (
            <li key={name} aria-current={index === step ? "step" : undefined} className={cn("flex items-center gap-2", index === step ? "text-edu-ink" : "text-edu-stone")}>
              <span aria-hidden className={cn("grid h-6 w-6 place-items-center rounded-full text-white transition-colors duration-200", index < step ? "bg-edu-ink" : index === step ? "bg-edu-red" : "bg-edu-line")}>
                {index < step && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
              </span>
              {name}
            </li>
          ))}
        </ol>
        <p className="text-sm text-edu-stone">Demonstração com marcadores neutros</p>
      </div>
      <div className="h-1.5 bg-edu-fog" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full origin-left bg-edu-red transition-transform duration-500" style={{ transform: `scaleX(${progress / 100})` }} />
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="border-b border-edu-line p-5 sm:p-8 lg:border-b-0 lg:border-r">
          <CompareFrame
            className="aspect-[5/3]"
            before={<SamplePattern kind="a" />}
            after={<SamplePattern kind="b" />}
            beforeLabel="A"
            afterLabel="B"
            label="Arraste para comparar as amostras demonstrativas"
          />
        </div>

        <div key={step} className="edu-step-in flex flex-col p-5 sm:p-8 lg:min-h-[30rem]">
          {step === 0 && (
            <>
              <h3 ref={heading} tabIndex={-1} className={title}>Duas amostras, um olhar atento</h3>
              <p className="mt-4 text-lg text-edu-stone">Compare a amostra A com a amostra B. Repare na distância entre os pontos vizinhos: ela se repete ou varia?</p>
              <div className="mt-auto pt-8">
                <button type="button" onClick={() => setStep(1)} className="focus-ring edu-btn w-full sm:w-auto">Já observei <ArrowRight className="h-5 w-5" aria-hidden /></button>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h3 ref={heading} tabIndex={-1} className={title}>Qual amostra apresenta distribuição mais uniforme?</h3>
              <fieldset className="mt-5 grid gap-2.5">
                <legend className="sr-only">Escolha uma alternativa</legend>
                {options.map((option) => {
                  const isSelected = choice === option.id;
                  return (
                    <label
                      key={option.id}
                      className={cn(
                        "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 font-semibold transition-colors duration-200 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-edu-ink",
                        !isSelected ? "border-edu-line hover:border-edu-ink" : option.correct ? "border-edu-ok bg-edu-okSoft" : "border-edu-warn bg-edu-warnSoft"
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
                    {selected.correct ? <Check className="mt-0.5 h-6 w-6 shrink-0 text-edu-ok" strokeWidth={3} aria-hidden /> : <Lightbulb className="mt-0.5 h-6 w-6 shrink-0 text-edu-warn" aria-hidden />}
                    <p>{selected.feedback}</p>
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
              <h3 ref={heading} tabIndex={-1} className={title}>O que você acabou de experimentar</h3>
              <ol className="mt-5 grid gap-5" aria-live="polite">
                {lessons.slice(0, revealed + 1).map(([name, text]) => (
                  <li key={name} className="edu-pop">
                    <p className="text-lg font-bold">{name}</p>
                    <p className="text-edu-stone">{text}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-auto flex flex-wrap justify-between gap-3 pt-8">
                <button type="button" onClick={restart} className="focus-ring edu-btn edu-btn-quiet"><RotateCcw className="h-5 w-5" aria-hidden /> Recomeçar</button>
                {revealed < 2 ? (
                  <button type="button" onClick={() => setRevealed((value) => value + 1)} className="focus-ring edu-btn">Revelar próximo ponto <ArrowRight className="h-5 w-5" aria-hidden /></button>
                ) : (
                  signupOpen && <Link href="/educacao/cadastro" className="focus-ring edu-btn edu-btn-red">Criar minha conta gratuita</Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <p className="border-t border-edu-line px-5 py-4 text-sm text-edu-stone sm:px-8">
        Padrões gráficos sintéticos criados só para esta demonstração. Não representam produtos, materiais, tecidos ou resultados.
      </p>
    </div>
  );
}
