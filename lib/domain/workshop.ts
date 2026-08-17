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

export function isRegistrationUpcoming(args: {
  status: WorkshopStatus;
  registrationOpensAt: string | Date | null;
  now?: Date;
}) {
  if (!["published", "scheduled"].includes(args.status) || !args.registrationOpensAt) return false;
  const opensAt = new Date(args.registrationOpensAt);
  if (Number.isNaN(opensAt.getTime())) return false;
  return (args.now ?? new Date()) < opensAt;
}

export function hasReachedRegistrationLimit(args: {
  receivedCount: number;
  registrationLimit: number | null;
}) {
  return Boolean(args.registrationLimit && args.receivedCount >= args.registrationLimit);
}

export function publicSituation(args: {
  status: WorkshopStatus;
  isOpen: boolean;
  isUpcoming: boolean;
  confirmedCount: number;
  capacity: number;
  receivedCount: number;
  registrationLimit: number | null;
  lastSpotsThreshold: number | null;
  waitlistEnabled: boolean;
}) {
  if (args.status === "cancelled") return "Evento cancelado";
  if (args.status === "completed") return "Evento concluído";
  if (args.isUpcoming) return "Vagas em breve";
  if (!args.isOpen) return "Vagas encerradas";
  if (hasReachedRegistrationLimit(args)) return "Vagas encerradas";
  if (args.confirmedCount >= args.capacity) return args.waitlistEnabled ? "Lista de espera" : "Esgotado";
  const remaining = args.capacity - args.confirmedCount;
  if (args.lastSpotsThreshold && remaining <= args.lastSpotsThreshold) return "Últimas vagas";
  return "Inscrições abertas";
}
