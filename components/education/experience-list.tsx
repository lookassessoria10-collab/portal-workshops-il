import Link from "next/link";
import { CheckCircle2, Clock, Heart, Lock, PlayCircle } from "lucide-react";
import { difficultyLabels, experienceKindLabels, type DashboardItem } from "@/lib/education/dashboard";
import { cn } from "@/lib/utils";

// Lista de experiências em linhas (não cards repetitivos): tipo, título, duração e estado.
export function ExperienceList({ items, empty }: { items: DashboardItem[]; empty: React.ReactNode }) {
  if (!items.length) return <div className="rounded-[1.5rem] border border-dashed border-il-line p-6 text-sm leading-6 text-neutral-600">{empty}</div>;
  return (
    <ul className="divide-y divide-il-line overflow-hidden rounded-[1.5rem] bg-white/80 ring-1 ring-white">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`/educacao/experiencias/${item.slug}`}
            className="focus-ring group grid gap-1 px-5 py-4 transition-colors duration-200 hover:bg-il-cream/60 motion-reduce:transition-none sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-il-goldDark">
                {experienceKindLabels[item.kind] ?? item.kind}
                {item.version?.isSimulation && <span className="ml-2 text-neutral-500">· Simulação fictícia</span>}
              </p>
              <p className="mt-1 truncate font-black group-hover:underline group-hover:underline-offset-4">{item.version?.title}</p>
              {item.version?.summary && <p className="mt-1 line-clamp-1 text-sm text-neutral-600">{item.version.summary}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-neutral-600">
              {item.version?.estimatedMinutes && (
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden />{item.version.estimatedMinutes} min</span>
              )}
              {item.version?.difficulty && <span>{difficultyLabels[item.version.difficulty] ?? item.version.difficulty}</span>}
              {item.favorite && <Heart className="h-4 w-4 fill-il-goldDark text-il-goldDark" aria-label="Favorita" />}
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1",
                  !item.accessible ? "bg-il-black text-white" : item.status === "completed" ? "bg-il-cream text-il-black" : "bg-white ring-1 ring-il-line"
                )}
              >
                {!item.accessible ? (
                  <><Lock className="h-3.5 w-3.5" aria-hidden />Exclusiva</>
                ) : item.status === "completed" ? (
                  <><CheckCircle2 className="h-3.5 w-3.5" aria-hidden />Concluída</>
                ) : item.status === "inProgress" ? (
                  <><PlayCircle className="h-3.5 w-3.5" aria-hidden />Em andamento</>
                ) : (
                  "Nova"
                )}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function DataWarning({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p role="status" className="mb-6 rounded-2xl bg-il-cream p-3 text-sm font-semibold">
      Parte dos dados não pôde ser carregada agora. Tente novamente em instantes.
    </p>
  );
}
