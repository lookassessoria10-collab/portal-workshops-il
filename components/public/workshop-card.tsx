import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, UserRound } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { StatusBadge } from "@/components/public/status-badge";
import { isRegistrationOpen, isRegistrationUpcoming, publicSituation } from "@/lib/domain/workshop";
import type { PublicWorkshop } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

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
  const availability = availabilityText(situation, registrationOpen);
  const instructor = workshop.instructors?.[0]?.instructor?.fullName;
  const href = `/workshops/${workshop.slug}`;
  const location = [workshop.locationName ?? workshop.venue?.name, workshop.unitName ?? workshop.unit?.name].filter(Boolean).join(" - ");

  return (
    <article className="lg-panel lg-sheen group flex flex-col rounded-[1.75rem] p-2 transition-[box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_34px_70px_-30px_rgba(70,45,20,0.5)] motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      {/* Capa emoldurada pelo vidro (sem cortes ou filtros na imagem). */}
      <div className="relative aspect-[4/5] shrink-0 overflow-hidden rounded-[1.35rem] bg-il-black">
        {workshop.coverUrl ? (
          <Image src={workshop.coverUrl} alt={workshop.coverAlt ?? ""} fill className="object-cover" sizes="(max-width: 768px) 100vw, 33vw" />
        ) : (
          <div className="grid h-full place-items-center bg-il-black text-5xl font-black text-white">IL</div>
        )}
        <span className="lg-dark absolute left-3 top-3 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold">
          <span aria-hidden className={cn("h-2 w-2 rounded-full", registrationOpen ? "bg-il-gold shadow-[0_0_10px_rgba(201,164,106,0.9)]" : "bg-neutral-400")} />
          {availability}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-4 px-3 pb-3 pt-5">
        <h3 className="text-xl font-black leading-tight">
          {/* O link do título cobre o card inteiro (um único destino, sem links duplicados). */}
          <Link href={href} className="focus-ring rounded after:absolute after:inset-0 after:rounded-[1.75rem] after:content-['']">
            {workshop.title}
          </Link>
        </h3>
        <dl className="grid gap-2.5 text-sm text-neutral-700">
          <div className="flex items-center gap-3">
            <dt className="sr-only">Data</dt>
            <span className="lg-icon h-8 w-8" aria-hidden>
              <CalendarDays className="h-4 w-4 text-il-black" />
            </span>
            <dd className="font-semibold">{format(new Date(workshop.startsAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</dd>
          </div>
          {location && (
            <div className="flex items-center gap-3">
              <dt className="sr-only">Local</dt>
              <span className="lg-icon h-8 w-8" aria-hidden>
                <MapPin className="h-4 w-4 text-il-black" />
              </span>
              <dd>{location}</dd>
            </div>
          )}
          {instructor && (
            <div className="flex items-center gap-3">
              <dt className="sr-only">Responsável</dt>
              <span className="lg-icon h-8 w-8" aria-hidden>
                <UserRound className="h-4 w-4 text-il-black" />
              </span>
              <dd>{instructor}</dd>
            </div>
          )}
        </dl>
        {(availability !== situation || workshop.category?.name) && (
          <div className="flex flex-wrap items-center gap-2">
            {availability !== situation && <StatusBadge label={situation} />}
            {workshop.category?.name && <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-bold ring-1 ring-white">{workshop.category.name}</span>}
          </div>
        )}
        <span
          aria-hidden
          className={cn(
            "mt-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none",
            registrationOpen
              ? "bg-il-gold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] group-hover:bg-[#d4b27c]"
              : "bg-white/70 text-il-black ring-1 ring-white group-hover:bg-white"
          )}
        >
          Ver detalhes
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </div>
    </article>
  );
}
