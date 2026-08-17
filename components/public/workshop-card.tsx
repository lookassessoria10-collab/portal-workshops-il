import Image from "next/image";
import Link from "next/link";
import { CalendarDays, MapPin, UserRound } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge } from "@/components/public/status-badge";
import { isRegistrationOpen, isRegistrationUpcoming, publicSituation } from "@/lib/domain/workshop";
import type { PublicWorkshop } from "@/lib/supabase/types";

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
  const instructor = workshop.instructors?.[0]?.instructor?.fullName;

  return (
    <article className="surface grid overflow-hidden rounded-lg">
      <Link href={`/workshops/${workshop.slug}`} className="relative aspect-[4/5] bg-il-black">
        {workshop.coverUrl ? (
          <Image src={workshop.coverUrl} alt={workshop.coverAlt ?? ""} fill className="object-cover" sizes="(max-width: 768px) 100vw, 33vw" />
        ) : (
          <div className="grid h-full place-items-center bg-il-black text-5xl font-black text-white">IL</div>
        )}
      </Link>
      <div className="grid gap-4 p-5">
        <div>
          <h3 className="text-xl font-black leading-tight">
            <Link href={`/workshops/${workshop.slug}`}>{workshop.title}</Link>
          </h3>
        </div>
        <dl className="grid gap-2 text-sm uppercase tracking-wide text-neutral-700">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-il-black" />
            {format(new Date(workshop.startsAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-il-black" />
            {[workshop.locationName ?? workshop.venue?.name, workshop.unitName ?? workshop.unit?.name]
              .filter(Boolean)
              .join(" - ")}
          </div>
          {instructor && (
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-il-black" />
              {instructor}
            </div>
          )}
        </dl>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={situation} />
          {workshop.category?.name && (
            <span className="rounded-full bg-il-cream px-3 py-1 text-xs font-bold">{workshop.category.name}</span>
          )}
        </div>
        <LinkButton
          href={`/workshops/${workshop.slug}`}
          variant="secondary"
          className="border-il-gold text-il-goldDark hover:bg-il-gold hover:text-il-black"
        >
          Ver detalhes
        </LinkButton>
      </div>
    </article>
  );
}
