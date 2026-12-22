import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { Cover } from "@/components/education/cover";
import { FavoriteButton } from "@/components/education/favorite-button";
import { difficultyLabels, experienceKindLabels, type DashboardItem } from "@/lib/education/dashboard";
import { cn } from "@/lib/utils";

export function experienceMeta(item: DashboardItem) {
  return [
    item.version?.estimatedMinutes ? `${item.version.estimatedMinutes} min` : null,
    item.version?.difficulty ? (difficultyLabels[item.version.difficulty] ?? item.version.difficulty) : null,
    item.version?.isSimulation ? "Simulação fictícia" : null,
    item.isSponsored ? "Patrocinado" : null
  ].filter(Boolean) as string[];
}

function StatusChip({ item }: { item: DashboardItem }) {
  const base = "inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-bold";
  if (!item.accessible) return <span className={cn(base, "bg-edu-ink text-white")}><Lock className="h-4 w-4" aria-hidden /> Exclusiva</span>;
  if (item.status === "completed") return <span className={cn(base, "bg-white text-edu-ok")}><Check className="h-4 w-4" strokeWidth={3} aria-hidden /> Concluída</span>;
  if (item.status === "inProgress") return <span className={cn(base, "bg-white text-edu-red")}>Em andamento</span>;
  return null;
}

export function ExperienceCard({ item, headingLevel: Heading = "h3" }: { item: DashboardItem; headingLevel?: "h2" | "h3" }) {
  const title = item.version?.title ?? "Experiência";
  return (
    <article className="edu-card relative flex h-full flex-col">
      <div className="relative">
        <Cover kind={item.kind} seed={item.slug} className={cn("aspect-[4/3] rounded-2xl", !item.accessible && "opacity-60")} />
        <div className="absolute left-3 top-3"><StatusChip item={item} /></div>
      </div>
      <p className="mt-4 text-[0.9375rem] font-semibold text-edu-red">{experienceKindLabels[item.kind] ?? item.kind}</p>
      <Heading className="mt-0.5 text-xl font-bold leading-snug">
        {/* O link cobre o cartão inteiro; o botão de favorito fica acima dele. */}
        <Link href={`/educacao/experiencias/${item.slug}`} className="focus-ring rounded after:absolute after:inset-0 hover:underline hover:decoration-2 hover:underline-offset-4">{title}</Link>
      </Heading>
      {item.version?.summary && <p className="mt-1.5 line-clamp-2 text-edu-stone">{item.version.summary}</p>}
      <p className="mt-auto pt-3 text-[0.9375rem] font-medium">{experienceMeta(item).join(" · ")}</p>
      <div className="absolute right-3 top-3 z-10"><FavoriteButton experienceId={item.id} title={title} favorite={item.favorite} className="flex-row-reverse" /></div>
    </article>
  );
}

export function EmptyState({ kind = "visualChallenge", title, children }: { kind?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="grid overflow-hidden rounded-3xl bg-edu-fog sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <p className="text-xl font-bold">{title}</p>
        {children && <div className="mt-2 max-w-md text-edu-stone">{children}</div>}
      </div>
      <Cover kind={kind} seed={title} className="order-first h-36 sm:order-none sm:h-full sm:min-h-48" />
    </div>
  );
}

export function ExperienceGrid({ items, empty }: { items: DashboardItem[]; empty: React.ReactNode }) {
  if (!items.length) return <>{empty}</>;
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => <li key={item.id}><ExperienceCard item={item} /></li>)}
    </ul>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 lg:mb-10">
      <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">{title}</h1>
      {children && <p className="mt-3 max-w-2xl text-lg text-edu-stone">{children}</p>}
    </div>
  );
}

export function DataWarning({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p role="status" className="mb-6 rounded-xl bg-edu-warnSoft p-4 font-semibold text-edu-ink">
      Parte dos dados não pôde ser carregada agora. Tente novamente em instantes.
    </p>
  );
}
