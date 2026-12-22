"use client";

// Catálogo com busca e filtros. Tudo acontece na tela: os dados já vieram filtrados por acesso.
import { useId, useState } from "react";
import { Search } from "lucide-react";
import { EmptyState, ExperienceGrid } from "@/components/education/experience-list";
import { experienceKindLabels, type DashboardItem } from "@/lib/education/dashboard";
import { cn } from "@/lib/utils";

export type CatalogGroup = { id: string; name: string; items: DashboardItem[] };

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function CatalogBrowser({ groups }: { groups: CatalogGroup[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("todas");
  const searchId = useId();
  const all = groups.flatMap((group) => group.items);
  const kinds = [...new Set(all.map((item) => item.kind))];
  const term = plain(query.trim());
  const matches = (item: DashboardItem) =>
    (kind === "todas" || item.kind === kind) && (!term || plain(`${item.version?.title} ${item.version?.summary ?? ""} ${experienceKindLabels[item.kind] ?? ""}`).includes(term));
  const visible = groups.map((group) => ({ ...group, items: group.items.filter(matches) })).filter((group) => group.items.length);
  const count = visible.reduce((sum, group) => sum + group.items.length, 0);

  if (!all.length) {
    return (
      <EmptyState kind="simulatedCase" title="O catálogo abre em breve">
        As primeiras experiências estão em revisão técnica. Elas aparecem aqui assim que forem publicadas.
      </EmptyState>
    );
  }
  return (
    <>
      <div className="mb-10 grid gap-4">
        <div className="relative max-w-xl">
          <label htmlFor={searchId} className="sr-only">Buscar experiência</label>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-edu-stone" aria-hidden />
          <input id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por assunto ou título" className="focus-ring min-h-[3.25rem] w-full rounded-xl border-2 border-edu-line bg-white pl-12 pr-4 text-base placeholder:text-edu-stone hover:border-edu-ink" />
        </div>
        {kinds.length > 1 && (
          <div role="group" aria-label="Filtrar por formato" className="flex flex-wrap gap-2">
            {["todas", ...kinds].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
                className={cn("focus-ring min-h-11 rounded-xl px-4 font-semibold transition-colors duration-200", kind === value ? "bg-edu-ink text-white" : "bg-edu-fog hover:bg-edu-line")}
              >
                {value === "todas" ? "Todas" : (experienceKindLabels[value] ?? value)}
              </button>
            ))}
          </div>
        )}
        <p role="status" className="text-[0.9375rem] text-edu-stone">{count === 1 ? "1 experiência" : `${count} experiências`}</p>
      </div>
      {visible.length ? (
        <div className="grid gap-14">
          {visible.map((group) => (
            <section key={group.id} aria-labelledby={`assunto-${group.id}`}>
              <h2 id={`assunto-${group.id}`} className="mb-5 text-2xl font-extrabold sm:text-3xl">{group.name}</h2>
              <ExperienceGrid items={group.items} empty={null} />
            </section>
          ))}
        </div>
      ) : (
        <EmptyState title="Nada com esses filtros">
          <button type="button" onClick={() => { setQuery(""); setKind("todas"); }} className="focus-ring rounded font-semibold text-edu-ink underline underline-offset-4">Limpar busca e filtros</button>
        </EmptyState>
      )}
    </>
  );
}
