// Capas ilustradas da IL Educação: cada formato tem um desenho próprio e o endereço da experiência
// varia a composição, então duas experiências do mesmo formato nunca ficam iguais.
// São composições abstratas: não representam produtos, tecidos, anatomia ou resultados.
import { useId } from "react";
import { cn } from "@/lib/utils";

const INK = "#151515";
const RED = "#d3202f";
const GOLD = "#d9b06f";
const WHITE = "#ffffff";
const BLUSH = "#fbe4e1";
const SAND = "#f1e6d4";

type Random = () => number;
// Cada desenho cria o próprio sorteio a partir do texto: renderizar de novo dá sempre o mesmo resultado.
type Art = { seed: string };

export function seededRandom(text: string): Random {
  let state = 2166136261;
  for (const char of text) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const n = (value: number) => Math.round(value * 10) / 10;

function Branches({ seed }: Art) {
  const random = seededRandom(seed);
  const y = 120 + random() * 60;
  const ends = [72 + random() * 14, 140 + random() * 20, 214 + random() * 14];
  const chosen = Math.floor(random() * 3);
  return (
    <>
      <rect width="400" height="300" fill={BLUSH} />
      <path d={`M-10 ${n(y)} H120`} stroke={INK} strokeWidth="10" fill="none" />
      {ends.map((end, index) =>
        index === chosen ? null : <path key={index} d={`M120 ${n(y)} C200 ${n(y)} 190 ${n(end)} 290 ${n(end)}`} stroke={INK} strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" />
      )}
      <path d={`M120 ${n(y)} C200 ${n(y)} 190 ${n(ends[chosen])} 290 ${n(ends[chosen])} H410`} stroke={RED} strokeWidth="10" fill="none" />
      {ends.map((end, index) => (
        <circle key={index} cx="290" cy={n(end)} r={index === chosen ? 30 : 17} fill={index === chosen ? RED : WHITE} stroke={index === chosen ? "none" : INK} strokeWidth="3" />
      ))}
      <circle cx="120" cy={n(y)} r="25" fill={INK} />
      <circle cx="120" cy={n(y)} r="8" fill={WHITE} />
    </>
  );
}

function Layers({ seed }: Art) {
  const random = seededRandom(seed);
  const lift = 34 + random() * 14;
  const colors = [INK, GOLD, RED, WHITE];
  const pin = [150 + random() * 100, 78 + random() * 18];
  return (
    <>
      <rect width="400" height="300" fill={SAND} />
      {colors.map((color, index) => {
        const y = 232 - index * lift;
        return <path key={color} d={`M200 ${n(y - 62)} L338 ${n(y)} L200 ${n(y + 62)} L62 ${n(y)} Z`} fill={color} fillOpacity={index === 3 ? 0.86 : 1} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />;
      })}
      <path d={`M${n(pin[0])} ${n(pin[1])} V${n(232 - 3 * lift)}`} stroke={RED} strokeWidth="3" />
      <circle cx={n(pin[0])} cy={n(pin[1] - 30)} r="13" fill={RED} />
      <path d={`M${n(pin[0])} ${n(pin[1] - 30)} V${n(pin[1])}`} stroke={RED} strokeWidth="3" />
    </>
  );
}

function Dish({ seed, id }: Art & { id: string }) {
  const random = seededRandom(seed);
  // Gotas dentro do círculo: ângulo e distância sorteados, sem encostar na borda.
  const drops = Array.from({ length: 24 }, (_, index) => {
    const angle = random() * Math.PI * 2;
    const reach = index === 3 ? 30 : 100 * Math.sqrt(random());
    return [200 + Math.cos(angle) * reach, 150 + Math.sin(angle) * reach, index === 3 ? 22 : 5 + random() * random() * 20];
  });
  return (
    <>
      <rect width="400" height="300" fill="#1d1d1f" />
      <clipPath id={id}><circle cx="200" cy="150" r="126" /></clipPath>
      <circle cx="200" cy="150" r="138" fill="none" stroke={WHITE} strokeOpacity="0.35" strokeWidth="2" />
      <circle cx="200" cy="150" r="126" fill="#2b2a2b" />
      <g clipPath={`url(#${id})`}>
        {drops.map(([x, y, r], index) => <circle key={index} cx={n(x)} cy={n(y)} r={n(r)} fill={index === 3 ? RED : index % 3 === 0 ? WHITE : GOLD} />)}
      </g>
      <path d="M99.5 79.6 A123 123 0 0 1 157.9 34.4" stroke={WHITE} strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  );
}

function Moments({ seed }: Art) {
  const random = seededRandom(seed);
  const points = [30, 115, 200, 285, 370].map((x) => [x, 90 + random() * 120]);
  const active = 1 + Math.floor(random() * 3);
  const path = points.slice(1).reduce((all, [x, y], index) => {
    const [px, py] = points[index];
    const middle = (px + x) / 2;
    return `${all} C${n(middle)} ${n(py)} ${n(middle)} ${n(y)} ${n(x)} ${n(y)}`;
  }, `M-10 ${n(points[0][1])} L${n(points[0][0])} ${n(points[0][1])}`);
  return (
    <>
      <rect width="400" height="300" fill="#e9ebea" />
      <rect width={points[active][0]} height="300" fill={WHITE} />
      {points.map(([x]) => <path key={x} d={`M${x} 0 V300`} stroke={INK} strokeOpacity="0.16" strokeWidth="1.5" />)}
      <path d={`${path} H410`} stroke={INK} strokeWidth="7" fill="none" />
      {points.map(([x, y], index) => (
        <circle key={x} cx={x} cy={n(y)} r={index === active ? 26 : 12} fill={index === active ? RED : index < active ? INK : WHITE} stroke={INK} strokeWidth={index > active ? 4 : 0} />
      ))}
    </>
  );
}

function OddOne({ seed }: Art) {
  const random = seededRandom(seed);
  const odd = [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 4)];
  return (
    <>
      <rect width="400" height="300" fill={RED} />
      {Array.from({ length: 48 }, (_, index) => [index % 8, Math.floor(index / 8)]).map(([column, row]) => {
        const x = 25 + column * 50;
        const y = 25 + row * 50;
        return column === odd[0] && row === odd[1] ? (
          <rect key={`${column}-${row}`} x={x - 17} y={y - 17} width="34" height="34" fill={INK} transform={`rotate(${n(12 + random() * 30)} ${x} ${y})`} />
        ) : (
          <circle key={`${column}-${row}`} cx={x} cy={y} r="13" fill={WHITE} />
        );
      })}
    </>
  );
}

function Voice({ seed }: Art) {
  const random = seededRandom(seed);
  const mark = 6 + Math.floor(random() * 8);
  return (
    <>
      <rect width="400" height="300" fill={GOLD} />
      {Array.from({ length: 19 }, (_, index) => {
        const height = 24 + Math.abs(Math.sin(index * 0.8 + random() * 1.4)) * 150;
        return <rect key={index} x={16 + index * 20} y={n(165 - height / 2)} width="9" height={n(height)} rx="4.5" fill={index < mark ? INK : WHITE} />;
      })}
      <path d={`M${10 + mark * 20} 44 V286`} stroke={RED} strokeWidth="4" />
      <path d={`M${10 + mark * 20} 26 h96 a10 10 0 0 1 10 10 v22 a10 10 0 0 1 -10 10 h-96 Z`} fill={RED} />
      <path d={`M${26 + mark * 20} 41 h66 M${26 + mark * 20} 53 h42`} stroke={WHITE} strokeWidth="4" strokeLinecap="round" />
    </>
  );
}

function VoiceBand({ seed }: Art) {
  const random = seededRandom(seed);
  return (
    <>
      <rect width="1200" height="240" fill={GOLD} />
      {Array.from({ length: 57 }, (_, index) => {
        const height = 16 + Math.abs(Math.sin(index * 0.43 + random())) * 120;
        return <rect key={index} x={18 + index * 21} y={n(142 - height / 2)} width="9" height={n(height)} rx="4.5" fill={index < 23 ? INK : WHITE} />;
      })}
      <path d="M494 24 V240" stroke={RED} strokeWidth="5" />
      <path d="M492 22 h170 a10 10 0 0 1 10 10 v26 a10 10 0 0 1 -10 10 h-170 Z" fill={RED} />
      <path d="M510 38 h128 M510 52 h84" stroke={WHITE} strokeWidth="5" strokeLinecap="round" />
    </>
  );
}

function Pages({ seed }: Art) {
  const random = seededRandom(seed);
  const turn = random() * 60;
  return (
    <>
      <rect width="400" height="300" fill="#e9ebea" />
      <circle cx={n(120 + turn)} cy="300" r="220" fill={WHITE} />
      <circle cx={n(120 + turn)} cy="300" r="164" fill={GOLD} />
      <circle cx={n(120 + turn)} cy="300" r="108" fill={RED} />
      <circle cx={n(120 + turn)} cy="300" r="52" fill={INK} />
      <circle cx={n(318 + turn / 3)} cy="74" r="24" fill={INK} />
    </>
  );
}

function Versus({ seed, id }: Art & { id: string }) {
  const random = seededRandom(seed);
  const radius = 84 + random() * 20;
  return (
    <>
      <rect width="400" height="300" fill={BLUSH} />
      <rect x="200" width="200" height="300" fill={INK} />
      <clipPath id={id}><circle cx="200" cy="150" r={n(radius)} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="200" height="300" fill={RED} />
        <rect x="200" width="200" height="300" fill={WHITE} />
        {Array.from({ length: 12 }, (_, index) => <path key={index} d={`M0 ${40 + index * 20} H200`} stroke={BLUSH} strokeWidth="6" />)}
        {Array.from({ length: 40 }, (_, index) => <circle key={index} cx={214 + (index % 5) * 22} cy={50 + Math.floor(index / 5) * 26} r="6" fill={INK} />)}
      </g>
    </>
  );
}

export function Cover({ kind, seed, wide = false, className }: { kind: string; seed: string; wide?: boolean; className?: string }) {
  const id = `capa${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const art = `${kind}:${seed}`;
  const band = wide && kind === "commentedWorkshop";
  const drawing =
    band ? <VoiceBand seed={art} /> :
    kind === "simulatedCase" ? <Branches seed={art} />
    : kind === "anatomy" ? <Layers seed={art} />
    : kind === "productLab" ? <Dish seed={art} id={id} />
    : kind === "timeline" ? <Moments seed={art} />
    : kind === "visualChallenge" ? <OddOne seed={art} />
    : kind === "commentedWorkshop" ? <Voice seed={art} />
    : kind === "technologyComparison" ? <Versus seed={art} id={id} />
    : <Pages seed={art} />;
  return (
    <div className={cn("edu-cover overflow-hidden", className)}>
      <svg viewBox={band ? "0 0 1200 240" : "0 0 400 300"} preserveAspectRatio="xMidYMid slice" className="block h-full w-full" aria-hidden focusable="false">
        {drawing}
      </svg>
    </div>
  );
}
