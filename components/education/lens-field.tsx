"use client";

// Aquecimento do olhar: um campo de pontos aparentemente iguais e uma lupa que revela os
// elementos fora do padrão. Padrão gráfico sintético, sem relação com produtos ou tecidos.
// Funciona com mouse, toque (arrastando a lupa) e teclado (setas + Enter).
import Image from "next/image";
import { useId, useMemo, useRef, useState } from "react";
import { Check, Circle, Eye, RotateCcw, Square, Triangle } from "lucide-react";
import { cn } from "@/lib/utils";

const WIDTH = 720;
const HEIGHT = 640;
const GAP = 40;
const LENS = 104;
const ZOOM = 1.9;

type Point = { x: number; y: number };
type Shape = "quadrado" | "anel" | "triângulo";
type Odd = Point & { shape: Shape };

const at = (column: number, row: number, shape: Shape): Odd => ({ x: 20 + column * GAP, y: 20 + row * GAP, shape });
const rounds: Array<{ start: Point; odds: Odd[] }> = [
  { start: { x: 430, y: 235 }, odds: [at(11, 5, "quadrado"), at(5, 9, "anel"), at(12, 11, "triângulo")] },
  { start: { x: 360, y: 320 }, odds: [at(6, 4, "triângulo"), at(12, 7, "anel"), at(7, 11, "quadrado")] },
  { start: { x: 360, y: 320 }, odds: [at(10, 3, "anel"), at(5, 7, "quadrado"), at(11, 10, "triângulo")] }
];

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function Odd({ odd, color }: { odd: Odd; color: string }) {
  if (odd.shape === "quadrado") return <rect x={odd.x - 9} y={odd.y - 9} width="18" height="18" fill={color} />;
  if (odd.shape === "anel") return <circle cx={odd.x} cy={odd.y} r="8" fill="none" stroke={color} strokeWidth="5" />;
  return <path d={`M${odd.x} ${odd.y - 11} L${odd.x + 11} ${odd.y + 9} H${odd.x - 11} Z`} fill={color} />;
}

export function LensField({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [round, setRound] = useState(0);
  const [lens, setLens] = useState<Point>(rounds[0].start);
  const [found, setFound] = useState<number[]>([]);
  const [message, setMessage] = useState("Três elementos fogem do padrão. Leve a lupa até eles e marque.");
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const id = `lupa${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { odds } = rounds[round];
  const complete = found.length === odds.length;

  const dots = useMemo(() => {
    const list: Point[] = [];
    for (let y = 20; y < HEIGHT; y += GAP) for (let x = 20; x < WIDTH; x += GAP) list.push({ x, y });
    return list;
  }, []);
  const plain = useMemo(() => dots.map((dot) => <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r="7" />), [dots]);
  const magnified = useMemo(
    () => dots.filter((dot) => !odds.some((odd) => odd.x === dot.x && odd.y === dot.y)).map((dot) => <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r="8" />),
    [dots, odds]
  );

  function toField(event: React.PointerEvent): Point | null {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: clamp(point.x, WIDTH), y: clamp(point.y, HEIGHT) };
  }

  function mark(point: Point, tolerance: number) {
    if (complete) return;
    const index = odds.findIndex((odd) => distance(odd, point) <= tolerance);
    if (index < 0) return setMessage("Esse ponto segue o padrão. Continue procurando.");
    if (found.includes(index)) return setMessage("Esse você já encontrou. Procure os outros.");
    const next = [...found, index];
    setFound(next);
    setMessage(
      next.length === odds.length
        ? "Você achou os três. Observar antes de concluir é o que se treina aqui."
        : `Isso, um ${odds[index].shape}. ${odds.length - next.length === 1 ? "Falta um." : `Faltam ${odds.length - next.length}.`}`
    );
  }

  // Converte um ponto da tela para o ponto real quando ele está sob a ampliação da lupa.
  const underLens = (point: Point): Point | null =>
    distance(point, lens) <= LENS ? { x: lens.x + (point.x - lens.x) / ZOOM, y: lens.y + (point.y - lens.y) / ZOOM } : null;

  function onPointerMove(event: React.PointerEvent) {
    const point = toField(event);
    if (!point) return;
    if (event.pointerType === "mouse") setLens(point);
    else if (drag.current) setLens({ x: clamp(point.x + drag.current.dx, WIDTH), y: clamp(point.y + drag.current.dy, HEIGHT) });
  }

  function onClick(event: React.MouseEvent) {
    const point = toField(event as React.PointerEvent);
    if (!point) return;
    const real = underLens(point);
    if (real) mark(real, 22);
    else setLens(point);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    const step = event.shiftKey ? 60 : 20;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      setLens((current) => ({ x: clamp(current.x + move[0], WIDTH), y: clamp(current.y + move[1], HEIGHT) }));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      mark(lens, 30);
    }
  }

  function restart() {
    const next = (round + 1) % rounds.length;
    setRound(next);
    setLens(rounds[next].start);
    setFound([]);
    setMessage("Novo padrão, três novos elementos. Boa procura.");
  }

  function showAll() {
    setFound(odds.map((_, index) => index));
    setMessage("Estes são os três: um quadrado, um anel e um triângulo entre círculos iguais.");
  }

  const pill = "focus-ring inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-bold hover:bg-edu-fog";
  return (
    <div className={cn("relative overflow-hidden bg-edu-fog", className)}>
      <svg
        ref={svg}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        role="application"
        tabIndex={0}
        aria-label={`Exercício de observação: encontre três elementos fora do padrão. Use as setas para mover a lupa e Enter para marcar. ${found.length} de ${odds.length} encontrados.`}
        onPointerMove={onPointerMove}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className="edu-lens absolute inset-0 h-full w-full cursor-none select-none outline-none"
      >
        <defs><clipPath id={id}><circle cx={lens.x} cy={lens.y} r={LENS} /></clipPath></defs>
        <g fill="#cbc6bf">{plain}</g>
        {found.map((index) => (
          <g key={index} className="edu-pop" style={{ transformBox: "fill-box", transformOrigin: "center" }}>
            <circle cx={odds[index].x} cy={odds[index].y} r="19" fill="#fff" stroke="#d3202f" strokeWidth="3" />
            <Odd odd={odds[index]} color="#d3202f" />
          </g>
        ))}
        <g
          style={{ touchAction: "none", cursor: "none" }}
          onPointerDown={(event) => {
            if (event.pointerType === "mouse") return;
            const point = toField(event);
            if (!point) return;
            drag.current = { dx: lens.x - point.x, dy: lens.y - point.y };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
        >
          <path d={`M${lens.x + LENS * 0.74} ${lens.y + LENS * 0.74} l58 58`} stroke="#151515" strokeWidth="22" strokeLinecap="round" />
          <circle cx={lens.x} cy={lens.y} r={LENS + 5} fill="#fff" stroke="#151515" strokeWidth="10" className="edu-lens-ring" />
          <g clipPath={`url(#${id})`}>
            <g transform={`translate(${lens.x * (1 - ZOOM)} ${lens.y * (1 - ZOOM)}) scale(${ZOOM})`}>
              <g fill="#151515">{magnified}</g>
              {odds.map((odd) => <Odd key={odd.shape} odd={odd} color="#d3202f" />)}
            </g>
          </g>
        </g>
      </svg>
      <div className="absolute inset-x-3 bottom-3 grid gap-2 rounded-2xl bg-white p-3 pl-4 shadow-[0_12px_32px_-16px_rgba(21,21,21,0.45)] sm:inset-x-auto sm:left-1/2 sm:w-[min(34rem,calc(100%-2rem))] sm:-translate-x-1/2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
            <span aria-hidden className="flex shrink-0 gap-1.5">
              {odds.map((_, index) => (
                <span key={index} className={cn("grid h-6 w-6 place-items-center rounded-full", index < found.length ? "bg-edu-red text-white" : "bg-edu-line")}>
                  {index < found.length && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
                </span>
              ))}
            </span>
            <p role="status" className="text-sm font-semibold leading-snug">{message}</p>
          </div>
          {complete ? (
            <button type="button" onClick={restart} className={pill}><RotateCcw className="h-4 w-4" aria-hidden /> Outra rodada</button>
          ) : (
            <button type="button" onClick={showAll} className={pill}><Eye className="h-4 w-4" aria-hidden /> Mostrar</button>
          )}
        </div>
        {complete && children}
      </div>
    </div>
  );
}

/* ---------- Abertura da página pública: a mesma lupa, sobre um retrato ---------- */

const PORTRAIT = "/images/educacao/demonstracao/lupa-retrato.webp";
const PORTRAIT_ZOOM = 1.7;
const PORTRAIT_LENS = WIDTH * 0.16;
// As duas camadas pedem o mesmo tamanho (o da ampliação): o navegador baixa um arquivo só.
const portraitImage = { src: PORTRAIT, alt: "", fill: true, draggable: false, loading: "eager" as const, sizes: "(min-width: 1440px) 1330px, (min-width: 1024px) 94vw, (min-width: 768px) 1224px, 150vw" };

const symbols = [
  { name: "quadrado", Icon: Square },
  { name: "anel", Icon: Circle },
  { name: "triângulo", Icon: Triangle }
];

// Posições no campo de 720 × 640, na ordem de `symbols`. São marcas do exercício, sem significado clínico.
const portraitRounds: Array<{ start: Point; targets: Point[] }> = [
  { start: { x: 441, y: 222 }, targets: [{ x: 479, y: 256 }, { x: 178, y: 350 }, { x: 517, y: 409 }] },
  { start: { x: 365, y: 204 }, targets: [{ x: 155, y: 143 }, { x: 435, y: 356 }, { x: 575, y: 205 }] },
  { start: { x: 365, y: 204 }, targets: [{ x: 293, y: 337 }, { x: 506, y: 130 }, { x: 212, y: 222 }] }
];

const percent = (value: number) => `${value * 100}%`;
const inField = (point: Point) => ({ left: percent(point.x / WIDTH), top: percent(point.y / HEIGHT) });

export function PortraitLens({ children }: { children?: React.ReactNode }) {
  const [round, setRound] = useState(0);
  const [lens, setLens] = useState<Point>(portraitRounds[0].start);
  const [found, setFound] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("Mova a lupa e encontre os três símbolos.");
  const field = useRef<HTMLDivElement>(null);
  const glass = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; dx: number; dy: number; onGlass: boolean; mouse: boolean; moved: boolean; follow: boolean } | null>(null);
  const { targets } = portraitRounds[round];
  const complete = revealed || found.length === targets.length;

  const reach = (index: number) => distance(targets[index], lens) * PORTRAIT_ZOOM;
  const inLens = complete ? undefined : targets.map((_, index) => index).filter((index) => !found.includes(index) && reach(index) < PORTRAIT_LENS - 18).sort((a, b) => reach(a) - reach(b))[0];
  const status = inLens === undefined ? message : `Um ${symbols[inLens].name} na lupa. Marque para confirmar.`;

  const moveTo = (point: Point) => setLens({ x: clamp(point.x, WIDTH), y: clamp(point.y, HEIGHT) });

  function toField(event: React.PointerEvent): Point {
    const box = field.current!.getBoundingClientRect();
    return { x: ((event.clientX - box.left) * WIDTH) / box.width, y: ((event.clientY - box.top) * HEIGHT) / box.height };
  }

  function mark() {
    if (complete) return;
    if (inLens === undefined) return setMessage(`Continue procurando. ${found.length} de ${targets.length}.`);
    const next = [...found, inLens];
    setFound(next);
    setMessage(next.length === targets.length ? "Você encontrou os três símbolos." : `Você encontrou um ${symbols[inLens].name}. ${next.length} de ${targets.length}.`);
  }

  function onPointerDown(event: React.PointerEvent) {
    if (complete || !event.isPrimary || event.button !== 0) return;
    const point = toField(event);
    const mouse = event.pointerType === "mouse";
    const onGlass = Boolean(glass.current?.contains(event.target as Node));
    // No toque, a lupa mantém a distância até o dedo: assim ela não pula ao ser pega.
    const hold = onGlass && !mouse;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: hold ? lens.x - point.x : 0, dy: hold ? lens.y - point.y : 0, onGlass, mouse, moved: false, follow: false };
    field.current?.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent) {
    if (complete || !event.isPrimary) return;
    const point = toField(event);
    const current = drag.current;
    if (current && !current.moved) {
      const across = Math.abs(event.clientX - current.x);
      const down = Math.abs(event.clientY - current.y);
      current.moved = Math.hypot(across, down) > 6;
      // Fora da lupa, deslizar para cima ou para baixo é rolar a página: a lupa não acompanha.
      current.follow = current.moved && (current.onGlass || across > down);
    }
    if (event.pointerType === "mouse") moveTo(point);
    else if (current?.follow) moveTo({ x: point.x + current.dx, y: point.y + current.dy });
  }

  function onPointerUp(event: React.PointerEvent) {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    if (current.moved) return;
    // Toque fora da lupa só a leva até ali: marcar exige ver o símbolo antes.
    if (current.mouse || current.onGlass) mark();
    else moveTo(toField(event));
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (complete) return;
    const step = event.shiftKey ? 54 : 18;
    const move = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[event.key];
    if (move) {
      event.preventDefault();
      setLens((current) => ({ x: clamp(current.x + move[0], WIDTH), y: clamp(current.y + move[1], HEIGHT) }));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) mark();
    }
  }

  function restart() {
    const next = (round + 1) % portraitRounds.length;
    setRound(next);
    setLens(portraitRounds[next].start);
    setFound([]);
    setRevealed(false);
    setMessage("Nova rodada. Encontre os três símbolos.");
    field.current?.focus({ preventScroll: true });
  }

  function reveal() {
    setRevealed(true);
    setMessage(`Respostas reveladas. Você encontrou ${found.length} de ${targets.length}.`);
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-edu-line bg-white lg:rounded-none lg:border-0">
      <div
        ref={field}
        role="application"
        tabIndex={0}
        aria-label={`Exercício de observação sobre um retrato: encontre um quadrado, um anel e um triângulo. Use as setas para mover a lupa e Enter ou espaço para marcar. ${found.length} de ${targets.length} encontrados${revealed ? ", respostas reveladas" : ""}.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { drag.current = null; }}
        onClick={(event) => { if (event.detail === 0) mark(); }}
        onKeyDown={onKeyDown}
        className={cn("edu-portrait edu-clip relative isolate aspect-[9/8] w-full select-none bg-edu-line outline-none", !complete && "cursor-none touch-pan-y")}
      >
        <Image {...portraitImage} alt="" fetchPriority="high" className="pointer-events-none object-cover contrast-[1.04] grayscale" />
        {!complete && (
          <div ref={glass} className="edu-glass absolute z-[2] aspect-square w-[32%] -translate-x-1/2 -translate-y-1/2 touch-none rounded-full" style={inField(lens)}>
            <div className="edu-clip relative h-full w-full rounded-full">
              <div
                className="absolute left-1/2 top-1/2"
                style={{
                  width: percent((WIDTH * PORTRAIT_ZOOM) / (2 * PORTRAIT_LENS)),
                  height: percent((HEIGHT * PORTRAIT_ZOOM) / (2 * PORTRAIT_LENS)),
                  transform: `translate(${percent(-lens.x / WIDTH)}, ${percent(-lens.y / HEIGHT)})`
                }}
              >
                <Image {...portraitImage} alt="" className="pointer-events-none object-cover" />
              </div>
              {inLens !== undefined && (
                <Pin
                  index={inLens}
                  className="bg-[#ecd5a9] text-edu-ink shadow-[0_0_0_2px_#151515,0_0_0_4px_rgb(255_255_255/0.6)]"
                  style={{
                    left: percent(0.5 + ((targets[inLens].x - lens.x) * PORTRAIT_ZOOM) / (2 * PORTRAIT_LENS)),
                    top: percent(0.5 + ((targets[inLens].y - lens.y) * PORTRAIT_ZOOM) / (2 * PORTRAIT_LENS))
                  }}
                />
              )}
            </div>
          </div>
        )}
        {targets.map((target, index) =>
          found.includes(index) ? (
            <Pin key={index} index={index} className="z-[3] bg-edu-ink text-[#f3d69f] shadow-[0_0_0_2px_#c9a46a]" style={inField(target)} />
          ) : (
            revealed && <Pin key={index} index={index} className="z-[3] border-2 border-dashed border-edu-ink bg-white text-edu-ink" style={inField(target)} />
          )
        )}
      </div>
      <div className="grid gap-2 bg-white p-3 sm:absolute sm:bottom-4 sm:left-1/2 sm:z-[5] sm:w-[min(34rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:rounded-2xl sm:px-4 sm:shadow-[0_4px_30px_rgb(20_19_18/0.12)]">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr_auto]">
          <span aria-hidden className="flex gap-1.5">
            {symbols.map(({ name, Icon }, index) => (
              <span key={name} className={cn("grid h-7 w-7 place-items-center rounded-full border", found.includes(index) ? "border-edu-ink bg-edu-ink text-[#f3d69f]" : "border-edu-line text-edu-stone", revealed && !found.includes(index) && "border-dashed !border-edu-ink")}>
                {found.includes(index) ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon className="h-3.5 w-3.5" strokeWidth={2.25} />}
              </span>
            ))}
          </span>
          <p role="status" className="col-span-2 row-start-2 min-h-10 text-sm font-semibold leading-snug sm:col-span-1 sm:row-start-auto sm:flex sm:items-center">{status}</p>
          <button type="button" onClick={complete ? restart : reveal} className="focus-ring col-start-2 row-start-1 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold hover:bg-edu-fog sm:col-start-3">
            {complete ? <RotateCcw className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />} {complete ? "Outra rodada" : "Mostrar"}
          </button>
        </div>
        {complete && children}
      </div>
    </div>
  );
}

function Pin({ index, className, style }: { index: number; className: string; style: React.CSSProperties }) {
  const { name, Icon } = symbols[index];
  return (
    <span aria-hidden data-symbol={name} className={cn("pointer-events-none absolute grid aspect-square w-[clamp(1.75rem,2.7vw,2.625rem)] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full", className)} style={style}>
      <Icon className="h-[45%] w-[45%]" strokeWidth={2.75} />
    </span>
  );
}
