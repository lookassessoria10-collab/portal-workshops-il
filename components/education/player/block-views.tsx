"use client";

// Renderizadores dos blocos. Recebem apenas props públicas (validadas no servidor).
// Texto é sempre renderizado como texto (sem HTML). Interações funcionam com teclado.
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowUp, ChevronRight, ExternalLink, MapPin, Pause, Play, ShieldAlert } from "lucide-react";
import type { PublicEvaluation } from "@/app/actions/education-player";
import { cn } from "@/lib/utils";

type Img = { mediaId?: string; src?: string; alt: string; isSimulation?: boolean };
type Opt = { id: string; label: string };
export type MediaUrls = Record<string, string>;

function imageUrl(image: Img, media: MediaUrls) {
  return image.mediaId ? media[image.mediaId] : image.src;
}

function Paragraphs({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index} className={cn("leading-7", className)}>
          {paragraph}
        </p>
      ))}
    </>
  );
}

export function SimulationTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-il-cream px-2.5 py-1 text-xs font-bold text-il-warm">
      <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> Simulação educacional fictícia
    </span>
  );
}

export function Picture({ image, media, className }: { image: Img; media: MediaUrls; className?: string }) {
  const url = imageUrl(image, media);
  return (
    <figure className={cn("relative overflow-hidden rounded-[1.25rem] bg-il-mist ring-1 ring-il-line", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={image.alt} className="h-full w-full object-contain" loading="lazy" draggable={false} />
      ) : (
        <div className="grid aspect-video place-items-center p-6 text-center text-sm text-neutral-500">Imagem indisponível: {image.alt}</div>
      )}
      {image.isSimulation && <span className="absolute left-3 top-3"><SimulationTag /></span>}
    </figure>
  );
}

// ------------------------------------------------------------------ expositivos
export function RichTextView({ props }: { props: { title?: string; body: string; tone: string } }) {
  return (
    <div className={cn("grid gap-3", props.tone !== "default" && "rounded-[1.25rem] p-5", props.tone === "note" && "bg-white ring-1 ring-il-line", props.tone === "simulation" && "bg-il-cream")}>
      {props.tone === "simulation" && <SimulationTag />}
      {props.title && <h2 className="text-2xl font-black">{props.title}</h2>}
      <Paragraphs text={props.body} className="text-il-graphite" />
    </div>
  );
}

export function ImageView({ props, media }: { props: { image: Img; caption?: string; credit?: string }; media: MediaUrls }) {
  return (
    <div className="grid gap-2">
      <Picture image={props.image} media={media} />
      {(props.caption || props.credit) && (
        <p className="text-sm text-neutral-600">
          {props.caption} {props.credit && <span className="text-neutral-500">· {props.credit}</span>}
        </p>
      )}
    </div>
  );
}

export function ProgressiveRevealView({ props }: { props: { title?: string; intro?: string; steps: Array<{ id: string; label: string; content: string }> } }) {
  const [shown, setShown] = useState(1);
  return (
    <div className="grid gap-4">
      {props.title && <h2 className="text-2xl font-black">{props.title}</h2>}
      {props.intro && <Paragraphs text={props.intro} className="text-il-graphite" />}
      <ol className="grid gap-3" aria-live="polite">
        {props.steps.slice(0, shown).map((step, index) => (
          <li key={step.id} className="rounded-[1rem] bg-white/90 p-4 ring-1 ring-il-line">
            <p className="text-xs font-bold uppercase tracking-wide text-il-goldDark">{index + 1}. {step.label}</p>
            <div className="mt-2 grid gap-2 text-sm"><Paragraphs text={step.content} /></div>
          </li>
        ))}
      </ol>
      {shown < props.steps.length && (
        <button type="button" onClick={() => setShown((value) => value + 1)} className="focus-ring inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold ring-1 ring-il-line hover:bg-il-cream">
          Revelar: {props.steps[shown].label} <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

export function ComparisonSliderView({ props, media }: { props: { title?: string; before: Img; after: Img; beforeLabel: string; afterLabel: string; caption?: string }; media: MediaUrls }) {
  const [position, setPosition] = useState(50);
  const inputId = useId();
  const before = imageUrl(props.before, media);
  const after = imageUrl(props.after, media);
  return (
    <div className="grid gap-3">
      {props.title && <h2 className="text-2xl font-black">{props.title}</h2>}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.25rem] bg-il-mist ring-1 ring-il-line">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {after && <img src={after} alt={props.after.alt} className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {before && <img src={before} alt={props.before.alt} className="h-full w-full object-cover" draggable={false} />}
        </div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-il-black" style={{ left: `${position}%` }} />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold">{props.beforeLabel}</span>
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold">{props.afterLabel}</span>
        {(props.before.isSimulation || props.after.isSimulation) && <span className="absolute bottom-3 left-3"><SimulationTag /></span>}
      </div>
      <label htmlFor={inputId} className="text-sm font-semibold">Arraste para comparar {props.beforeLabel} e {props.afterLabel}</label>
      <input id={inputId} type="range" min={0} max={100} value={position} onChange={(event) => setPosition(Number(event.target.value))} aria-valuetext={`${position}% de ${props.beforeLabel}`} className="focus-ring w-full accent-il-goldDark" />
      {props.caption && <p className="text-sm text-neutral-600">{props.caption}</p>}
    </div>
  );
}

export function HotspotImageView({ props, media }: { props: { title?: string; image: Img; hotspots: Array<{ id: string; x: number; y: number; label: string; description: string }> }; media: MediaUrls }) {
  const [active, setActive] = useState<string | null>(null);
  const current = props.hotspots.find((item) => item.id === active) ?? null;
  return (
    <div className="grid gap-4">
      {props.title && <h2 className="text-2xl font-black">{props.title}</h2>}
      <div className="relative">
        <Picture image={props.image} media={media} />
        {props.hotspots.map((spot, index) => (
          <button
            key={spot.id}
            type="button"
            onClick={() => setActive(spot.id === active ? null : spot.id)}
            aria-pressed={spot.id === active}
            aria-label={`Ponto ${index + 1}: ${spot.label}`}
            className={cn(
              "focus-ring absolute grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-xs font-black shadow-lg ring-2 ring-white transition-transform duration-200 hover:scale-110 motion-reduce:transition-none",
              spot.id === active ? "bg-il-black text-white" : "bg-il-gold text-il-black"
            )}
            style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="min-h-20 rounded-[1rem] bg-white/90 p-4 ring-1 ring-il-line">
        {current ? (
          <>
            <p className="flex items-center gap-2 font-black"><MapPin className="h-4 w-4 text-il-goldDark" aria-hidden />{current.label}</p>
            <div className="mt-2 grid gap-2 text-sm"><Paragraphs text={current.description} /></div>
          </>
        ) : (
          <p className="text-sm text-neutral-600">Selecione um ponto numerado para ver a explicação.</p>
        )}
      </div>
    </div>
  );
}

export function TimelineView({ props, media }: { props: { title?: string; isSimulation: boolean; events: Array<{ id: string; label: string; title: string; description: string; image?: Img }> }; media: MediaUrls }) {
  const [index, setIndex] = useState(0);
  const event = props.events[index];
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {props.title && <h2 className="text-2xl font-black">{props.title}</h2>}
        {props.isSimulation && <SimulationTag />}
      </div>
      <ol className="flex gap-2 overflow-x-auto pb-1" aria-label="Momentos">
        {props.events.map((item, itemIndex) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setIndex(itemIndex)}
              aria-current={itemIndex === index ? "step" : undefined}
              className={cn(
                "focus-ring min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-semibold ring-1 transition-colors duration-200 motion-reduce:transition-none",
                itemIndex === index ? "bg-il-black text-white ring-il-black" : itemIndex < index ? "bg-il-cream ring-il-gold" : "bg-white ring-il-line"
              )}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ol>
      <div className="grid gap-4 rounded-[1.25rem] bg-white/90 p-5 ring-1 ring-il-line md:grid-cols-[1fr_1fr]" aria-live="polite">
        <div className="grid content-start gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-il-goldDark">{event.label}</p>
          <h3 className="text-xl font-black">{event.title}</h3>
          <div className="grid gap-2 text-sm"><Paragraphs text={event.description} /></div>
        </div>
        {event.image && <Picture image={event.image} media={media} />}
      </div>
      <div className="flex justify-between">
        <button type="button" disabled={index === 0} onClick={() => setIndex((value) => value - 1)} className="focus-ring min-h-11 rounded-full px-4 text-sm font-semibold disabled:opacity-40">← Anterior</button>
        <button type="button" disabled={index === props.events.length - 1} onClick={() => setIndex((value) => value + 1)} className="focus-ring min-h-11 rounded-full px-4 text-sm font-semibold disabled:opacity-40">Próximo momento →</button>
      </div>
    </div>
  );
}

export function ReferencesView({ props }: { props: { items: Array<{ id: string; citation: string; url?: string; doi?: string }> } }) {
  return (
    <div className="grid gap-3">
      <h2 className="text-2xl font-black">Referências</h2>
      <ol className="grid list-decimal gap-2 pl-5 text-sm leading-6">
        {props.items.map((item) => (
          <li key={item.id}>
            {item.citation}
            {item.doi && <span className="text-neutral-600"> · DOI {item.doi}</span>}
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
    <div className="grid gap-4 rounded-[1.5rem] bg-il-black p-6 text-white">
      <h2 className="text-2xl font-black">{props.title ?? "O que você aprendeu"}</h2>
      <ul className="grid gap-2">
        {props.points.map((point, index) => (
          <li key={index} className="flex gap-3 text-sm leading-6"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-il-gold" aria-hidden />{point}</li>
        ))}
      </ul>
      {props.closing && <p className="text-sm text-white/75">{props.closing}</p>}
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
};

function SubmitButton({ disabled, label = "Responder" }: { disabled: boolean; label?: string }) {
  return (
    <button type="submit" disabled={disabled} className="focus-ring inline-flex min-h-11 w-fit items-center rounded-full bg-il-black px-5 text-sm font-semibold text-white hover:bg-il-graphite disabled:opacity-50">
      {label}
    </button>
  );
}

function ChoiceList({ name, options, multiple, selected, onChange, locked, correct }: { name: string; options: Opt[]; multiple: boolean; selected: string[]; onChange: (value: string[]) => void; locked: boolean; correct: string[] | null }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="sr-only">Alternativas</legend>
      {options.map((option) => {
        const checked = selected.includes(option.id);
        const isRight = correct?.includes(option.id);
        return (
          <label
            key={option.id}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-[1rem] border px-4 py-3 text-sm font-semibold transition-colors duration-200 focus-within:outline focus-within:outline-2 focus-within:outline-il-gold motion-reduce:transition-none",
              correct && isRight ? "border-il-goldDark bg-il-cream" : checked ? "border-il-black bg-white" : "border-il-line bg-white/80 hover:border-neutral-400",
              locked && "cursor-default"
            )}
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={option.id}
              checked={checked}
              disabled={locked}
              onChange={() => onChange(multiple ? (checked ? selected.filter((value) => value !== option.id) : [...selected, option.id]) : [option.id])}
              className="h-4 w-4 accent-il-goldDark"
            />
            <span className="flex-1">{option.label}</span>
            {correct && isRight && <span className="text-xs font-bold text-il-warm">Correta</span>}
          </label>
        );
      })}
    </fieldset>
  );
}

export function MultipleChoiceView({ props, media, evaluation, disabled, onSubmit }: InteractiveProps<{ prompt: string; image?: Img; options: Opt[] }>) {
  const [selected, setSelected] = useState<string[]>([]);
  const name = useId();
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const correct = typeof evaluation?.reveal.correctOptionId === "string" ? [evaluation.reveal.correctOptionId] : null;
  return (
    <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (selected[0]) onSubmit({ optionId: selected[0] }); }}>
      <h2 className="text-xl font-black leading-snug">{props.prompt}</h2>
      {props.image && <Picture image={props.image} media={media} />}
      <ChoiceList name={name} options={props.options} multiple={false} selected={selected} onChange={setSelected} locked={locked} correct={correct} />
      {!locked && <SubmitButton disabled={disabled || !selected.length} label={evaluation?.canRetry ? "Tentar novamente" : "Responder"} />}
    </form>
  );
}

export function MultipleResponseView({ props, media, evaluation, disabled, onSubmit }: InteractiveProps<{ prompt: string; image?: Img; options: Opt[] }>) {
  const [selected, setSelected] = useState<string[]>([]);
  const name = useId();
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const correct = Array.isArray(evaluation?.reveal.correctOptionIds) ? (evaluation.reveal.correctOptionIds as string[]) : null;
  return (
    <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (selected.length) onSubmit({ optionIds: selected }); }}>
      <h2 className="text-xl font-black leading-snug">{props.prompt}</h2>
      <p className="text-sm text-neutral-600">Marque todas as alternativas que se aplicam.</p>
      {props.image && <Picture image={props.image} media={media} />}
      <ChoiceList name={name} options={props.options} multiple selected={selected} onChange={setSelected} locked={locked} correct={correct} />
      {!locked && <SubmitButton disabled={disabled || !selected.length} label={evaluation?.canRetry ? "Tentar novamente" : "Responder"} />}
    </form>
  );
}

export function OrderingView({ props, evaluation, disabled, onSubmit }: InteractiveProps<{ prompt: string; items: Opt[] }>) {
  const [order, setOrder] = useState(props.items.map((item) => item.id));
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const correctOrder = Array.isArray(evaluation?.reveal.correctOrder) ? (evaluation.reveal.correctOrder as string[]) : null;
  const label = (value: string) => props.items.find((item) => item.id === value)?.label ?? value;
  const move = (index: number, delta: number) =>
    setOrder((current) => {
      const next = [...current];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
  return (
    <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); onSubmit({ order }); }}>
      <h2 className="text-xl font-black leading-snug">{props.prompt}</h2>
      <ol className="grid gap-2" aria-live="polite">
        {order.map((value, index) => (
          <li key={value} className={cn("flex items-center gap-3 rounded-[1rem] border bg-white px-4 py-2 text-sm font-semibold", correctOrder && correctOrder[index] === value ? "border-il-goldDark" : "border-il-line")}>
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-il-mist text-xs font-black">{index + 1}</span>
            <span className="flex-1">{label(value)}</span>
            {!locked && (
              <span className="flex gap-1">
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Subir ${label(value)}`} className="focus-ring grid h-9 w-9 place-items-center rounded-full hover:bg-il-mist disabled:opacity-30"><ArrowUp className="h-4 w-4" aria-hidden /></button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === order.length - 1} aria-label={`Descer ${label(value)}`} className="focus-ring grid h-9 w-9 place-items-center rounded-full hover:bg-il-mist disabled:opacity-30"><ArrowDown className="h-4 w-4" aria-hidden /></button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {correctOrder && (
        <p className="text-sm text-neutral-600">Sequência esperada: {correctOrder.map(label).join(" → ")}</p>
      )}
      {!locked && <SubmitButton disabled={disabled} label={evaluation?.canRetry ? "Tentar novamente" : "Confirmar ordem"} />}
    </form>
  );
}

export function MatchingView({ props, evaluation, disabled, onSubmit }: InteractiveProps<{ prompt: string; left: Opt[]; right: Opt[] }>) {
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const expected = evaluation?.reveal.pairs as Record<string, string> | undefined;
  const complete = props.left.every((item) => pairs[item.id]);
  return (
    <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (complete) onSubmit({ pairs }); }}>
      <h2 className="text-xl font-black leading-snug">{props.prompt}</h2>
      <div className="grid gap-2">
        {props.left.map((item) => {
          const selectId = `${item.id}-par`;
          const right = expected && expected[item.id] === pairs[item.id];
          return (
            <div key={item.id} className={cn("grid min-w-0 gap-2 rounded-[1rem] border bg-white p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center", expected ? (right ? "border-il-goldDark" : "border-il-black") : "border-il-line")}>
              <label htmlFor={selectId} className="text-sm font-semibold">{item.label}</label>
              <select
                id={selectId}
                value={pairs[item.id] ?? ""}
                disabled={locked}
                onChange={(event) => setPairs((current) => ({ ...current, [item.id]: event.target.value }))}
                className="focus-ring min-h-11 w-full min-w-0 max-w-full truncate rounded-md border border-il-line bg-white px-3 text-sm"
              >
                <option value="">Escolha…</option>
                {props.right.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
              {expected && !right && (
                <p className="text-xs text-neutral-600 sm:col-span-2">Par esperado: {props.right.find((option) => option.id === expected[item.id])?.label}</p>
              )}
            </div>
          );
        })}
      </div>
      {!locked && <SubmitButton disabled={disabled || !complete} label={evaluation?.canRetry ? "Tentar novamente" : "Conferir associações"} />}
    </form>
  );
}

export function BranchingDecisionView({ props, evaluation, disabled, onSubmit }: InteractiveProps<{ prompt: string; context?: string; options: Opt[] }>) {
  const [selected, setSelected] = useState<string[]>([]);
  const name = useId();
  const locked = Boolean(evaluation);
  return (
    <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (selected[0]) onSubmit({ optionId: selected[0] }); }}>
      {props.context && <div className="grid gap-2 rounded-[1rem] bg-il-cream p-4 text-sm"><Paragraphs text={props.context} /></div>}
      <h2 className="text-xl font-black leading-snug">{props.prompt}</h2>
      <p className="text-sm text-neutral-600">Cada escolha leva a um caminho e recebe um comentário. A decisão não pode ser alterada depois de confirmada.</p>
      <ChoiceList name={name} options={props.options} multiple={false} selected={selected} onChange={setSelected} locked={locked} correct={null} />
      {!locked && <SubmitButton disabled={disabled || !selected.length} label="Confirmar decisão" />}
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
      {props.title && <h2 className="text-2xl font-black">{props.title}</h2>}
      <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
        <div className="relative overflow-hidden rounded-[1.25rem] bg-il-mist ring-1 ring-il-line">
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
        <div className="grid content-start gap-3">
          <fieldset className="grid gap-2">
            <legend className="text-sm font-black">Camadas</legend>
            {props.layers.map((layer) => (
              <label key={layer.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-il-line has-[:checked]:ring-il-goldDark">
                <input type="checkbox" checked={visible[layer.id]} onChange={(event) => { setVisible({ ...visible, [layer.id]: event.target.checked }); setFocus(layer.id); }} className="h-4 w-4 accent-il-goldDark" />
                {layer.label}
              </label>
            ))}
          </fieldset>
          <label htmlFor={opacityId} className="text-sm font-semibold">Transparência das camadas: {opacity}%</label>
          <input id={opacityId} type="range" min={10} max={100} value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="focus-ring accent-il-goldDark" />
          <div aria-live="polite" className="rounded-xl bg-white/90 p-3 text-sm ring-1 ring-il-line">
            {described?.description ? <><strong>{described.label}. </strong>{described.description}</> : <span className="text-neutral-600">Ative uma camada para ver a explicação.</span>}
          </div>
        </div>
      </div>
      {props.caption && <p className="text-sm text-neutral-600">{props.caption}</p>}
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
      {props.title && <h2 className="text-2xl font-black">{props.title}</h2>}
      <Picture image={current.image} media={media} />
      <p aria-live="polite" className="min-h-6 text-sm font-semibold">{current.caption}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={togglePlayback} className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-il-black px-5 text-sm font-semibold text-white">
          {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}{" "}
          {playing ? "Pausar" : frame >= lastFrame ? (reducedMotion ? "Voltar ao início" : "Repetir") : reducedMotion ? "Próximo quadro" : "Reproduzir"}
        </button>
        <label htmlFor={sliderId} className="sr-only">Quadro da animação</label>
        <input id={sliderId} type="range" min={0} max={props.frames.length - 1} value={frame} onChange={(event) => { setPlaying(false); setFrame(Number(event.target.value)); }} aria-valuetext={`Quadro ${frame + 1} de ${props.frames.length}`} className="focus-ring flex-1 accent-il-goldDark" />
        <span className="text-xs font-semibold tabular-nums text-neutral-600">{frame + 1}/{props.frames.length}</span>
      </div>
      {props.caption && <p className="text-sm text-neutral-600">{props.caption}</p>}
    </div>
  );
}

export function VisualIdentificationView({ props, media, evaluation, disabled, onSubmit }: InteractiveProps<{ prompt: string; image: Img; allowRetry: boolean }>) {
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null);
  const locked = Boolean(evaluation && !evaluation.canRetry);
  const targets = Array.isArray(evaluation?.reveal.targets) ? (evaluation.reveal.targets as Array<{ id: string; x: number; y: number; radius: number }>) : [];
  const url = imageUrl(props.image, media);
  const clamp = (value: number) => Math.min(1, Math.max(0, Math.round(value * 1000) / 1000));
  return (
    <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); if (point) onSubmit(point); }}>
      <h2 className="text-xl font-black leading-snug">{props.prompt}</h2>
      <p className="text-sm text-neutral-600">Clique na imagem para marcar. Pelo teclado: foque a imagem e use as setas para mover a marcação.</p>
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
        className={cn("focus-ring relative overflow-hidden rounded-[1.25rem] bg-il-mist ring-1 ring-il-line", !locked && "cursor-crosshair")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" className="block w-full" draggable={false} /> : <div className="grid aspect-video place-items-center text-sm">Imagem indisponível</div>}
        {targets.map((item) => (
          <span key={item.id} aria-hidden className="absolute rounded-full border-2 border-dashed border-il-goldDark bg-il-gold/20" style={{ left: `${(item.x - item.radius) * 100}%`, top: `${(item.y - item.radius) * 100}%`, width: `${item.radius * 200}%`, height: `${item.radius * 200}%` }} />
        ))}
        {point && <span aria-hidden className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-il-black shadow-lg" style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }} />}
        {props.image.isSimulation && <span className="absolute left-3 top-3"><SimulationTag /></span>}
      </div>
      {targets.length > 0 && <p className="text-sm text-neutral-600">A área tracejada indica a resposta esperada.</p>}
      {!locked && <SubmitButton disabled={disabled || !point} label={evaluation?.canRetry ? "Tentar novamente" : "Confirmar marcação"} />}
    </form>
  );
}
