"use client";

// Renderizadores dos blocos. Recebem apenas props públicas (validadas no servidor).
// Texto é sempre renderizado como texto (sem HTML). Interações funcionam com teclado.
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ExternalLink, Pause, Play, Plus, ShieldAlert } from "lucide-react";
import type { PublicEvaluation } from "@/app/actions/education-player";
import { CompareFrame } from "@/components/education/compare-frame";
import { cn } from "@/lib/utils";
import "../edu-theme.css";

type Img = { mediaId?: string; src?: string; alt: string; isSimulation?: boolean };
type Opt = { id: string; label: string };
export type MediaUrls = Record<string, string>;

function imageUrl(image: Img, media: MediaUrls) {
  return image.mediaId ? media[image.mediaId] : image.src;
}

const titleClass = "text-2xl font-extrabold leading-[1.15] sm:text-3xl";
const promptClass = "text-xl font-bold leading-snug sm:text-2xl";
const fill = (percent: number) => ({ "--fill": `${percent}%` }) as React.CSSProperties;

function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index} className={cn("leading-[1.65]", className)}>
          {paragraph}
        </p>
      ))}
    </>
  );
}

export function SimulationTag() {
  return (
    <span className="inline-flex items-center gap-1 w-fit rounded-lg bg-edu-warnSoft px-2.5 py-1 text-sm font-semibold text-edu-warn">
      <ShieldAlert className="h-4 w-4" aria-hidden /> Simulação educacional fictícia
    </span>
  );
}

export function Picture({ image, media, className }: { image: Img; media: MediaUrls; className?: string }) {
  const url = imageUrl(image, media);
  return (
    <figure className={cn("relative overflow-hidden rounded-2xl bg-edu-fog", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={image.alt} className="h-full w-full object-contain" loading="lazy" draggable={false} />
      ) : (
        <div className="grid aspect-video place-items-center p-6 text-center text-sm text-edu-stone">Imagem indisponível: {image.alt}</div>
      )}
      {image.isSimulation && <span className="absolute left-3 top-3"><SimulationTag /></span>}
    </figure>
  );
}

// ------------------------------------------------------------------ expositivos
export function RichTextView({ props }: { props: { title?: string; body: string; tone: string } }) {
  return (
    <div className={cn("grid gap-5", props.tone === "note" && "rounded-2xl bg-edu-fog p-5 sm:p-8")}>
      {props.tone === "simulation" && <SimulationTag />}
      {props.title && <h2 className="text-3xl font-extrabold leading-[1.08] sm:text-4xl">{props.title}</h2>}
      <Paragraphs text={props.body} className="text-lg sm:text-xl" />
    </div>
  );
}

export function ImageView({ props, media }: { props: { image: Img; caption?: string; credit?: string }; media: MediaUrls }) {
  return (
    <div className="grid gap-2">
      <Picture image={props.image} media={media} />
      {(props.caption || props.credit) && (
        <p className="text-edu-stone">
          {props.caption} {props.credit && <span className="text-edu-stone">· {props.credit}</span>}
        </p>
      )}
    </div>
  );
}

export function ProgressiveRevealView({ props }: { props: { title?: string; intro?: string; steps: Array<{ id: string; label: string; content: string }> } }) {
  const [shown, setShown] = useState(1);
  return (
    <div className="grid gap-6">
      {props.title && <h2 className={titleClass}>{props.title}</h2>}
      {props.intro && <Paragraphs text={props.intro} className="text-lg text-edu-stone" />}
      <ol className="grid" aria-live="polite">
        {props.steps.slice(0, shown).map((step, index) => (
          <li key={step.id} className={cn("relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-4 pb-8", index > 0 && "edu-step-in")}>
            {(index < shown - 1 || shown < props.steps.length) && <span aria-hidden className="absolute bottom-0 left-[1.0625rem] top-9 w-0.5 bg-edu-line" />}
            <span aria-hidden className={cn("grid h-9 w-9 place-items-center rounded-full font-bold text-white", index === shown - 1 ? "bg-edu-red" : "bg-edu-ink")}>{index + 1}</span>
            <div>
              <p className="pt-1 text-xl font-bold">{step.label}</p>
              <div className="mt-2 grid gap-3"><Paragraphs text={step.content} className="text-lg" /></div>
            </div>
          </li>
        ))}
      </ol>
      {shown < props.steps.length && (
        <button type="button" onClick={() => setShown((value) => value + 1)} className="focus-ring edu-btn edu-btn-line -mt-6 w-fit">
          <Plus className="h-5 w-5" aria-hidden /> Revelar: {props.steps[shown].label}
        </button>
      )}
    </div>
  );
}

export function ComparisonSliderView({ props, media }: { props: { title?: string; before: Img; after: Img; beforeLabel: string; afterLabel: string; caption?: string }; media: MediaUrls }) {
  const before = imageUrl(props.before, media);
  const after = imageUrl(props.after, media);
  return (
    <div className="grid gap-4">
      {props.title && <h2 className={titleClass}>{props.title}</h2>}
      {props.caption && <p className="text-lg text-edu-stone">{props.caption}</p>}
      <CompareFrame
        className="aspect-[16/10] max-w-[max(18rem,calc((100dvh-22rem)*1.6))]"
        /* eslint-disable-next-line @next/next/no-img-element */
        before={before && <img src={before} alt={props.before.alt} className="h-full w-full object-cover" draggable={false} />}
        /* eslint-disable-next-line @next/next/no-img-element */
        after={after && <img src={after} alt={props.after.alt} className="h-full w-full object-cover" draggable={false} />}
        beforeLabel={props.beforeLabel}
        afterLabel={props.afterLabel}
        label={`Arraste para comparar ${props.beforeLabel} e ${props.afterLabel}`}
        tag={(props.before.isSimulation || props.after.isSimulation) && <SimulationTag />}
      />
    </div>
  );
}

export function HotspotImageView({ props, media }: { props: { title?: string; image: Img; hotspots: Array<{ id: string; x: number; y: number; label: string; description: string }> }; media: MediaUrls }) {
  const [active, setActive] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const current = props.hotspots.find((item) => item.id === active) ?? null;
  function select(id: string) {
    setActive(id === active ? null : id);
    setSeen((value) => (value.includes(id) ? value : [...value, id]));
  }
  return (
    <div className="edu-split">
      <div className="relative">
        <Picture image={props.image} media={media} />
        {props.hotspots.map((spot, index) => (
          <button
            key={spot.id}
            type="button"
            onClick={() => select(spot.id)}
            aria-pressed={spot.id === active}
            aria-label={`Ponto ${index + 1}: ${spot.label}`}
            className={cn(
              "focus-ring absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-white font-bold text-white shadow-lg transition-colors duration-200",
              spot.id === active ? "bg-edu-red" : "bg-edu-ink hover:bg-edu-red"
            )}
            style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <div className="edu-split-side grid content-start gap-5">
        {props.title && <h2 className={titleClass}>{props.title}</h2>}
        <div aria-live="polite" className="min-h-28">
          {current ? (
            <div key={current.id} className="edu-step-in">
              <p className="text-xl font-bold">{current.label}</p>
              <div className="mt-2 grid gap-3"><Paragraphs text={current.description} className="text-lg" /></div>
            </div>
          ) : (
            <p className="text-lg text-edu-stone">Selecione um ponto numerado para ver a explicação.</p>
          )}
        </div>
        <p className="text-[0.9375rem] font-semibold text-edu-stone">{seen.length} de {props.hotspots.length} explorados</p>
      </div>
    </div>
  );
}

export function TimelineView({ props, media }: { props: { title?: string; isSimulation: boolean; events: Array<{ id: string; label: string; title: string; description: string; image?: Img }> }; media: MediaUrls }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLOListElement>(null);
  const event = props.events[index];
  // No celular a linha rola de lado: mantém o momento atual visível.
  useEffect(() => {
    const list = track.current;
    const item = list?.children[index] as HTMLElement | undefined;
    if (list && item) list.scrollLeft = item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2;
  }, [index]);
  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        {props.isSimulation && <SimulationTag />}
        {props.title && <h2 className={titleClass}>{props.title}</h2>}
      </div>
      <ol ref={track} className="relative flex overflow-x-auto pb-2 motion-safe:scroll-smooth" aria-label="Momentos">
        {props.events.map((item, itemIndex) => (
          <li key={item.id} className="relative min-w-[8.5rem] flex-1">
            {itemIndex > 0 && <span aria-hidden className={cn("absolute left-0 right-1/2 top-[1.1875rem] h-[3px]", itemIndex <= index ? "bg-edu-ink" : "bg-edu-line")} />}
            {itemIndex < props.events.length - 1 && <span aria-hidden className={cn("absolute left-1/2 right-0 top-[1.1875rem] h-[3px]", itemIndex < index ? "bg-edu-ink" : "bg-edu-line")} />}
            <button
              type="button"
              onClick={() => setIndex(itemIndex)}
              aria-current={itemIndex === index ? "step" : undefined}
              className="focus-ring relative flex w-full flex-col items-center gap-2 rounded-xl px-2 pb-2 pt-1.5 text-center text-[0.9375rem] font-semibold leading-tight"
            >
              <span aria-hidden className={cn("grid h-7 w-7 place-items-center rounded-full border-[3px] transition-colors duration-200", itemIndex === index ? "border-edu-red bg-edu-red" : itemIndex < index ? "border-edu-ink bg-edu-ink text-white" : "border-edu-line bg-white")}>
                {itemIndex < index && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
              </span>
              <span className={itemIndex === index ? "text-edu-ink" : "text-edu-stone"}>{item.label}</span>
            </button>
          </li>
        ))}
      </ol>
      <div aria-live="polite">
        <div key={event.id} className={cn("edu-step-in", event.image && "edu-split")}>
          {event.image && <Picture image={event.image} media={media} />}
          <div className="rounded-2xl bg-edu-fog p-6 sm:p-8">
            <h3 className="text-2xl font-bold">{event.title}</h3>
            <div className="mt-3 grid gap-3"><Paragraphs text={event.description} className="text-lg" /></div>
          </div>
        </div>
      </div>
      <div className="flex justify-between gap-3">
        <button type="button" disabled={index === 0} onClick={() => setIndex((value) => value - 1)} className="focus-ring edu-btn edu-btn-quiet disabled:invisible"><ArrowLeft className="h-5 w-5" aria-hidden /> Anterior</button>
        <button type="button" disabled={index === props.events.length - 1} onClick={() => setIndex((value) => value + 1)} className="focus-ring edu-btn edu-btn-line disabled:invisible">Próximo momento <ArrowRight className="h-5 w-5" aria-hidden /></button>
      </div>
    </div>
  );
}

export function ReferencesView({ props }: { props: { items: Array<{ id: string; citation: string; url?: string; doi?: string }> } }) {
  return (
    <div className="grid gap-3">
      <h2 className={titleClass}>Referências</h2>
      <ol className="grid list-decimal gap-3 pl-6 text-[1.0625rem]">
        {props.items.map((item) => (
          <li key={item.id}>
            {item.citation}
            {item.doi && <span className="text-edu-stone"> · DOI {item.doi}</span>}
            {item.url && (
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="focus-ring ml-1 inline-flex items-center gap-1 rounded font-semibold underline underline-offset-4">
                acessar <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function SummaryView({ props }: { props: { title?: string; points: string[]; closing?: string } }) {
  return (
    <div className="edu-dark grid gap-8 rounded-3xl bg-edu-ink p-6 text-white sm:p-10">
      <h2 className="text-3xl font-extrabold leading-[1.08] sm:text-4xl">{props.title ?? "O que você aprendeu"}</h2>
      <ul className="grid gap-5">
        {props.points.map((point, index) => (
          <li key={index} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-4 text-lg sm:text-xl">
            <span aria-hidden className="mt-0.5 grid h-7 w-7 place-items-center rounded-full bg-edu-red"><Check className="h-4 w-4" strokeWidth={3.5} /></span>
            {point}
          </li>
        ))}
      </ul>
      {props.closing && <p className="text-white/75">{props.closing}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ interativos
type InteractiveProps<P> = {
  props: P;
  media: MediaUrls;
  evaluation: PublicEvaluation | null;
  disabled: boolean;
  onSubmit: (response: unknown) => void;
  // Comentário da resposta, exibido junto da pergunta (não no fim da página).
  feedback?: React.ReactNode;
};

function SubmitButton({ disabled, label = "Responder" }: { disabled: boolean; label?: string }) {
  return (
    <button type="submit" disabled={disabled} className="focus-ring edu-btn edu-btn-red w-full sm:w-fit">
      {label}
    </button>
  );
}

function ChoiceList({ name, options, multiple, selected, onChange, locked, correct }: { name: string; options: Opt[]; multiple: boolean; selected: string[]; onChange: (value: string[]) => void; locked: boolean; correct: string[] | null }) {
  return (
    <fieldset className="grid gap-3">
      <legend className="sr-only">Alternativas</legend>
      {options.map((option) => {
        const checked = selected.includes(option.id);
        const isRight = correct?.includes(option.id);
        const isMiss = Boolean(correct) && checked && !isRight;
        return (
          <label
            key={option.id}
            className={cn(
              "flex min-h-[3.75rem] items-center gap-4 rounded-2xl border-2 px-4 py-3.5 text-[1.0625rem] font-semibold leading-snug transition-colors duration-200 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-edu-ink",
              isRight ? "border-edu-ok bg-edu-okSoft" : isMiss ? "border-edu-warn bg-edu-warnSoft" : checked ? "border-edu-ink bg-edu-fog" : "border-edu-line bg-white",
              locked ? "cursor-default" : "cursor-pointer hover:border-edu-ink"
            )}
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={option.id}
              checked={checked}
              disabled={locked}
              onChange={() => onChange(multiple ? (checked ? selected.filter((value) => value !== option.id) : [...selected, option.id]) : [option.id])}
              className="h-5 w-5 shrink-0 accent-edu-ink outline-none"
            />
            <span className="min-w-0 flex-1">{option.label}</span>
            {isRight && <span className="inline-flex items-center gap-1 text-[0.9375rem] font-bold text-edu-ok"><Check className="h-5 w-5" strokeWidth={3} aria-hidden /><span>Correta</span></span>}
            {isMiss && <span className="text-[0.9375rem] font-bold text-edu-warn">Sua resposta</span>}
          </label>
        );
      })}
    </fieldset>
  );
}

export function MultipleChoiceView({ props, media, evaluation, disabled, onSubmit, feedback }: InteractiveProps<{ prompt: string; image?: Img; options: Opt[] }>) {
  const [selected, setSelected] = useState<string[]>([]);
  const name = useId();
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const correct = typeof evaluation?.reveal.correctOptionId === "string" ? [evaluation.reveal.correctOptionId] : null;
  return (
    <form className={props.image ? "edu-split" : undefined} onSubmit={(event) => { event.preventDefault(); if (selected[0]) onSubmit({ optionId: selected[0] }); }}>
      {props.image && <Picture image={props.image} media={media} />}
      <div className="edu-split-side grid gap-6">
      <h2 className={promptClass}>{props.prompt}</h2>
      <ChoiceList name={name} options={props.options} multiple={false} selected={selected} onChange={setSelected} locked={locked} correct={correct} />
      {!locked && <SubmitButton disabled={disabled || !selected.length} label={evaluation?.canRetry ? "Tentar novamente" : "Responder"} />}
      {feedback}
      </div>
    </form>
  );
}

export function MultipleResponseView({ props, media, evaluation, disabled, onSubmit, feedback }: InteractiveProps<{ prompt: string; image?: Img; options: Opt[] }>) {
  const [selected, setSelected] = useState<string[]>([]);
  const name = useId();
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const correct = Array.isArray(evaluation?.reveal.correctOptionIds) ? (evaluation.reveal.correctOptionIds as string[]) : null;
  return (
    <form className={props.image ? "edu-split" : undefined} onSubmit={(event) => { event.preventDefault(); if (selected.length) onSubmit({ optionIds: selected }); }}>
      {props.image && <Picture image={props.image} media={media} />}
      <div className="edu-split-side grid gap-6">
      <h2 className={promptClass}>{props.prompt}</h2>
      <p className="-mt-3 text-edu-stone">Marque todas as alternativas que se aplicam.</p>
      <ChoiceList name={name} options={props.options} multiple selected={selected} onChange={setSelected} locked={locked} correct={correct} />
      {!locked && <SubmitButton disabled={disabled || !selected.length} label={evaluation?.canRetry ? "Tentar novamente" : "Responder"} />}
      {feedback}
      </div>
    </form>
  );
}

export function OrderingView({ props, evaluation, disabled, onSubmit, feedback }: InteractiveProps<{ prompt: string; items: Opt[] }>) {
  const [order, setOrder] = useState(props.items.map((item) => item.id));
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const correctOrder = Array.isArray(evaluation?.reveal.correctOrder) ? (evaluation.reveal.correctOrder as string[]) : null;
  const label = (value: string) => props.items.find((item) => item.id === value)?.label ?? value;
  // Os botões da ponta usam aria-disabled (e não disabled) para o teclado não perder o foco.
  const move = (index: number, delta: number) =>
    setOrder((current) => {
      if (!current[index + delta]) return current;
      const next = [...current];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
  const arrow = "focus-ring grid h-11 w-11 place-items-center rounded-xl hover:bg-edu-fog aria-disabled:cursor-default aria-disabled:opacity-25 aria-disabled:hover:bg-transparent";
  return (
    <form className="grid gap-6" onSubmit={(event) => { event.preventDefault(); onSubmit({ order }); }}>
      <h2 className={promptClass}>{props.prompt}</h2>
      <ol className="grid gap-3" aria-live="polite">
        {order.map((value, index) => {
          const right = correctOrder && correctOrder[index] === value;
          return (
            <li key={value} className={cn("flex min-h-[3.75rem] items-center gap-4 rounded-2xl border-2 bg-white py-2 pl-4 pr-2 text-[1.0625rem] font-semibold leading-snug", !correctOrder ? "border-edu-line" : right ? "border-edu-ok bg-edu-okSoft" : "border-edu-warn bg-edu-warnSoft")}>
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-edu-ink text-[0.9375rem] font-bold text-white">{index + 1}</span>
              <span className="min-w-0 flex-1">{label(value)}</span>
              {!locked && (
                <span className="flex shrink-0">
                  <button type="button" onClick={() => move(index, -1)} aria-disabled={index === 0} aria-label={`Subir ${label(value)}`} className={arrow}><ArrowUp className="h-5 w-5" aria-hidden /></button>
                  <button type="button" onClick={() => move(index, 1)} aria-disabled={index === order.length - 1} aria-label={`Descer ${label(value)}`} className={arrow}><ArrowDown className="h-5 w-5" aria-hidden /></button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {correctOrder && correctOrder.some((value, index) => order[index] !== value) && (
        <div className="rounded-2xl bg-edu-fog p-5">
          <p className="font-bold">Sequência esperada</p>
          <ol className="mt-2 grid list-decimal gap-1 pl-5">{correctOrder.map((value) => <li key={value}>{label(value)}</li>)}</ol>
        </div>
      )}
      {!locked && <SubmitButton disabled={disabled} label={evaluation?.canRetry ? "Tentar novamente" : "Confirmar ordem"} />}
      {feedback}
    </form>
  );
}

export function MatchingView({ props, evaluation, disabled, onSubmit, feedback }: InteractiveProps<{ prompt: string; left: Opt[]; right: Opt[] }>) {
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const expected = evaluation?.reveal.pairs as Record<string, string> | undefined;
  const complete = props.left.every((item) => pairs[item.id]);
  return (
    <form className="grid gap-6" onSubmit={(event) => { event.preventDefault(); if (complete) onSubmit({ pairs }); }}>
      <h2 className={promptClass}>{props.prompt}</h2>
      <div className="grid gap-2">
        {props.left.map((item) => {
          const selectId = `${item.id}-par`;
          const right = expected && expected[item.id] === pairs[item.id];
          return (
            <div key={item.id} className={cn("grid min-w-0 gap-3 rounded-2xl border-2 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-center", expected ? (right ? "border-edu-ok bg-edu-okSoft" : "border-edu-warn bg-edu-warnSoft") : pairs[item.id] ? "border-edu-ink" : "border-edu-line")}>
              <label htmlFor={selectId} className="text-[1.0625rem] font-semibold leading-snug">{item.label}</label>
              <select
                id={selectId}
                value={pairs[item.id] ?? ""}
                disabled={locked}
                onChange={(event) => setPairs((current) => ({ ...current, [item.id]: event.target.value }))}
                className="focus-ring min-h-12 w-full min-w-0 max-w-full truncate rounded-xl border-2 border-edu-line bg-white px-3 text-base hover:border-edu-ink disabled:border-transparent disabled:text-edu-ink disabled:opacity-100"
              >
                <option value="">Escolha…</option>
                {props.right.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
              {expected && !right && (
                <p className="text-[0.9375rem] sm:col-span-2">Par esperado: {props.right.find((option) => option.id === expected[item.id])?.label}</p>
              )}
            </div>
          );
        })}
      </div>
      {!locked && <SubmitButton disabled={disabled || !complete} label={evaluation?.canRetry ? "Tentar novamente" : "Conferir associações"} />}
      {feedback}
    </form>
  );
}

export function BranchingDecisionView({ props, evaluation, disabled, onSubmit, feedback }: InteractiveProps<{ prompt: string; context?: string; options: Opt[] }>) {
  const [selected, setSelected] = useState<string[]>([]);
  const name = useId();
  const locked = Boolean(evaluation);
  return (
    <form className="grid gap-6" onSubmit={(event) => { event.preventDefault(); if (selected[0]) onSubmit({ optionId: selected[0] }); }}>
      {props.context && <div className="grid gap-3"><Paragraphs text={props.context} className="text-lg text-edu-stone" /></div>}
      <h2 className={titleClass}>{props.prompt}</h2>
      <p className="-mt-2 text-edu-stone">Cada escolha leva a um caminho e recebe um comentário. A decisão não pode ser alterada depois de confirmada.</p>
      <ChoiceList name={name} options={props.options} multiple={false} selected={selected} onChange={setSelected} locked={locked} correct={null} />
      {!locked && <SubmitButton disabled={disabled || !selected.length} label="Confirmar decisão" />}
      {feedback}
    </form>
  );
}

// ------------------------------------------------------------------ Fase 6
export function LayeredImageView({ props, media }: { props: { title?: string; base: Img; layers: Array<{ id: string; label: string; description?: string; image: Img; visibleByDefault: boolean }>; caption?: string }; media: MediaUrls }) {
  const [visible, setVisible] = useState<Record<string, boolean>>(() => Object.fromEntries(props.layers.map((layer) => [layer.id, layer.visibleByDefault])));
  const [opacity, setOpacity] = useState(100);
  const [focus, setFocus] = useState<string | null>(null);
  const described = props.layers.find((layer) => layer.id === focus);
  const opacityId = useId();
  const base = imageUrl(props.base, media);
  return (
    <div className="grid gap-4">
      <div className="edu-split">
        <div className="relative overflow-hidden rounded-2xl bg-edu-fog">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {base && <img src={base} alt={props.base.alt} className="block w-full" draggable={false} />}
          {props.layers.map((layer) => {
            const url = imageUrl(layer.image, media);
            return url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={layer.id}
                src={url}
                alt={visible[layer.id] ? layer.image.alt : ""}
                aria-hidden={!visible[layer.id]}
                className="absolute inset-0 h-full w-full transition-opacity duration-300 motion-reduce:transition-none"
                style={{ opacity: visible[layer.id] ? opacity / 100 : 0 }}
                draggable={false}
              />
            ) : null;
          })}
          {(props.base.isSimulation || props.layers.some((layer) => layer.image.isSimulation)) && <span className="absolute left-3 top-3"><SimulationTag /></span>}
        </div>
        <div className="edu-split-side grid content-start gap-5">
          {props.title && <h2 className={titleClass}>{props.title}</h2>}
          <fieldset className="grid gap-2.5">
            <legend className="sr-only">Camadas</legend>
            {props.layers.map((layer) => (
              <label key={layer.id} className="flex min-h-[3.25rem] cursor-pointer items-center justify-between gap-3 rounded-2xl border-2 border-edu-line bg-white px-4 text-[1.0625rem] font-semibold transition-colors duration-200 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-edu-ink hover:border-edu-ink has-[:checked]:border-edu-ink">
                {layer.label}
                <input type="checkbox" checked={visible[layer.id]} onChange={(event) => { setVisible({ ...visible, [layer.id]: event.target.checked }); setFocus(layer.id); }} className="edu-switch" />
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor={opacityId} className="flex justify-between text-[0.9375rem] font-semibold"><span>Intensidade das camadas</span><span className="tabular-nums">{opacity}%</span></label>
            <input id={opacityId} type="range" min={10} max={100} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} style={fill(((opacity - 10) / 90) * 100)} className="edu-range" />
          </div>
          <div aria-live="polite" className="rounded-2xl bg-edu-fog p-4 text-[1.0625rem]">
            {described?.description ? <><strong>{described.label}. </strong>{described.description}</> : <span className="text-edu-stone">Ative uma camada para ver a explicação.</span>}
          </div>
        </div>
      </div>
      {props.caption && <p className="text-edu-stone">{props.caption}</p>}
    </div>
  );
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
  query?.addEventListener?.("change", onChange);
  return () => query?.removeEventListener?.("change", onChange);
}
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => Boolean(window.matchMedia?.(REDUCED_MOTION_QUERY).matches),
    () => false
  );
}

export function AnimationView({ props, media }: { props: { title?: string; frames: Array<{ id: string; image: Img; caption?: string }>; frameDurationMs: number; caption?: string }; media: MediaUrls }) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const sliderId = useId();
  // Quem prefere menos movimento avança quadro a quadro: o botão nunca inicia a reprodução.
  const reducedMotion = usePrefersReducedMotion();
  const lastFrame = props.frames.length - 1;
  function togglePlayback() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (reducedMotion) {
      setFrame(frame >= lastFrame ? 0 : frame + 1);
      return;
    }
    if (frame >= lastFrame) setFrame(0);
    setPlaying(true);
  }
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setFrame((value) => {
        if (value >= props.frames.length - 1) {
          setPlaying(false);
          return value;
        }
        return value + 1;
      });
    }, props.frameDurationMs);
    return () => window.clearInterval(timer);
  }, [playing, props.frames.length, props.frameDurationMs]);
  const current = props.frames[frame];
  return (
    <div className="grid gap-3">
      {props.title && <h2 className={titleClass}>{props.title}</h2>}
      <Picture image={current.image} media={media} />
      <p aria-live="polite" className="min-h-7 text-lg font-semibold">{current.caption}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={togglePlayback} className="focus-ring edu-btn">
          {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}{" "}
          {playing ? "Pausar" : frame >= lastFrame ? (reducedMotion ? "Voltar ao início" : "Repetir") : reducedMotion ? "Próximo quadro" : "Reproduzir"}
        </button>
        <label htmlFor={sliderId} className="sr-only">Quadro da animação</label>
        <input id={sliderId} type="range" min={0} max={props.frames.length - 1} value={frame} onChange={(event) => { setPlaying(false); setFrame(Number(event.target.value)); }} aria-valuetext={`Quadro ${frame + 1} de ${props.frames.length}`} style={fill(lastFrame ? (frame / lastFrame) * 100 : 100)} className="edu-range min-w-32 flex-1" />
        <span className="font-semibold tabular-nums text-edu-stone">{frame + 1}/{props.frames.length}</span>
      </div>
      {props.caption && <p className="text-edu-stone">{props.caption}</p>}
    </div>
  );
}

export function VisualIdentificationView({ props, media, evaluation, disabled, onSubmit, feedback }: InteractiveProps<{ prompt: string; image: Img; allowRetry: boolean }>) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const targets = Array.isArray(evaluation?.reveal.targets) ? (evaluation.reveal.targets as Array<{ id: string; x: number; y: number; radius: number }>) : [];
  const url = imageUrl(props.image, media);
  const clamp = (value: number) => Math.min(1, Math.max(0, Math.round(value * 1000) / 1000));
  return (
    <form className="edu-split" onSubmit={(event) => { event.preventDefault(); if (point) onSubmit(point); }}>
      <div
        role="application"
        tabIndex={locked ? -1 : 0}
        aria-label={`Imagem para marcação: ${props.image.alt}. ${point ? `Marcação em ${Math.round(point.x * 100)}% horizontal e ${Math.round(point.y * 100)}% vertical.` : "Sem marcação."}`}
        onClick={(event) => {
          if (locked) return;
          const box = event.currentTarget.getBoundingClientRect();
          setPoint({ x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) });
        }}
        onKeyDown={(event) => {
          if (locked) return;
          const step = event.shiftKey ? 0.1 : 0.02;
          const current = point ?? { x: 0.5, y: 0.5 };
          const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
          const move = moves[event.key];
          if (move) {
            event.preventDefault();
            setPoint({ x: clamp(current.x + move[0]), y: clamp(current.y + move[1]) });
          }
        }}
        className={cn("focus-ring relative overflow-hidden rounded-2xl bg-edu-fog", !locked && "cursor-crosshair")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" className="block w-full" draggable={false} /> : <div className="grid aspect-video place-items-center text-sm">Imagem indisponível</div>}
        {targets.map((item) => (
          <span key={item.id} aria-hidden className="absolute rounded-full border-[3px] border-dashed border-edu-ok bg-edu-ok/10" style={{ left: `${(item.x - item.radius) * 100}%`, top: `${(item.y - item.radius) * 100}%`, width: `${item.radius * 200}%`, height: `${item.radius * 200}%` }} />
        ))}
        {point && <span aria-hidden className="absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-edu-red shadow-lg" style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }} />}
        {props.image.isSimulation && <span className="absolute left-3 top-3"><SimulationTag /></span>}
      </div>
      <div className="edu-split-side grid gap-6">
      <h2 className={promptClass}>{props.prompt}</h2>
      <p className="-mt-3 text-edu-stone">Toque ou clique na imagem para marcar. Pelo teclado, foque a imagem e use as setas.</p>
      {targets.length > 0 && <p className="text-edu-stone">A área tracejada indica a resposta esperada.</p>}
      {!locked && <SubmitButton disabled={disabled || !point} label={evaluation?.canRetry ? "Tentar novamente" : "Confirmar marcação"} />}
      {feedback}
      </div>
    </form>
  );
}
