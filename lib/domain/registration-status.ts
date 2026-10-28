export type RegistrationStatus =
  | "new"
  | "awaitingContact"
  | "contacted"
  | "awaitingResponse"
  | "confirmed"
  | "waitlisted"
  | "cancelledByParticipant"
  | "cancelledByTeam"
  | "present"
  | "absent"
  | "invalid";

export const registrationStatusOptions: ReadonlyArray<{
  value: RegistrationStatus;
  label: string;
}> = [
  { value: "new", label: "Nova" },
  { value: "awaitingContact", label: "Aguardando contato" },
  { value: "contacted", label: "Contato realizado" },
  { value: "awaitingResponse", label: "Aguardando resposta" },
  { value: "confirmed", label: "Confirmada" },
  { value: "waitlisted", label: "Lista de espera" },
  { value: "cancelledByParticipant", label: "Não irá comparecer" },
  { value: "cancelledByTeam", label: "Cancelada pela equipe" },
  { value: "present", label: "Presente" },
  { value: "absent", label: "Não compareceu" },
  { value: "invalid", label: "Inscrição inválida" }
];

export const registrationStatusLabels = Object.fromEntries(
  registrationStatusOptions.map(({ value, label }) => [value, label])
) as Record<RegistrationStatus, string>;

export const registrationCrmColumns: ReadonlyArray<{
  key: string;
  title: string;
  description: string;
  statuses: readonly RegistrationStatus[];
  dropStatus: RegistrationStatus;
}> = [
  {
    key: "new",
    title: "Novas",
    description: "Inscrições recém-recebidas",
    statuses: ["new"],
    dropStatus: "new"
  },
  {
    key: "awaitingContact",
    title: "Aguardando contato",
    description: "Próximas conversas da equipe",
    statuses: ["awaitingContact"],
    dropStatus: "awaitingContact"
  },
  {
    key: "inService",
    title: "Em atendimento",
    description: "Contato iniciado ou aguardando retorno",
    statuses: ["contacted", "awaitingResponse"],
    dropStatus: "contacted"
  },
  {
    key: "confirmed",
    title: "Confirmadas",
    description: "Participação confirmada",
    statuses: ["confirmed"],
    dropStatus: "confirmed"
  },
  {
    key: "notAttending",
    title: "Não irá comparecer",
    description: "Participante informou que não poderá ir",
    statuses: ["cancelledByParticipant"],
    dropStatus: "cancelledByParticipant"
  },
  {
    key: "waitlisted",
    title: "Lista de espera",
    description: "Aguardando liberação de vaga",
    statuses: ["waitlisted"],
    dropStatus: "waitlisted"
  },
  {
    key: "checkIn",
    title: "Check-in",
    description: "Presença no dia do encontro",
    statuses: ["present", "absent"],
    dropStatus: "present"
  },
  {
    key: "closed",
    title: "Encerradas",
    description: "Canceladas ou inválidas",
    statuses: ["cancelledByTeam", "invalid"],
    dropStatus: "cancelledByTeam"
  }
];

// Inscrições nestas situações não ocupam vaga no limite de inscrições do workshop.
export const seatReleasingRegistrationStatuses: readonly RegistrationStatus[] = [
  "cancelledByParticipant",
  "cancelledByTeam",
  "invalid"
];

export function occupiesRegistrationSeat(status: RegistrationStatus) {
  return !seatReleasingRegistrationStatuses.includes(status);
}

export function canTransitionRegistrationStatus(from: RegistrationStatus, to: RegistrationStatus) {
  if (from === to) return true;
  if (["cancelledByParticipant", "cancelledByTeam", "invalid"].includes(from)) {
    return to === "new";
  }
  if (from === "present") return to === "absent";
  return true;
}
