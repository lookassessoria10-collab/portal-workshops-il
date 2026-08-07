export type WorkshopStatus =
  | "draft"
  | "scheduled"
  | "published"
  | "registrationClosed"
  | "soldOut"
  | "inProgress"
  | "completed"
  | "cancelled"
  | "archived";

export function isRegistrationOpen(args: {
  status: WorkshopStatus;
  registrationOpensAt: string | Date | null;
  registrationClosesAt: string | Date | null;
  now?: Date;
}) {
  const now = args.now ?? new Date();
  if (!["published", "scheduled"].includes(args.status)) return false;
  const opensAt = args.registrationOpensAt ? new Date(args.registrationOpensAt) : null;
  const closesAt = args.registrationClosesAt ? new Date(args.registrationClosesAt) : null;
  if (opensAt && now < opensAt) return false;
  if (closesAt && now > closesAt) return false;
  return true;
}

export function publicSituation(args: {
  status: WorkshopStatus;
  isOpen: boolean;
  confirmedCount: number;
  capacity: number;
  receivedCount: number;
  registrationLimit: number | null;
  lastSpotsThreshold: number | null;
  waitlistEnabled: boolean;
}) {
  if (args.status === "cancelled") return "Evento cancelado";
  if (args.status === "completed") return "Evento concluído";
  if (!args.isOpen) return "Inscrições encerradas";
  if (args.confirmedCount >= args.capacity) return args.waitlistEnabled ? "Lista de espera" : "Esgotado";
  if (args.registrationLimit && args.receivedCount >= args.registrationLimit) {
    return args.waitlistEnabled ? "Lista de espera" : "Inscrições encerradas";
  }
  const remaining = args.capacity - args.confirmedCount;
  if (args.lastSpotsThreshold && remaining <= args.lastSpotsThreshold) return "Últimas vagas";
  return "Inscrições abertas";
}
