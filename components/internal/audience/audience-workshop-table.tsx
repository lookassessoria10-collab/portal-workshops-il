"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useMemo, useState } from "react";

export type WorkshopTableRow = {
  workshopId: string;
  name: string;
  eventDate: string;
  eventSort: string;
  statusLabel: string;
  detailVisitors: number;
  detailViews: number;
  registrations: number;
  confirmations: number;
  href: string;
};

type SortKey = "name" | "eventSort" | "detailVisitors" | "detailViews" | "registrations" | "confirmations";

const columns: Array<{ key: SortKey; label: string; numeric: boolean }> = [
  { key: "name", label: "Workshop", numeric: false },
  { key: "eventSort", label: "Data do evento", numeric: false },
  { key: "detailVisitors", label: "Visitantes do detalhe", numeric: true },
  { key: "detailViews", label: "Visualizações do detalhe", numeric: true },
  { key: "registrations", label: "Inscrições", numeric: true },
  { key: "confirmations", label: "Confirmações", numeric: true }
];

export function AudienceWorkshopTable({ rows, audienceMeasured }: { rows: WorkshopTableRow[]; audienceMeasured: boolean }) {
  const [sortKey, setSortKey] = useState<SortKey>("detailViews");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");

  const sorted = useMemo(() => {
    const factor = direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      if (typeof left === "number" && typeof right === "number") return (left - right) * factor || a.name.localeCompare(b.name, "pt-BR");
      return String(left).localeCompare(String(right), "pt-BR") * factor;
    });
  }, [rows, sortKey, direction]);

  function toggle(key: SortKey) {
    if (key === sortKey) setDirection((value) => (value === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setDirection(key === "name" || key === "eventSort" ? "asc" : "desc");
    }
  }

  if (!rows.length) {
    return <p className="rounded-2xl bg-il-paper/80 p-4 text-sm text-neutral-600">Nenhuma atividade de workshop neste período.</p>;
  }

  return (
    <div className="relative overflow-x-auto rounded-md border border-il-line">
      <table className="w-full min-w-[760px] text-left text-sm">
        <caption className="sr-only">Desempenho por workshop. Use os botões do cabeçalho para ordenar.</caption>
        <thead className="bg-il-paper text-xs uppercase tracking-wide text-neutral-600">
          <tr>
            {columns.map((column) => {
              const active = sortKey === column.key;
              const Icon = active ? (direction === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
                  className={`px-3 py-2 ${column.numeric ? "text-right" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => toggle(column.key)}
                    className={`focus-ring inline-flex min-h-9 items-center gap-1 rounded uppercase ${column.numeric ? "flex-row-reverse" : ""} ${active ? "text-il-black" : ""}`}
                  >
                    {column.label}
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  </button>
                </th>
              );
            })}
            <th scope="col" className="px-3 py-2">
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.workshopId} className="border-t border-il-line align-top">
              <th scope="row" className="max-w-[280px] px-3 py-3 font-semibold">
                {row.name}
                <span className="mt-0.5 block text-xs font-normal text-neutral-500">{row.statusLabel}</span>
              </th>
              <td className="whitespace-nowrap px-3 py-3 tabular-nums">{row.eventDate}</td>
              <td className="px-3 py-3 text-right tabular-nums">{audienceMeasured ? row.detailVisitors.toLocaleString("pt-BR") : <Missing />}</td>
              <td className="px-3 py-3 text-right tabular-nums">{audienceMeasured ? row.detailViews.toLocaleString("pt-BR") : <Missing />}</td>
              <td className="px-3 py-3 text-right tabular-nums">{row.registrations.toLocaleString("pt-BR")}</td>
              <td className="px-3 py-3 text-right tabular-nums">{row.confirmations.toLocaleString("pt-BR")}</td>
              <td className="px-3 py-3 text-right">
                <Link href={row.href} scroll={false} className="focus-ring inline-flex min-h-9 items-center whitespace-nowrap rounded font-bold underline decoration-il-gold decoration-2 underline-offset-4">
                  Ver recorte
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Missing() {
  return <span className="text-neutral-500">Sem medição</span>;
}
