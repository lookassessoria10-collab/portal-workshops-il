"use client";

import { Download, Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { periodPresetLabels, periodPresets, type Grain, type PeriodPreset } from "@/lib/audience/periods";

type WorkshopOption = { id: string; label: string };

export function AudienceFilters({
  preset,
  start,
  end,
  workshopId,
  grain,
  workshops,
  exportHref
}: {
  preset: PeriodPreset;
  start: string;
  end: string;
  workshopId: string | null;
  grain: Grain;
  workshops: WorkshopOption[];
  exportHref: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [currentPreset, setCurrentPreset] = useState<PeriodPreset>(preset);
  const [customStart, setCustomStart] = useState(start);
  const [customEnd, setCustomEnd] = useState(end);

  function navigate(next: { periodo?: string; inicio?: string; fim?: string; workshop?: string | null; agrupar?: string | null }) {
    const params = new URLSearchParams();
    const periodo = next.periodo ?? currentPreset;
    params.set("periodo", periodo);
    if (periodo === "custom") {
      params.set("inicio", next.inicio ?? customStart);
      params.set("fim", next.fim ?? customEnd);
    }
    const workshop = next.workshop === undefined ? workshopId : next.workshop;
    if (workshop) params.set("workshop", workshop);
    const agrupar = next.agrupar === undefined ? grain : next.agrupar;
    if (agrupar) params.set("agrupar", agrupar);
    // Sem rolagem automática: o filtro não desloca a página.
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  function applyCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate({ periodo: "custom", agrupar: null });
  }

  const selectClass =
    "focus-ring min-h-11 w-full rounded-full border border-white bg-white/80 px-4 text-sm font-semibold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition-colors duration-150 hover:border-il-black motion-reduce:transition-none";

  return (
    <div className="lg-panel lg-sheen z-10 rounded-[1.75rem] p-3 sm:p-4 lg:sticky lg:top-[4.6rem]">
      <form onSubmit={applyCustom} className="grid gap-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_auto] md:items-end">
        <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-neutral-600">
          Período
          <select
            className={selectClass}
            value={currentPreset}
            onChange={(event) => {
              const value = event.target.value as PeriodPreset;
              setCurrentPreset(value);
              if (value !== "custom") navigate({ periodo: value, agrupar: null });
            }}
          >
            {periodPresets.map((item) => (
              <option key={item} value={item}>
                {periodPresetLabels[item]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-neutral-600">
          Workshop
          <select className={selectClass} value={workshopId ?? ""} onChange={(event) => navigate({ workshop: event.target.value || null })}>
            <option value="">Todos os workshops</option>
            {workshops.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-neutral-600">
          Agrupar por
          <select className={selectClass} value={grain} onChange={(event) => navigate({ agrupar: event.target.value })}>
            <option value="day">Dia</option>
            <option value="week">Semana</option>
            <option value="month">Mês</option>
          </select>
        </label>
        <div className="flex items-center gap-2">
          <span aria-live="polite" className="inline-flex min-h-11 w-6 items-center justify-center text-neutral-600">
            {pending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-label="Atualizando" /> : null}
          </span>
          <a
            href={exportHref}
            className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-il-black px-5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-colors duration-150 hover:bg-il-graphite motion-reduce:transition-none"
          >
            <Download className="h-4 w-4" aria-hidden />
            Exportar resumo
          </a>
        </div>
        {currentPreset === "custom" && (
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end md:col-span-4">
            <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-neutral-600">
              Início
              <input type="date" className={selectClass} value={customStart} max={customEnd} onChange={(event) => setCustomStart(event.target.value)} required />
            </label>
            <label className="grid gap-1 text-xs font-bold uppercase tracking-wide text-neutral-600">
              Fim
              <input type="date" className={selectClass} value={customEnd} min={customStart} onChange={(event) => setCustomEnd(event.target.value)} required />
            </label>
            <button
              type="submit"
              className="focus-ring inline-flex min-h-11 items-center justify-center rounded-full border border-il-black bg-white/80 px-5 text-sm font-semibold transition-colors duration-150 hover:bg-il-black hover:text-white motion-reduce:transition-none"
            >
              Aplicar intervalo
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
