import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, UserRound } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { StatusBadge } from "@/components/public/status-badge";
import { isRegistrationOpen, isRegistrationUpcoming, publicSituation } from "@/lib/domain/workshop";
import type { PublicWorkshop } from "@/lib/supabase/types";

const openSituations = new Set(["Inscrições abertas", "Últimas vagas", "Lista de espera"]);

function availabilityText(situation: string, open: boolean) {
  if (open) return "Inscrições abertas";
  if (situation === "Vagas em breve") return "Inscrições em breve";
  if (situation === "Evento cancelado") return "Evento cancelado";
  if (situation === "Evento concluído") return "Evento concluído";
  return "Inscrições encerradas";
}

export function WorkshopCard({ workshop }: { workshop: PublicWorkshop }) {
  const situation = publicSituation({
    status: workshop.status as never,
    isOpen: isRegistrationOpen({
      status: workshop.status as never,
      registrationOpensAt: workshop.registrationOpensAt,
      registrationClosesAt: workshop.registrationClosesAt
    }),
    isUpcoming: isRegistrationUpcoming({
      status: workshop.status as never,
      registrationOpensAt: workshop.registrationOpensAt
    }),
    confirmedCount: workshop.confirmedCount,
    receivedCount: workshop.receivedCount,
    capacity: workshop.capacity,
    registrationLimit: workshop.registrationLimit,
    lastSpotsThreshold: workshop.lastSpotsThreshold,
    waitlistEnabled: workshop.waitlistEnabled
  });
  const registrationOpen = openSituations.has(situation);
  const instructor = workshop.instructors?.[0]?.instructor?.fullName;
  const href = `/workshops/${workshop.slug}`;
  const location = [workshop.locationName ?? workshop.venue?.name, workshop.unitName ?? workshop.unit?.name].filter(Boolean).join(" - ");

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border border-il-line bg-white shadow-panel transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-il-gold/70 hover:shadow-[0_22px_60px_rgba(17,17,17,0.14)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="relative aspect-[4/5] shrink-0 bg-il-black">
        {workshop.coverUrl ? (
          <Image src={workshop.coverUrl} alt={workshop.coverAlt ?? ""} fill className="object-cover" sizes="(max-width: 768px) 100vw, 33vw" />
        ) : (
          <div className="grid h-full place-items-center bg-il-black text-5xl font-black text-white">IL</div>
        )}
        {/* Situação legível sobre a capa: vidro escuro com fundo de apoio. */}
        <span className="glass-dark absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold text-white">
          <span aria-hidden className={`h-2 w-2 rounded-full ${registrationOpen ? "bg-il-gold" : "bg-neutral-400"}`} />
          {availabilityText(situation, registrationOpen)}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <h3 className="text-xl font-black leading-tight">
          {/* O link do título cobre o card inteiro (um único destino, sem links duplicados). */}
          <Link href={href} className="focus-ring rounded after:absolute after:inset-0 after:content-['']">
            {workshop.title}
          </Link>
        </h3>
        <dl className="grid gap-2 text-sm text-neutral-700">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Data</dt>
            <CalendarDays className="h-4 w-4 shrink-0 text-il-black" aria-hidden />
            <dd className="font-semibold uppercase tracking-wide">{format(new Date(workshop.startsAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</dd>
          </div>
          {location && (
            <div className="flex items-center gap-2">
              <dt className="sr-only">Local</dt>
              <MapPin className="h-4 w-4 shrink-0 text-il-black" aria-hidden />
              <dd className="uppercase tracking-wide">{location}</dd>
            </div>
          )}
          {instructor && (
            <div className="flex items-center gap-2">
              <dt className="sr-only">Responsável</dt>
              <UserRound className="h-4 w-4 shrink-0 text-il-black" aria-hidden />
              <dd>{instructor}</dd>
            </div>
          )}
        </dl>
        <div className="flex flex-wrap items-center gap-2">
          {availabilityText(situation, registrationOpen) !== situation && <StatusBadge label={situation} />}
          {workshop.category?.name && <span className="rounded-full bg-il-cream px-3 py-1 text-xs font-bold">{workshop.category.name}</span>}
        </div>
        <span
          aria-hidden
          className="mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-il-gold px-4 text-sm font-semibold text-il-goldDark transition-colors duration-200 group-hover:bg-il-gold group-hover:text-il-black motion-reduce:transition-none"
        >
          Ver detalhes
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </div>
    </article>
  );
}
