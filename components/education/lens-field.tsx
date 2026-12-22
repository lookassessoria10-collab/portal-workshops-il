"use client";

// Aquecimento do olhar: um campo de pontos aparentemente iguais e uma lupa que revela os
// elementos fora do padrão. Padrão gráfico sintético, sem relação com produtos ou tecidos.
// Funciona com mouse, toque (arrastando a lupa) e teclado (setas + Enter).
import { useId, useMemo, useRef, useState } from "react";
import { Check, Eye, RotateCcw } from "lucide-react";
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
