"use client";

import { useId, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Grain } from "@/lib/audience/periods";
import type { SeriesPoint } from "@/lib/audience/report-model";

type MetricKey = "views" | "sessions" | "uniqueVisitors" | "registrations" | "confirmations";

const metricOptions: Array<{ key: MetricKey; label: string; audience: boolean }> = [
  { key: "views", label: "Visualizações", audience: true },
  { key: "sessions", label: "Sessões", audience: true },
  { key: "uniqueVisitors", label: "Visitantes únicos", audience: true },
  { key: "registrations", label: "Inscrições", audience: false },
  { key: "confirmations", label: "Confirmações", audience: false }
];

const CHART_COLOR = "#9a6a26";
const monthNames = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function shortDate(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

function bucketLabel(point: SeriesPoint, grain: Grain) {
  if (grain === "month") return `${monthNames[Number(point.bucket.slice(5, 7)) - 1]}/${point.bucket.slice(2, 4)}`;
  if (grain === "week") return `sem. ${shortDate(point.start)}`;
  return shortDate(point.start);
}

function bucketRange(point: SeriesPoint) {
  const format = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  return point.start === point.end ? format(point.start) : `${format(point.start)} a ${format(point.end)}`;
}

type ChartRow = {
  label: string;
  range: string;
  value: number | null;
  state: "measured" | "partial" | "not_measured";
};

export function AudienceTrendChart({ series, grain, unavailable = false }: { series: SeriesPoint[]; grain: Grain; unavailable?: boolean }) {
  const [metric, setMetric] = useState<MetricKey>("views");
  const headingId = useId();
  const option = metricOptions.find((item) => item.key === metric)!;

  const rows: ChartRow[] = useMemo(
    () =>
      series.map((point) => {
        const state = point.measuredDays === 0 ? "not_measured" : point.measuredDays < point.days ? "partial" : "measured";
        return {
          label: bucketLabel(point, grain),
          range: bucketRange(point),
          value: option.audience && state === "not_measured" ? null : point[metric],
          state
        };
      }),
    [series, grain, metric, option.audience]
  );

  // Faixas contínuas sem medição (somente para métricas de audiência).
  const gaps = useMemo(() => {
    if (!option.audience) return [] as Array<{ from: string; to: string }>;
    const result: Array<{ from: string; to: string }> = [];
    let open = false;
    for (const row of rows) {
      if (row.state === "not_measured") {
        if (open) result[result.length - 1].to = row.label;
        else result.push({ from: row.label, to: row.label });
        open = true;
      } else {
        open = false;
      }
    }
    return result;
  }, [rows, option.audience]);

  const grainText = grain === "day" ? "dia" : grain === "week" ? "semana" : "mês";
  const allMissing = option.audience && rows.every((row) => row.value === null);

  return (
    <section aria-labelledby={headingId} className="surface rounded-[1.75rem] p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 id={headingId} className="text-lg font-black">
            Evolução: {option.label.toLowerCase()} por {grainText}
          </h3>
          <p className="mt-1 text-sm text-neutral-600">
            {metric === "uniqueVisitors"
              ? `Cada barra conta navegadores distintos dentro do próprio ${grainText}. Não some as barras para obter o alcance do período.`
              : option.audience
                ? "Faixas hachuradas indicam períodos sem medição (não são zero)."
                : "Dados do cadastro de inscrições e do histórico de situação."}
          </p>
        </div>
        <div role="group" aria-label="Métrica exibida no gráfico" className="flex flex-wrap gap-1 rounded-[1.25rem] bg-il-paper/90 p-1 ring-1 ring-il-line/60">
          {metricOptions.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={metric === item.key}
              onClick={() => setMetric(item.key)}
              className="focus-ring min-h-9 rounded-full border px-3 text-xs font-bold transition-colors duration-150 motion-reduce:transition-none aria-pressed:border-il-black aria-pressed:bg-il-black aria-pressed:text-white border-transparent bg-transparent text-il-black hover:bg-white"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-4 h-[280px]">
        {unavailable ? (
          <p className="grid h-full place-items-center rounded-md bg-il-paper text-sm font-semibold text-neutral-600">Dados temporariamente indisponíveis</p>
        ) : allMissing ? (
          <p className="grid h-full place-items-center rounded-md bg-[repeating-linear-gradient(135deg,#f3f3ee_0,#f3f3ee_8px,#fff_8px,#fff_16px)] text-sm font-semibold text-neutral-600">
            Período sem medição de audiência
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }} accessibilityLayer>
              <defs>
                <pattern id="audience-gap" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="8" height="8" fill="#fbfaf8" />
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#dedbd5" strokeWidth="3" />
                </pattern>
              </defs>
              <CartesianGrid vertical={false} stroke="#ecebe6" />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "#dedbd5" }} tick={{ fontSize: 11, fill: "#525252" }} interval="preserveStartEnd" minTickGap={12} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#525252" }} width={44} />
              {gaps.map((gap) => (
                <ReferenceArea
                  key={`${gap.from}-${gap.to}`}
                  x1={gap.from}
                  x2={gap.to}
                  fill="url(#audience-gap)"
                  fillOpacity={1}
                  ifOverflow="extendDomain"
                  label={{ value: "Sem medição", position: "insideTop", fontSize: 11, fill: "#525252" }}
                />
              ))}
              <Tooltip cursor={{ fill: "rgba(17,17,17,0.05)" }} content={<ChartTooltip metricLabel={option.label} />} isAnimationActive={false} />
              <Bar dataKey="value" name={option.label} fill={CHART_COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <details className="mt-4 text-sm">
        <summary className="focus-ring inline-flex min-h-9 cursor-pointer items-center rounded-md font-bold underline decoration-il-gold decoration-2 underline-offset-4">
          Ver dados em tabela
        </summary>
        <div className="relative mt-3 max-h-80 overflow-auto rounded-md border border-il-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <caption className="sr-only">Evolução por {grainText}</caption>
            <thead className="sticky top-0 bg-il-paper text-xs uppercase tracking-wide text-neutral-600">
              <tr>
                <th scope="col" className="px-3 py-2">Período</th>
                <th scope="col" className="px-3 py-2 text-right">Visualizações</th>
                <th scope="col" className="px-3 py-2 text-right">Sessões</th>
                <th scope="col" className="px-3 py-2 text-right">Visitantes únicos</th>
                <th scope="col" className="px-3 py-2 text-right">Inscrições</th>
                <th scope="col" className="px-3 py-2 text-right">Confirmações</th>
              </tr>
            </thead>
            <tbody>
              {series.map((point) => {
                const missing = point.measuredDays === 0;
                const audienceCell = (value: number) => (missing ? <span className="text-neutral-500">Sem medição</span> : value.toLocaleString("pt-BR"));
                return (
                  <tr key={point.bucket} className="border-t border-il-line">
                    <th scope="row" className="px-3 py-2 font-semibold">
                      {bucketRange(point)}
                      {point.measuredDays > 0 && point.measuredDays < point.days && <span className="ml-1 text-xs font-normal text-neutral-500">(medição parcial)</span>}
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums">{audienceCell(point.views)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{audienceCell(point.sessions)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{audienceCell(point.uniqueVisitors)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{point.registrations.toLocaleString("pt-BR")}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{point.confirmations.toLocaleString("pt-BR")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function ChartTooltip({
  active,
  payload,
  metricLabel
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartRow }>;
  metricLabel: string;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="lg-panel-strong rounded-2xl px-3 py-2 text-sm">
      <p className="font-bold">{row.range}</p>
      <p className="mt-1 tabular-nums">
        {metricLabel}: <strong>{row.value === null ? "Sem medição" : row.value.toLocaleString("pt-BR")}</strong>
      </p>
      {row.state === "partial" && <p className="mt-1 text-xs text-neutral-600">Medição parcial neste intervalo</p>}
    </div>
  );
}
