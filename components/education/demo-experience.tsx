"use client";

// Experiência demonstrativa pública da landing /educacao.
// Conteúdo NEUTRO: padrões gráficos sintéticos ("amostras demonstrativas"), sem relação com
// produtos, materiais, pacientes ou resultados clínicos. Serve apenas para mostrar a dinâmica
// (observar → decidir → receber explicação comentada). Nas experiências reais, as respostas
// são corrigidas no servidor e o gabarito não é enviado ao navegador antes da resposta.
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, MousePointerClick, RotateCcw, Sparkles, XCircle } from "lucide-react";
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
    <svg viewBox="0 0 400 240" className="h-full w-full" aria-hidden>
      <rect width="400" height="240" fill={kind === "a" ? "#f2ece3" : "#fbfaf8"} />
      {dots.map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r={6} fill={kind === "a" ? "#8a633d" : "#2b2b2b"} opacity={0.85} />
      ))}
    </svg>
  );
}

function Comparator() {
  const [position, setPosition] = useState(50);
  const inputId = useId();
  return (
    <div>
      <div className="relative aspect-[5/3] w-full overflow-hidden rounded-[1.25rem] ring-1 ring-il-line">
        <div className="absolute inset-0">
          <SamplePattern kind="b" />
        </div>
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
          <SamplePattern kind="a" />
        </div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-il-black" style={{ left: `${position}%` }}>
          <span className="absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-il-black text-white shadow-lg">
            <MousePointerClick className="h-4 w-4" aria-hidden />
          </span>
        </div>
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold">A</span>
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold">B</span>
      </div>
      <label htmlFor={inputId} className="mt-4 block text-sm font-semibold">
        Arraste para comparar as amostras demonstrativas
      </label>
      <input
        id={inputId}
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-valuetext={`${position}% da amostra A visível`}
        className="focus-ring mt-2 w-full accent-il-goldDark"
      />
    </div>
  );
}

const steps = [
  { title: "Observe", icon: Eye },
  { title: "Decida", icon: MousePointerClick },
  { title: "Entenda", icon: Sparkles }
] as const;

export function DemoExperience({ signupOpen = false }: { signupOpen?: boolean }) {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<Option["id"] | null>(null);
  const [revealed, setRevealed] = useState(0);
  const selected = options.find((option) => option.id === choice) ?? null;
  const progress = ((step + (step === 2 && revealed >= 2 ? 1 : 0)) / steps.length) * 100;

  function restart() {
    setStep(0);
    setChoice(null);
    setRevealed(0);
  }

  return (
    <div className="lg-panel-strong rounded-[2rem] p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="rounded-full bg-il-cream px-3 py-1 text-xs font-bold uppercase tracking-wide text-il-warm">
          Demonstração · marcadores neutros
        </p>
        <ol className="flex items-center gap-2 text-xs font-semibold" aria-label="Etapas da demonstração">
          {steps.map((item, index) => (
            <li key={item.title} className="flex items-center gap-2" aria-current={index === step ? "step" : undefined}>
              <span
                className={cn(
                  "grid h-7 w-7 place-items-center rounded-full ring-1 transition-colors duration-200 motion-reduce:transition-none",
                  index < step ? "bg-il-gold ring-il-gold" : index === step ? "bg-il-black text-white ring-il-black" : "bg-white ring-il-line"
                )}
              >
                <item.icon className="h-3.5 w-3.5" aria-hidden />
              </span>
              <span className={cn("hidden sm:inline", index === step ? "text-il-black" : "text-neutral-500")}>{item.title}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-il-line/60" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full rounded-full bg-il-goldDark transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
      </div>

      <div className="mt-6" aria-live="polite">
        {step === 0 && (
          <section>
            <h3 className="text-xl font-black">Duas amostras, um olhar atento</h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
              Compare a amostra A com a amostra B. Repare no espaçamento entre os pontos vizinhos.
            </p>
            <div className="mt-5">
              <Comparator />
            </div>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setStep(1)} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-il-black px-5 text-sm font-semibold text-white hover:bg-il-graphite">
                Já observei <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section>
            <h3 className="text-xl font-black">Qual amostra apresenta distribuição mais uniforme?</h3>
            <fieldset className="mt-5 grid gap-3 sm:grid-cols-3">
              <legend className="sr-only">Escolha uma alternativa</legend>
              {options.map((option) => {
                const isSelected = choice === option.id;
                return (
                  <label
                    key={option.id}
                    className={cn(
                      "focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-il-gold flex min-h-14 cursor-pointer items-center gap-3 rounded-[1rem] border px-4 py-3 text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none",
                      isSelected
                        ? option.correct
                          ? "border-il-goldDark bg-il-cream"
                          : "border-il-black bg-white"
                        : "border-il-line bg-white/80 hover:border-neutral-400"
                    )}
                  >
                    <input
                      type="radio"
                      name="demo-choice"
                      value={option.id}
                      checked={isSelected}
                      onChange={() => setChoice(option.id)}
                      className="h-4 w-4 accent-il-goldDark"
                    />
                    {option.label}
                  </label>
                );
              })}
            </fieldset>
            {selected && (
              <div className={cn("mt-5 flex gap-3 rounded-[1rem] p-4 text-sm leading-6", selected.correct ? "bg-il-cream" : "bg-white ring-1 ring-il-line")}>
                {selected.correct ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-il-goldDark" aria-hidden />
                ) : (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-il-black" aria-hidden />
                )}
                <p>
                  <strong>{selected.correct ? "Resposta comentada. " : "Explicação. "}</strong>
                  {selected.feedback}
                </p>
              </div>
            )}
            <div className="mt-6 flex flex-wrap justify-between gap-3">
              <button type="button" onClick={() => setStep(0)} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-white/70">
                <ArrowLeft className="h-4 w-4" aria-hidden /> Rever as amostras
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={!selected?.correct}
                className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-il-black px-5 text-sm font-semibold text-white hover:bg-il-graphite disabled:opacity-50"
              >
                Continuar <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section>
            <h3 className="text-xl font-black">O que você acabou de experimentar</h3>
            <ol className="mt-5 grid gap-3">
              {[
                ["Observação guiada", "Imagens, comparadores, camadas e pontos clicáveis para explorar no seu ritmo."],
                ["Decisão com explicação", "Cada escolha recebe um comentário próprio. Em casos simulados, escolhas diferentes levam a caminhos diferentes."],
                ["Progresso guardado", "Com uma conta, você retoma de onde parou e acompanha sua evolução, de forma privada."]
              ].map(([title, text], index) =>
                index <= revealed ? (
                  <li key={title} className="rounded-[1rem] bg-white/85 p-4 ring-1 ring-il-line">
                    <p className="font-black">{title}</p>
                    <p className="mt-1 text-sm leading-6 text-neutral-600">{text}</p>
                  </li>
                ) : null
              )}
            </ol>
            <div className="mt-6 flex flex-wrap justify-between gap-3">
              <button type="button" onClick={restart} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-white/70">
                <RotateCcw className="h-4 w-4" aria-hidden /> Recomeçar
              </button>
              {revealed < 2 ? (
                <button type="button" onClick={() => setRevealed((value) => value + 1)} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-il-black px-5 text-sm font-semibold text-white hover:bg-il-graphite">
                  Revelar próximo ponto <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              ) : (
                signupOpen && (
                  <Link href="/educacao/cadastro" className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-il-gold px-5 text-sm font-bold text-il-black hover:bg-[#d4b27c]">
                    Criar minha conta gratuita <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )
              )}
            </div>
          </section>
        )}
      </div>
      <p className="mt-6 text-xs leading-5 text-neutral-500">
        Padrões gráficos sintéticos criados só para esta demonstração. Não representam produtos, materiais, tecidos ou resultados.
      </p>
    </div>
  );
}
