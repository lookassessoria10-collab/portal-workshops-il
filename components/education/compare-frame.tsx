"use client";

// Comparador de duas imagens. O controle é um <input type="range"> nativo sobre a imagem inteira.
import { useId, useState } from "react";
import { ChevronsLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";

const position = (value: number) => `calc(1.5rem + (100% - 3rem) * ${value / 100})`;

export function CompareFrame({ before, after, beforeLabel, afterLabel, label, tag, className, tone = "red" }: { before: React.ReactNode; after: React.ReactNode; beforeLabel: string; afterLabel: string; label: string; tag?: React.ReactNode; className?: string; tone?: "red" | "gold" }) {
  const [value, setValue] = useState(50);
  const inputId = useId();
  const gold = tone === "gold";
  const chip = "pointer-events-none absolute top-3 max-w-[42%] truncate rounded-lg bg-white px-2.5 py-1 text-sm font-bold text-edu-ink transition-opacity duration-200";
  return (
    <div className="grid gap-2">
      <div className={cn("edu-compare relative w-full overflow-hidden rounded-2xl bg-edu-fog", className)}>
        <div className="absolute inset-0">{after}</div>
        <div className="absolute inset-0" style={{ clipPath: `inset(0 calc(100% - ${position(value)}) 0 0)` }}>{before}</div>
        <div aria-hidden className={cn("pointer-events-none absolute inset-y-0 -translate-x-1/2", gold ? "w-0.5 bg-[#c9a46a]" : "w-[3px] bg-edu-red")} style={{ left: position(value) }}>
          <span className={cn("absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white shadow-lg", gold ? "border-2 border-[#c9a46a] bg-edu-ink" : "border-[3px] border-white bg-edu-red")}>
            <ChevronsLeftRight className="h-5 w-5" />
          </span>
        </div>
        <span className={cn(chip, "left-3", value < 12 && "opacity-0")}>{beforeLabel}</span>
        <span className={cn(chip, "right-3", value > 88 && "opacity-0")}>{afterLabel}</span>
        {tag && <span className="pointer-events-none absolute bottom-3 left-3">{tag}</span>}
        <input id={inputId} type="range" min={0} max={100} value={value} onChange={(event) => setValue(Number(event.target.value))} aria-valuetext={`${value}% de ${beforeLabel}`} className="edu-compare-input" />
      </div>
      <label htmlFor={inputId} className="text-sm text-edu-stone">{label}</label>
    </div>
  );
}
